import mongoose from 'mongoose';
import Incident, {
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
} from '../models/Incident.js';
import Service from '../models/Service.js';

const ACTIVE_STATUSES = [
  INCIDENT_STATUSES.INVESTIGATING,
  INCIDENT_STATUSES.MITIGATED,
];
const MS_PER_MINUTE = 60000;
const DEFAULT_TREND_WINDOW_DAYS = 30;

const roundTwoDecimals = (value) => Math.round(value * 100) / 100;

const validResolutionCondition = {
  $and: [
    { $eq: ['$status', INCIDENT_STATUSES.RESOLVED] },
    { $eq: [{ $type: '$detectedAt' }, 'date'] },
    { $eq: [{ $type: '$resolvedAt' }, 'date'] },
    { $gte: ['$resolvedAt', '$detectedAt'] },
  ],
};

const validMttrMatch = {
  status: INCIDENT_STATUSES.RESOLVED,
  detectedAt: { $type: 'date' },
  resolvedAt: { $type: 'date' },
  $expr: { $gte: ['$resolvedAt', '$detectedAt'] },
};

const buildIncidentMatchFilter = (filters = {}, { includeService = true } = {}) => {
  const match = {};

  if (filters.startDate || filters.endDate) {
    match.detectedAt = {};
    if (filters.startDate) {
      match.detectedAt.$gte = filters.startDate;
    }
    if (filters.endDate) {
      match.detectedAt.$lte = filters.endDate;
    }
  }

  if (filters.severity) {
    match.severity = filters.severity;
  }

  const targetServiceId = filters.serviceId || filters.service;
  if (includeService && targetServiceId) {
    match.affectedServices = new mongoose.Types.ObjectId(targetServiceId);
  }

  return match;
};

const formatAppliedFilters = (filters = {}) => {
  const targetServiceId = filters.serviceId || filters.service || null;
  return {
    startDate: filters.startDate ? filters.startDate.toISOString() : null,
    endDate: filters.endDate ? filters.endDate.toISOString() : null,
    severity: filters.severity || null,
    serviceId: targetServiceId,
  };
};

const computeAverageMinutes = (totalDurationMs, count) => {
  if (!count || count <= 0) {
    return null;
  }
  return roundTwoDecimals(totalDurationMs / count / MS_PER_MINUTE);
};

const buildPercentage = (count, total) => {
  if (!total || total <= 0) {
    return 0;
  }
  return roundTwoDecimals((count / total) * 100);
};

/**
 * Retrieve consolidated operational dashboard overview metrics via MongoDB $facet aggregation.
 * @param {object} [filters={}]
 */
export const getDashboardAnalytics = async (filters = {}) => {
  const baseMatch = buildIncidentMatchFilter(filters);
  const pipeline = [];
  if (Object.keys(baseMatch).length > 0) {
    pipeline.push({ $match: baseMatch });
  }

  pipeline.push({
    $facet: {
      summary: [
        {
          $group: {
            _id: null,
            totalIncidents: { $sum: 1 },
            investigatingIncidents: {
              $sum: {
                $cond: [{ $eq: ['$status', INCIDENT_STATUSES.INVESTIGATING] }, 1, 0],
              },
            },
            mitigatedIncidents: {
              $sum: {
                $cond: [{ $eq: ['$status', INCIDENT_STATUSES.MITIGATED] }, 1, 0],
              },
            },
            resolvedIncidents: {
              $sum: {
                $cond: [{ $eq: ['$status', INCIDENT_STATUSES.RESOLVED] }, 1, 0],
              },
            },
            criticalIncidents: {
              $sum: { $cond: [{ $eq: ['$severity', 'SEV-1'] }, 1, 0] },
            },
          },
        },
      ],
      mttr: [
        { $match: validMttrMatch },
        {
          $group: {
            _id: null,
            resolvedCount: { $sum: 1 },
            totalDurationMs: { $sum: { $subtract: ['$resolvedAt', '$detectedAt'] } },
          },
        },
      ],
      bySeverity: [{ $group: { _id: '$severity', count: { $sum: 1 } } }],
      byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
    },
  });

  const [facetRows, recentIncidents] = await Promise.all([
    Incident.aggregate(pipeline),
    Incident.find(baseMatch)
      .select('incidentId title severity status affectedServices detectedAt resolvedAt createdAt')
      .sort({ detectedAt: -1, createdAt: -1 })
      .limit(5)
      .populate('affectedServices', 'name environment')
      .lean(),
  ]);

  const facet = facetRows[0] || {};
  const summaryRow = facet.summary?.[0] || {};
  const mttrRow = facet.mttr?.[0] || {};

  const totalIncidents = summaryRow.totalIncidents || 0;
  const investigatingIncidents = summaryRow.investigatingIncidents || 0;
  const mitigatedIncidents = summaryRow.mitigatedIncidents || 0;
  const resolvedIncidents = summaryRow.resolvedIncidents || 0;
  const activeIncidents = investigatingIncidents + mitigatedIncidents;
  const criticalIncidents = summaryRow.criticalIncidents || 0;

  const mttrCount = mttrRow.resolvedCount || 0;
  const overallMttrMinutes = computeAverageMinutes(
    mttrRow.totalDurationMs || 0,
    mttrCount
  );

  const severityCountMap = new Map(
    (facet.bySeverity || []).map((row) => [row._id, row.count])
  );
  const severityDistribution = INCIDENT_SEVERITIES.map((severity) => ({
    severity,
    count: severityCountMap.get(severity) || 0,
  }));

  const statusCountMap = new Map(
    (facet.byStatus || []).map((row) => [row._id, row.count])
  );
  const statusDistribution = Object.values(INCIDENT_STATUSES).map((status) => {
    const count = statusCountMap.get(status) || 0;
    return {
      status,
      count,
      percentage: buildPercentage(count, totalIncidents),
    };
  });

  return {
    filters: formatAppliedFilters(filters),
    summary: {
      totalIncidents,
      activeIncidents,
      investigatingIncidents,
      mitigatedIncidents,
      resolvedIncidents,
      criticalIncidents,
      overallMttrMinutes,
      mttrSampleCount: mttrCount,
    },
    severityDistribution,
    statusDistribution,
    recentIncidents,
  };
};

/**
 * Calculate overall Mean Time to Resolution (in minutes) exclusively across valid resolved incidents.
 * @param {object} [filters={}]
 */
export const getMttrAnalytics = async (filters = {}) => {
  const baseMatch = buildIncidentMatchFilter(filters);

  const rows = await Incident.aggregate([
    {
      $match: {
        ...baseMatch,
        ...validMttrMatch,
      },
    },
    {
      $group: {
        _id: null,
        resolvedIncidentsCount: { $sum: 1 },
        totalDurationMs: { $sum: { $subtract: ['$resolvedAt', '$detectedAt'] } },
      },
    },
  ]);

  const row = rows[0] || { resolvedIncidentsCount: 0, totalDurationMs: 0 };
  const resolvedIncidentsCount = row.resolvedIncidentsCount || 0;
  const totalResolutionMinutes =
    resolvedIncidentsCount > 0
      ? roundTwoDecimals((row.totalDurationMs || 0) / MS_PER_MINUTE)
      : 0;
  const mttrMinutes = computeAverageMinutes(
    row.totalDurationMs || 0,
    resolvedIncidentsCount
  );

  return {
    filters: formatAppliedFilters(filters),
    mttrMinutes,
    resolvedIncidentsCount,
    totalResolutionMinutes,
    unit: 'minutes',
  };
};

/**
 * Aggregate incident totals, active/resolved counts, and average resolution duration by severity.
 * @param {object} [filters={}]
 */
export const getSeverityAnalytics = async (filters = {}) => {
  const baseMatch = buildIncidentMatchFilter(filters);
  const pipeline = [];
  if (Object.keys(baseMatch).length > 0) {
    pipeline.push({ $match: baseMatch });
  }

  pipeline.push({
    $group: {
      _id: '$severity',
      totalIncidents: { $sum: 1 },
      activeIncidents: {
        $sum: { $cond: [{ $in: ['$status', ACTIVE_STATUSES] }, 1, 0] },
      },
      resolvedIncidents: {
        $sum: { $cond: [{ $eq: ['$status', INCIDENT_STATUSES.RESOLVED] }, 1, 0] },
      },
      validMttrCount: {
        $sum: { $cond: [validResolutionCondition, 1, 0] },
      },
      validMttrDurationMs: {
        $sum: {
          $cond: [
            validResolutionCondition,
            { $subtract: ['$resolvedAt', '$detectedAt'] },
            0,
          ],
        },
      },
    },
  });

  const rows = await Incident.aggregate(pipeline);
  const rowMap = new Map(rows.map((row) => [row._id, row]));

  const breakdown = INCIDENT_SEVERITIES.map((severity) => {
    const row = rowMap.get(severity);
    return {
      severity,
      totalIncidents: row?.totalIncidents || 0,
      activeIncidents: row?.activeIncidents || 0,
      resolvedIncidents: row?.resolvedIncidents || 0,
      averageResolutionMinutes: computeAverageMinutes(
        row?.validMttrDurationMs || 0,
        row?.validMttrCount || 0
      ),
    };
  });

  const totals = Object.fromEntries(
    breakdown.map((entry) => [entry.severity, entry.totalIncidents])
  );

  return {
    filters: formatAppliedFilters(filters),
    totals,
    breakdown,
  };
};

/**
 * Aggregate incident counts and percentages grouped by lifecycle status.
 * @param {object} [filters={}]
 */
export const getStatusAnalytics = async (filters = {}) => {
  const baseMatch = buildIncidentMatchFilter(filters);
  const pipeline = [];
  if (Object.keys(baseMatch).length > 0) {
    pipeline.push({ $match: baseMatch });
  }

  pipeline.push({
    $group: {
      _id: '$status',
      count: { $sum: 1 },
    },
  });

  const rows = await Incident.aggregate(pipeline);
  const rowMap = new Map(rows.map((row) => [row._id, row.count]));
  const totalIncidents = rows.reduce((acc, row) => acc + row.count, 0);

  const breakdown = Object.values(INCIDENT_STATUSES).map((status) => {
    const count = rowMap.get(status) || 0;
    return {
      status,
      count,
      percentage: buildPercentage(count, totalIncidents),
    };
  });

  return {
    filters: formatAppliedFilters(filters),
    totalIncidents,
    breakdown,
  };
};

/**
 * Aggregate operational incident metrics per microservice using $lookup,
 * ensuring services without incidents appear cleanly.
 * @param {object} [filters={}]
 */
export const getServiceAnalytics = async (filters = {}) => {
  const targetServiceId = filters.serviceId || filters.service;
  const incidentMatch = buildIncidentMatchFilter(filters, { includeService: false });

  const servicePipeline = [];
  if (targetServiceId) {
    servicePipeline.push({
      $match: { _id: new mongoose.Types.ObjectId(targetServiceId) },
    });
  }

  const lookupPipeline = [];
  if (Object.keys(incidentMatch).length > 0) {
    lookupPipeline.push({ $match: incidentMatch });
  }
  lookupPipeline.push({
    $project: {
      status: 1,
      severity: 1,
      detectedAt: 1,
      resolvedAt: 1,
    },
  });

  servicePipeline.push(
    {
      $lookup: {
        from: Incident.collection.name,
        localField: '_id',
        foreignField: 'affectedServices',
        pipeline: lookupPipeline,
        as: 'matchedIncidents',
      },
    },
    {
      $project: {
        _id: 0,
        serviceId: '$_id',
        name: '$name',
        environment: '$environment',
        owner: '$owner',
        totalIncidents: { $size: '$matchedIncidents' },
        activeIncidents: {
          $size: {
            $filter: {
              input: '$matchedIncidents',
              as: 'inc',
              cond: { $in: ['$$inc.status', ACTIVE_STATUSES] },
            },
          },
        },
        resolvedIncidents: {
          $size: {
            $filter: {
              input: '$matchedIncidents',
              as: 'inc',
              cond: { $eq: ['$$inc.status', INCIDENT_STATUSES.RESOLVED] },
            },
          },
        },
        criticalIncidents: {
          $size: {
            $filter: {
              input: '$matchedIncidents',
              as: 'inc',
              cond: { $eq: ['$$inc.severity', 'SEV-1'] },
            },
          },
        },
        validMttrDurationsMs: {
          $map: {
            input: {
              $filter: {
                input: '$matchedIncidents',
                as: 'inc',
                cond: {
                  $and: [
                    { $eq: ['$$inc.status', INCIDENT_STATUSES.RESOLVED] },
                    { $eq: [{ $type: '$$inc.detectedAt' }, 'date'] },
                    { $eq: [{ $type: '$$inc.resolvedAt' }, 'date'] },
                    { $gte: ['$$inc.resolvedAt', '$$inc.detectedAt'] },
                  ],
                },
              },
            },
            as: 'resolvedInc',
            in: { $subtract: ['$$resolvedInc.resolvedAt', '$$resolvedInc.detectedAt'] },
          },
        },
      },
    },
    {
      $project: {
        serviceId: 1,
        name: 1,
        environment: 1,
        owner: 1,
        totalIncidents: 1,
        activeIncidents: 1,
        resolvedIncidents: 1,
        criticalIncidents: 1,
        averageResolutionMinutes: {
          $cond: [
            { $gt: [{ $size: '$validMttrDurationsMs' }, 0] },
            {
              $round: [
                {
                  $divide: [{ $avg: '$validMttrDurationsMs' }, MS_PER_MINUTE],
                },
                2,
              ],
            },
            null,
          ],
        },
      },
    },
    { $sort: { totalIncidents: -1, name: 1 } }
  );

  const services = await Service.aggregate(servicePipeline);

  return {
    filters: formatAppliedFilters(filters),
    count: services.length,
    services,
  };
};

/**
 * Resolve default UTC start/end window for daily trends when bounds are omitted.
 * @param {{ startDate?: Date, endDate?: Date }} filters
 */
const resolveTrendDateWindow = (filters = {}) => {
  const now = new Date();
  let endDate = filters.endDate;
  let startDate = filters.startDate;

  if (!endDate) {
    endDate = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999)
    );
  }

  if (!startDate) {
    const base = new Date(endDate.getTime());
    base.setUTCDate(base.getUTCDate() - (DEFAULT_TREND_WINDOW_DAYS - 1));
    startDate = new Date(
      Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate(), 0, 0, 0, 0)
    );
  }

  return { startDate, endDate };
};

/**
 * Aggregate daily incident counts grouped by UTC day in chronological order.
 * @param {object} [filters={}]
 */
export const getIncidentTrends = async (filters = {}) => {
  const { startDate, endDate } = resolveTrendDateWindow(filters);
  const resolvedFilters = {
    ...filters,
    startDate,
    endDate,
  };
  const match = buildIncidentMatchFilter(resolvedFilters);

  const rows = await Incident.aggregate([
    { $match: match },
    {
      $group: {
        _id: {
          $dateToString: {
            format: '%Y-%m-%d',
            date: '$detectedAt',
            timezone: 'UTC',
          },
        },
        totalIncidents: { $sum: 1 },
        resolvedIncidents: {
          $sum: { $cond: [{ $eq: ['$status', INCIDENT_STATUSES.RESOLVED] }, 1, 0] },
        },
        activeIncidents: {
          $sum: { $cond: [{ $in: ['$status', ACTIVE_STATUSES] }, 1, 0] },
        },
      },
    },
    {
      $project: {
        _id: 0,
        date: '$_id',
        totalIncidents: 1,
        resolvedIncidents: 1,
        activeIncidents: 1,
      },
    },
    { $sort: { date: 1 } },
  ]);

  return {
    filters: formatAppliedFilters(resolvedFilters),
    count: rows.length,
    trends: rows,
  };
};
