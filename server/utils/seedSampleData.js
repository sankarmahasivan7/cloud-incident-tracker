import { pathToFileURL } from 'node:url';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import Incident, { INCIDENT_STATUSES } from '../models/Incident.js';
import PostMortem from '../models/PostMortem.js';
import Service, { SERVICE_ENVIRONMENTS } from '../models/Service.js';
import User, { USER_ROLES } from '../models/User.js';

const hoursAgo = (hours) => new Date(Date.now() - hours * 60 * 60 * 1000);

const SAMPLE_ENGINEERS = [
  {
    name: 'Maya Patel',
    email: 'maya.patel@demo.cloudops.local',
    password: 'DemoEngineer!2026',
    role: USER_ROLES.ENGINEER,
  },
  {
    name: 'Arjun Nair',
    email: 'arjun.nair@demo.cloudops.local',
    password: 'DemoEngineer!2026',
    role: USER_ROLES.ENGINEER,
  },
];

const SAMPLE_SERVICES = [
  {
    name: 'api-gateway',
    description: 'Primary edge ingress proxy, TLS termination, and rate-limiting gateway.',
    environment: SERVICE_ENVIRONMENTS.PRODUCTION,
    owner: 'Platform Edge Team',
  },
  {
    name: 'auth-identity-service',
    description: 'OAuth2 token issuer, JWT validation, and RBAC session verification API.',
    environment: SERVICE_ENVIRONMENTS.PRODUCTION,
    owner: 'Core Security Team',
  },
  {
    name: 'payment-ledger-api',
    description: 'Double-entry billing processor, webhook dispatcher, and invoice sync.',
    environment: SERVICE_ENVIRONMENTS.PRODUCTION,
    owner: 'Payments Reliability',
  },
  {
    name: 'telemetry-ingestor',
    description: 'High-throughput metrics and OpenTelemetry span collection pipeline.',
    environment: SERVICE_ENVIRONMENTS.PRODUCTION,
    owner: 'Observability SRE',
  },
  {
    name: 'checkout-worker',
    description: 'Asynchronous order settlement and inventory reservation queue consumers.',
    environment: SERVICE_ENVIRONMENTS.STAGING,
    owner: 'Commerce Core',
  },
  {
    name: 'sandbox-notifier',
    description: 'Internal webhook and Slack alert formatter for pre-release verification.',
    environment: SERVICE_ENVIRONMENTS.DEVELOPMENT,
    owner: 'Developer Experience',
  },
];

const buildSampleIncidents = ({ serviceMap, users }) => {
  const [primaryUser, secondaryUser = primaryUser, tertiaryUser = primaryUser] = users;

  // Helper to attach clean relative UTC timestamps & lifecycle trails
  const d1 = hoursAgo(0.5); // 30m ago - INVESTIGATING
  const d2 = hoursAgo(3.5); // 3.5h ago - INVESTIGATING

  const d3 = hoursAgo(6); // MITIGATED
  const m3 = hoursAgo(5.2);

  const d4 = hoursAgo(14); // MITIGATED
  const m4 = hoursAgo(13);

  // Resolved incidents across the past 6 days (durations: 45m, 90m, 60m, 120m, 35m -> Avg MTTR 70m)
  const d5 = hoursAgo(26);
  const m5 = new Date(d5.getTime() + 18 * 60000);
  const r5 = new Date(d5.getTime() + 45 * 60000);

  const d6 = hoursAgo(50);
  const m6 = new Date(d6.getTime() + 35 * 60000);
  const r6 = new Date(d6.getTime() + 90 * 60000);

  const d7 = hoursAgo(74);
  const m7 = new Date(d7.getTime() + 25 * 60000);
  const r7 = new Date(d7.getTime() + 60 * 60000);

  const d8 = hoursAgo(102);
  const m8 = new Date(d8.getTime() + 50 * 60000);
  const r8 = new Date(d8.getTime() + 120 * 60000);

  const d9 = hoursAgo(128);
  const m9 = new Date(d9.getTime() + 15 * 60000);
  const r9 = new Date(d9.getTime() + 35 * 60000);

  return [
    {
      title: 'Production API Gateway 502 Bad Gateway Spike',
      description:
        'Upstream connection resets observed on 14% of edge ingress requests across ap-south-1 following TLS cipher rotation.',
      severity: 'SEV-1',
      status: INCIDENT_STATUSES.INVESTIGATING,
      affectedServices: [serviceMap.get('api-gateway')._id, serviceMap.get('auth-identity-service')._id],
      reportedBy: primaryUser._id,
      assignedTo: secondaryUser._id,
      detectedAt: d1,
      statusHistory: [],
    },
    {
      title: 'Telemetry Ingestor Kafka Consumer Lag Increasing',
      description:
        'Span ingestion consumer group lagging by 180k messages during peak container autoscaling burst.',
      severity: 'SEV-3',
      status: INCIDENT_STATUSES.INVESTIGATING,
      affectedServices: [serviceMap.get('telemetry-ingestor')._id],
      reportedBy: secondaryUser._id,
      assignedTo: tertiaryUser._id,
      detectedAt: d2,
      statusHistory: [],
    },
    {
      title: 'Payment Ledger Webhook Retry Saturation',
      description:
        'Duplicate idempotency lock contention elevated checkout p99 latency to 4.2s before concurrency cap was lowered.',
      severity: 'SEV-2',
      status: INCIDENT_STATUSES.MITIGATED,
      affectedServices: [serviceMap.get('payment-ledger-api')._id],
      reportedBy: primaryUser._id,
      assignedTo: secondaryUser._id,
      detectedAt: d3,
      mitigatedAt: m3,
      statusHistory: [
        {
          previousStatus: INCIDENT_STATUSES.INVESTIGATING,
          newStatus: INCIDENT_STATUSES.MITIGATED,
          changedBy: secondaryUser._id,
          changedAt: m3,
          comment: 'Throttled webhook retry worker pool from 64 to 16 threads; latency stabilized.',
        },
      ],
    },
    {
      title: 'Sandbox Notifier Slack Formatting Failure',
      description:
        'Markdown escaping mismatch caused payload rejections for multi-line staging incident alerts.',
      severity: 'SEV-4',
      status: INCIDENT_STATUSES.MITIGATED,
      affectedServices: [serviceMap.get('sandbox-notifier')._id],
      reportedBy: tertiaryUser._id,
      assignedTo: primaryUser._id,
      detectedAt: d4,
      mitigatedAt: m4,
      statusHistory: [
        {
          previousStatus: INCIDENT_STATUSES.INVESTIGATING,
          newStatus: INCIDENT_STATUSES.MITIGATED,
          changedBy: primaryUser._id,
          changedAt: m4,
          comment: 'Temporarily fell back to plain-text alert payloads pending patch rollout.',
        },
      ],
    },
    {
      title: 'Auth Identity Token Signing Key Cache Exhaustion',
      description:
        'JWKS key cache miss loop saturated Redis read replicas causing 401/500 auth errors for active dashboard sessions.',
      severity: 'SEV-1',
      status: INCIDENT_STATUSES.RESOLVED,
      affectedServices: [serviceMap.get('auth-identity-service')._id, serviceMap.get('api-gateway')._id],
      reportedBy: primaryUser._id,
      assignedTo: secondaryUser._id,
      detectedAt: d5,
      mitigatedAt: m5,
      resolvedAt: r5,
      statusHistory: [
        {
          previousStatus: INCIDENT_STATUSES.INVESTIGATING,
          newStatus: INCIDENT_STATUSES.MITIGATED,
          changedBy: secondaryUser._id,
          changedAt: m5,
          comment: 'Enabled in-process JWKS fallback cache with 5-minute TTL.',
        },
        {
          previousStatus: INCIDENT_STATUSES.MITIGATED,
          newStatus: INCIDENT_STATUSES.RESOLVED,
          changedBy: primaryUser._id,
          changedAt: r5,
          comment: 'Redis replica CPU normalized below 25% and zero auth 5xx observed.',
        },
      ],
      postMortem: {
        summary:
          'A JWKS cache-invalidation bug caused every incoming token verification to query Redis concurrently, exhausting replica connections for 45 minutes.',
        rootCause:
          'Missing negative caching and single-flight lock on JWKS key refresh after key-rotation deployment.',
        businessImpact:
          'Approximately 11% of API logins failed during the 18-minute pre-mitigation window.',
        resolutionSteps:
          'Rolled out in-memory single-flight JWKS caching, increased Redis read pool limits, and drained stalled pods.',
        lessonsLearned:
          'Authentication dependencies must degrade gracefully with local in-memory key caching during Redis spikes.',
        preventiveActions:
          'Added chaos test for Redis latency spikes and enforced single-flight caching on all auth middleware lookups.',
      },
    },
    {
      title: 'Database Connection Pool Exhaustion in Payment Ledger',
      description:
        'Long-running reconciliation queries held primary MongoDB connections past pool cap during nightly settlement.',
      severity: 'SEV-1',
      status: INCIDENT_STATUSES.RESOLVED,
      affectedServices: [serviceMap.get('payment-ledger-api')._id, serviceMap.get('api-gateway')._id],
      reportedBy: secondaryUser._id,
      assignedTo: primaryUser._id,
      detectedAt: d6,
      mitigatedAt: m6,
      resolvedAt: r6,
      statusHistory: [
        {
          previousStatus: INCIDENT_STATUSES.INVESTIGATING,
          newStatus: INCIDENT_STATUSES.MITIGATED,
          changedBy: primaryUser._id,
          changedAt: m6,
          comment: 'Paused batch reconciliation job and shifted read analytics to secondary member.',
        },
        {
          previousStatus: INCIDENT_STATUSES.MITIGATED,
          newStatus: INCIDENT_STATUSES.RESOLVED,
          changedBy: secondaryUser._id,
          changedAt: r6,
          comment: 'Added compound index and maxTimeMS guard on reconciliation aggregation.',
        },
      ],
      postMortem: {
        summary:
          'Unindexed nightly billing reconciliation scans saturated the shared MongoDB connection pool for 90 minutes.',
        rootCause:
          'Missing compound index on ledger settlement timestamps combined with unbounded connection pool retries.',
        businessImpact:
          'Delayed invoice webhook delivery for 1,400 enterprise accounts and triggered elevated checkout latency.',
        resolutionSteps:
          'Halted cron batch execution, deployed targeted compound index, and routed reporting reads to secondaries.',
        lessonsLearned:
          'Background batch jobs must never share the same uncapped database pool as customer checkout traffic.',
        preventiveActions:
          'Enforced readPreference=secondaryPreferred and maxPoolSize bounds on all batch ledger workers.',
      },
    },
    {
      title: 'Telemetry Ingestor Memory Leak on High-Cardinality Labels',
      description:
        'Unbounded container ID tag cardinality caused OOMKills across 3 of 6 telemetry collector pods.',
      severity: 'SEV-2',
      status: INCIDENT_STATUSES.RESOLVED,
      affectedServices: [serviceMap.get('telemetry-ingestor')._id],
      reportedBy: tertiaryUser._id,
      assignedTo: secondaryUser._id,
      detectedAt: d7,
      mitigatedAt: m7,
      resolvedAt: r7,
      statusHistory: [
        {
          previousStatus: INCIDENT_STATUSES.INVESTIGATING,
          newStatus: INCIDENT_STATUSES.MITIGATED,
          changedBy: secondaryUser._id,
          changedAt: m7,
          comment: 'Dropped dynamic pod-hash label at collector relabel stage and doubled pod replicas.',
        },
        {
          previousStatus: INCIDENT_STATUSES.MITIGATED,
          newStatus: INCIDENT_STATUSES.RESOLVED,
          changedBy: tertiaryUser._id,
          changedAt: r7,
          comment: 'Heap memory steady at 48% across all collectors after deploying cardinality guard.',
        },
      ],
      postMortem: {
        summary:
          'A microservice release emitted ephemeral UUID route parameters in HTTP metric labels, crashing telemetry collectors.',
        rootCause:
          'Router metric middleware recorded raw req.originalUrl instead of parameterized Express route patterns.',
        businessImpact:
          'Delayed observability dashboards by 25 minutes; no customer-facing API downtime.',
        resolutionSteps:
          'Filtered raw UUID segments via collector drop rules and patched upstream route template normalization.',
        lessonsLearned:
          'Metric cardinality caps should be enforced at both SDK emission and collector ingestion boundaries.',
        preventiveActions:
          'Added CI linter check blocking unparameterized URL labels and enabled strict collector series caps.',
      },
    },
    {
      title: 'Staging Checkout Worker Dead-Letter Queue Overflow',
      description:
        'Schema version mismatch after staging contract update stalled checkout queue consumers.',
      severity: 'SEV-3',
      status: INCIDENT_STATUSES.RESOLVED,
      affectedServices: [serviceMap.get('checkout-worker')._id],
      reportedBy: secondaryUser._id,
      assignedTo: tertiaryUser._id,
      detectedAt: d8,
      mitigatedAt: m8,
      resolvedAt: r8,
      statusHistory: [
        {
          previousStatus: INCIDENT_STATUSES.INVESTIGATING,
          newStatus: INCIDENT_STATUSES.MITIGATED,
          changedBy: tertiaryUser._id,
          changedAt: m8,
          comment: 'Pinned staging worker schema parser to accept v1 and v2 payloads.',
        },
        {
          previousStatus: INCIDENT_STATUSES.MITIGATED,
          newStatus: INCIDENT_STATUSES.RESOLVED,
          changedBy: secondaryUser._id,
          changedAt: r8,
          comment: 'Replayed 420 dead-letter messages successfully.',
        },
      ],
      postMortem: {
        summary:
          'Incompatible event payload change stalled staging checkout workers for 2 hours until backward compatibility was restored.',
        rootCause:
          'Upstream producer removed optional currencyMetadata field without bumping queue topic version.',
        businessImpact:
          'Blocked automated staging E2E release pipeline for 2 hours; zero production impact.',
        resolutionSteps:
          'Added schema compatibility fallback in consumer and drained dead-letter backlog.',
        lessonsLearned:
          'Event schema changes require additive-only contract checks in CI before staging merge.',
        preventiveActions:
          'Enabled JSON-schema backward-compatibility gates in CI workflow for queue contracts.',
      },
    },
    {
      title: 'API Gateway Stale Health-Check Interval During Rolling Deploy',
      description:
        'Brief 503 burst during canary pod termination before drain grace period aligned with load balancer checks.',
      severity: 'SEV-4',
      status: INCIDENT_STATUSES.RESOLVED,
      affectedServices: [serviceMap.get('api-gateway')._id],
      reportedBy: primaryUser._id,
      assignedTo: primaryUser._id,
      detectedAt: d9,
      mitigatedAt: m9,
      resolvedAt: r9,
      statusHistory: [
        {
          previousStatus: INCIDENT_STATUSES.INVESTIGATING,
          newStatus: INCIDENT_STATUSES.MITIGATED,
          changedBy: primaryUser._id,
          changedAt: m9,
          comment: 'Paused rolling rollout and bumped readiness probe failure threshold.',
        },
        {
          previousStatus: INCIDENT_STATUSES.MITIGATED,
          newStatus: INCIDENT_STATUSES.RESOLVED,
          changedBy: primaryUser._id,
          changedAt: r9,
          comment: 'Completed deployment with preStop 15s sleep hook; zero dropped requests.',
        },
      ],
      // Deliberately left without postMortem so user can test creating a new Post-Mortem on a RESOLVED incident
      postMortem: null,
    },
  ];
};

export const seedSampleData = async () => {
  await connectDatabase();

  // 1. Ensure sample engineers exist (preserving all existing registered/admin accounts)
  for (const eng of SAMPLE_ENGINEERS) {
    const existing = await User.findOne({ email: eng.email });
    if (!existing) {
      await User.create(eng);
    }
  }

  const allUsers = await User.find().sort({ createdAt: 1 });
  const primaryUser = allUsers[0];
  const secondaryUser = allUsers[1] || primaryUser;
  const tertiaryUser = allUsers[2] || secondaryUser;

  // 2. Idempotently ensure sample microservices exist
  const serviceMap = new Map();
  let servicesCreated = 0;

  for (const svcData of SAMPLE_SERVICES) {
    let svc = await Service.findOne({ name: svcData.name });
    if (!svc) {
      svc = await Service.create(svcData);
      servicesCreated += 1;
    }
    serviceMap.set(svc.name, svc);
  }

  // 3. Idempotently create sample incidents and post-mortems
  const sampleIncidents = buildSampleIncidents({
    serviceMap,
    users: [primaryUser, secondaryUser, tertiaryUser],
  });

  let incidentsCreated = 0;
  let postMortemsCreated = 0;

  for (const item of sampleIncidents) {
    let incident = await Incident.findOne({ title: item.title });
    if (!incident) {
      const { postMortem: _pm, ...incidentDocData } = item;
      incident = await Incident.create(incidentDocData);
      incidentsCreated += 1;
    }

    if (item.postMortem && incident.status === INCIDENT_STATUSES.RESOLVED) {
      const existingPm = await PostMortem.exists({ incident: incident._id });
      if (!existingPm) {
        await PostMortem.create({
          incident: incident._id,
          ...item.postMortem,
          createdBy: primaryUser._id,
        });
        postMortemsCreated += 1;
      }
    }
  }

  return {
    servicesCreated,
    incidentsCreated,
    postMortemsCreated,
    totals: {
      users: await User.countDocuments(),
      services: await Service.countDocuments(),
      incidents: await Incident.countDocuments(),
      postMortems: await PostMortem.countDocuments(),
    },
  };
};

const runCli = async () => {
  try {
    const summary = await seedSampleData();
    console.log('[seed:demo] Sample operational data ready:', summary);
    await disconnectDatabase();
    process.exit(0);
  } catch (err) {
    console.error('[seed:demo] Failed:', err.message);
    await disconnectDatabase().catch(() => {});
    process.exit(1);
  }
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runCli();
}
