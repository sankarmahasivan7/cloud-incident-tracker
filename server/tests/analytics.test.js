import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, beforeEach, describe, it } from 'node:test';
import mongoose from 'mongoose';
import app from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import Incident, { INCIDENT_STATUSES } from '../models/Incident.js';
import Service, { SERVICE_ENVIRONMENTS } from '../models/Service.js';
import User, { USER_ROLES } from '../models/User.js';
import { signAuthToken } from '../utils/jwt.js';

const TEST_JWT_SECRET = 'test-stage7-super-secure-jwt-signing-secret-2026';
const STRONG_PASSWORD = 'SecurePassword!2026';
const testUri = process.env.TEST_MONGODB_URI;

describe(
  'Stage 7 Integration Tests — Operational Analytics & MTTR Aggregation',
  { skip: !testUri ? 'Set TEST_MONGODB_URI to execute Stage 7 integration tests' : false },
  () => {
    let server;
    let baseUrl;
    let engineerUser;
    let engineerToken;
    let gatewaySvc;
    let authSvc;
    let idleSvc;

    const requestJson = async (path, options = {}) => {
      const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
      const res = await fetch(`${baseUrl}${path}`, {
        method: options.method || 'GET',
        headers,
      });
      const body = await res.json();
      return { status: res.status, body };
    };

    const authHeaders = () => ({ Authorization: `Bearer ${engineerToken}` });

    const seedAnalyticsDataset = async () => {
      // Incident A: SEV-1, RESOLVED, 60 min (2026-12-10)
      const aDetect = new Date('2026-12-10T01:00:00.000Z');
      const aResolve = new Date('2026-12-10T02:00:00.000Z');

      // Incident B: SEV-1, RESOLVED, 120 min (2026-12-10)
      const bDetect = new Date('2026-12-10T04:00:00.000Z');
      const bResolve = new Date('2026-12-10T06:00:00.000Z');

      // Incident C: SEV-2, RESOLVED, 90 min (2026-12-11)
      const cDetect = new Date('2026-12-11T10:00:00.000Z');
      const cResolve = new Date('2026-12-11T11:30:00.000Z');

      // Incident D: SEV-2, INVESTIGATING (active, 2026-12-11)
      const dDetect = new Date('2026-12-11T14:00:00.000Z');

      // Incident E: SEV-3, MITIGATED (active, 2026-12-12)
      const eDetect = new Date('2026-12-12T08:00:00.000Z');
      const eMitigate = new Date('2026-12-12T08:20:00.000Z');

      await Incident.create([
        {
          title: 'Incident A - Gateway outage',
          description: '60-minute resolved critical outage on gateway.',
          severity: 'SEV-1',
          status: INCIDENT_STATUSES.RESOLVED,
          affectedServices: [gatewaySvc._id],
          reportedBy: engineerUser._id,
          detectedAt: aDetect,
          mitigatedAt: aDetect,
          resolvedAt: aResolve,
        },
        {
          title: 'Incident B - Gateway + Auth outage',
          description: '120-minute resolved critical outage across gateway and auth.',
          severity: 'SEV-1',
          status: INCIDENT_STATUSES.RESOLVED,
          affectedServices: [gatewaySvc._id, authSvc._id],
          reportedBy: engineerUser._id,
          detectedAt: bDetect,
          mitigatedAt: bDetect,
          resolvedAt: bResolve,
        },
        {
          title: 'Incident C - Auth latency',
          description: '90-minute resolved SEV-2 incident on auth service.',
          severity: 'SEV-2',
          status: INCIDENT_STATUSES.RESOLVED,
          affectedServices: [authSvc._id],
          reportedBy: engineerUser._id,
          detectedAt: cDetect,
          mitigatedAt: cDetect,
          resolvedAt: cResolve,
        },
        {
          title: 'Incident D - Active investigation',
          description: 'Unresolved SEV-2 investigating incident on gateway.',
          severity: 'SEV-2',
          status: INCIDENT_STATUSES.INVESTIGATING,
          affectedServices: [gatewaySvc._id],
          reportedBy: engineerUser._id,
          detectedAt: dDetect,
        },
        {
          title: 'Incident E - Mitigated minor issue',
          description: 'Unresolved SEV-3 mitigated incident on auth service.',
          severity: 'SEV-3',
          status: INCIDENT_STATUSES.MITIGATED,
          affectedServices: [authSvc._id],
          reportedBy: engineerUser._id,
          detectedAt: eDetect,
          mitigatedAt: eMitigate,
        },
      ]);
    };

    before(async () => {
      process.env.JWT_SECRET = TEST_JWT_SECRET;
      process.env.JWT_EXPIRES_IN = '1h';
      await connectDatabase(testUri, { dbName: 'cit_test_analytics' });
      await Promise.all([
        User.syncIndexes(),
        Service.syncIndexes(),
        Incident.syncIndexes(),
      ]);

      server = http.createServer(app);
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      baseUrl = `http://127.0.0.1:${server.address().port}`;
    });

    beforeEach(async () => {
      await Promise.all([
        Incident.deleteMany({}),
        Service.deleteMany({}),
        User.deleteMany({}),
      ]);

      engineerUser = await User.create({
        name: 'Analytics Engineer',
        email: 'analytics.eng@example.com',
        password: STRONG_PASSWORD,
        role: USER_ROLES.ENGINEER,
      });
      engineerToken = signAuthToken(engineerUser);

      [gatewaySvc, authSvc, idleSvc] = await Service.create([
        {
          name: 'api-gateway',
          description: 'Edge routing gateway.',
          environment: SERVICE_ENVIRONMENTS.PRODUCTION,
          owner: 'Platform',
        },
        {
          name: 'auth-service',
          description: 'Authentication and JWT issuance.',
          environment: SERVICE_ENVIRONMENTS.PRODUCTION,
          owner: 'Security',
        },
        {
          name: 'idle-analytics-svc',
          description: 'Service with zero recorded incidents.',
          environment: SERVICE_ENVIRONMENTS.STAGING,
          owner: 'Labs',
        },
      ]);
    });

    after(async () => {
      await Promise.all([
        Incident.deleteMany({}),
        Service.deleteMany({}),
        User.deleteMany({}),
      ]);
      await mongoose.connection.dropDatabase();
      if (server?.listening) {
        await new Promise((resolve, reject) =>
          server.close((err) => (err ? reject(err) : resolve()))
        );
      }
      await disconnectDatabase();
    });

    it('2 & 14. Handles empty database and zero resolved incidents safely without division-by-zero', async () => {
      const unauthRes = await requestJson('/api/analytics/dashboard');
      assert.equal(unauthRes.status, 401);

      const emptyDash = await requestJson('/api/analytics/dashboard', {
        headers: authHeaders(),
      });
      assert.equal(emptyDash.status, 200);
      assert.deepEqual(emptyDash.body.data.summary, {
        totalIncidents: 0,
        activeIncidents: 0,
        investigatingIncidents: 0,
        mitigatedIncidents: 0,
        resolvedIncidents: 0,
        criticalIncidents: 0,
        overallMttrMinutes: null,
        mttrSampleCount: 0,
      });
      assert.equal(emptyDash.body.data.severityDistribution.length, 4);
      assert.equal(emptyDash.body.data.statusDistribution[0].percentage, 0);
      assert.deepEqual(emptyDash.body.data.recentIncidents, []);

      // Add 1 unresolved incident and verify MTTR remains null with count 0
      await Incident.create({
        title: 'Only active incident',
        description: 'Active investigating incident with zero resolved incidents.',
        severity: 'SEV-1',
        affectedServices: [gatewaySvc._id],
        reportedBy: engineerUser._id,
      });

      const zeroResolvedMttr = await requestJson('/api/analytics/mttr', {
        headers: authHeaders(),
      });
      assert.equal(zeroResolvedMttr.status, 200);
      assert.equal(zeroResolvedMttr.body.data.mttrMinutes, null);
      assert.equal(zeroResolvedMttr.body.data.resolvedIncidentsCount, 0);
      assert.equal(zeroResolvedMttr.body.data.totalResolutionMinutes, 0);
    });

    it('1, 3, 4 & 5. Calculates dashboard metrics, exact MTTR (60, 120, 90 -> 90), and excludes unresolved & invalid/negative durations', async () => {
      await seedAnalyticsDataset();

      // Insert raw invalid/corrupt RESOLVED records directly via driver to bypass Mongoose validation
      await Incident.collection.insertMany([
        {
          incidentId: 'INC-CORRUPT-NEG01',
          title: 'Corrupt negative duration incident',
          description: 'Resolved timestamp earlier than detected timestamp.',
          severity: 'SEV-4',
          status: INCIDENT_STATUSES.RESOLVED,
          affectedServices: [gatewaySvc._id],
          reportedBy: engineerUser._id,
          detectedAt: new Date('2026-12-12T10:00:00.000Z'),
          resolvedAt: new Date('2026-12-12T09:00:00.000Z'),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          incidentId: 'INC-CORRUPT-NULL1',
          title: 'Corrupt null resolvedAt incident',
          description: 'Resolved status without resolvedAt timestamp.',
          severity: 'SEV-4',
          status: INCIDENT_STATUSES.RESOLVED,
          affectedServices: [gatewaySvc._id],
          reportedBy: engineerUser._id,
          detectedAt: new Date('2026-12-12T10:00:00.000Z'),
          resolvedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]);

      // MTTR endpoint: only 60, 120, 90 valid resolved incidents => (60+120+90)/3 = 90 minutes
      const mttrRes = await requestJson('/api/analytics/mttr', {
        headers: authHeaders(),
      });
      assert.equal(mttrRes.status, 200);
      assert.equal(mttrRes.body.data.mttrMinutes, 90);
      assert.equal(mttrRes.body.data.resolvedIncidentsCount, 3);
      assert.equal(mttrRes.body.data.totalResolutionMinutes, 270);
      assert.equal(mttrRes.body.data.unit, 'minutes');

      // Dashboard overview (5 valid + 2 corrupt = 7 total; 2 active; 5 resolved; 2 SEV-1; MTTR = 90 across 3 valid samples)
      const dashRes = await requestJson('/api/analytics/dashboard', {
        headers: authHeaders(),
      });
      assert.equal(dashRes.status, 200);
      const { summary, recentIncidents, severityDistribution, statusDistribution } =
        dashRes.body.data;
      assert.equal(summary.totalIncidents, 7);
      assert.equal(summary.activeIncidents, 2);
      assert.equal(summary.investigatingIncidents, 1);
      assert.equal(summary.mitigatedIncidents, 1);
      assert.equal(summary.resolvedIncidents, 5);
      assert.equal(summary.criticalIncidents, 2);
      assert.equal(summary.overallMttrMinutes, 90);
      assert.equal(summary.mttrSampleCount, 3);
      assert.equal(recentIncidents.length, 5);
      assert.equal(severityDistribution.length, 4);
      assert.equal(statusDistribution.length, 3);
    });

    it('6 & 7. Calculates severity breakdown and status percentages accurately', async () => {
      await seedAnalyticsDataset();

      const sevRes = await requestJson('/api/analytics/severity', {
        headers: authHeaders(),
      });
      assert.equal(sevRes.status, 200);
      assert.deepEqual(sevRes.body.data.totals, {
        'SEV-1': 2,
        'SEV-2': 2,
        'SEV-3': 1,
        'SEV-4': 0,
      });

      const sev1 = sevRes.body.data.breakdown.find((s) => s.severity === 'SEV-1');
      assert.equal(sev1.activeIncidents, 0);
      assert.equal(sev1.resolvedIncidents, 2);
      assert.equal(sev1.averageResolutionMinutes, 90); // (60 + 120) / 2

      const sev2 = sevRes.body.data.breakdown.find((s) => s.severity === 'SEV-2');
      assert.equal(sev2.activeIncidents, 1);
      assert.equal(sev2.resolvedIncidents, 1);
      assert.equal(sev2.averageResolutionMinutes, 90);

      const sev4 = sevRes.body.data.breakdown.find((s) => s.severity === 'SEV-4');
      assert.equal(sev4.totalIncidents, 0);
      assert.equal(sev4.averageResolutionMinutes, null);

      const statusRes = await requestJson('/api/analytics/status', {
        headers: authHeaders(),
      });
      assert.equal(statusRes.status, 200);
      assert.equal(statusRes.body.data.totalIncidents, 5);
      const map = new Map(statusRes.body.data.breakdown.map((b) => [b.status, b]));
      assert.equal(map.get(INCIDENT_STATUSES.INVESTIGATING).count, 1);
      assert.equal(map.get(INCIDENT_STATUSES.INVESTIGATING).percentage, 20);
      assert.equal(map.get(INCIDENT_STATUSES.MITIGATED).count, 1);
      assert.equal(map.get(INCIDENT_STATUSES.MITIGATED).percentage, 20);
      assert.equal(map.get(INCIDENT_STATUSES.RESOLVED).count, 3);
      assert.equal(map.get(INCIDENT_STATUSES.RESOLVED).percentage, 60);
    });

    it('8 & 9. Aggregates service analytics via $lookup including services without incidents', async () => {
      await seedAnalyticsDataset();

      const svcRes = await requestJson('/api/analytics/services', {
        headers: authHeaders(),
      });
      assert.equal(svcRes.status, 200);
      assert.equal(svcRes.body.data.count, 3);

      const byName = new Map(svcRes.body.data.services.map((s) => [s.name, s]));

      const gw = byName.get('api-gateway');
      assert.equal(gw.totalIncidents, 3); // A, B, D
      assert.equal(gw.activeIncidents, 1); // D
      assert.equal(gw.resolvedIncidents, 2); // A (60m), B (120m)
      assert.equal(gw.criticalIncidents, 2); // A, B
      assert.equal(gw.averageResolutionMinutes, 90);

      const auth = byName.get('auth-service');
      assert.equal(auth.totalIncidents, 3); // B, C, E
      assert.equal(auth.activeIncidents, 1); // E
      assert.equal(auth.resolvedIncidents, 2); // B (120m), C (90m)
      assert.equal(auth.criticalIncidents, 1); // B
      assert.equal(auth.averageResolutionMinutes, 105); // (120 + 90) / 2

      const idle = byName.get('idle-analytics-svc');
      assert.equal(idle.totalIncidents, 0);
      assert.equal(idle.activeIncidents, 0);
      assert.equal(idle.resolvedIncidents, 0);
      assert.equal(idle.criticalIncidents, 0);
      assert.equal(idle.averageResolutionMinutes, null);
    });

    it('10–13. Supports daily UTC trends, date/severity/service filtering, empty ranges, and rejects invalid dates/serviceIds', async () => {
      await seedAnalyticsDataset();

      // 10. Daily UTC trends with explicit range
      const trendsRes = await requestJson(
        '/api/analytics/trends?startDate=2026-12-10&endDate=2026-12-12',
        { headers: authHeaders() }
      );
      assert.equal(trendsRes.status, 200);
      assert.deepEqual(trendsRes.body.data.trends, [
        { date: '2026-12-10', totalIncidents: 2, resolvedIncidents: 2, activeIncidents: 0 },
        { date: '2026-12-11', totalIncidents: 2, resolvedIncidents: 1, activeIncidents: 1 },
        { date: '2026-12-12', totalIncidents: 1, resolvedIncidents: 0, activeIncidents: 1 },
      ]);

      // Default trends when startDate/endDate omitted
      const defaultTrends = await requestJson('/api/analytics/trends', {
        headers: authHeaders(),
      });
      assert.equal(defaultTrends.status, 200);
      assert.ok(defaultTrends.body.data.filters.startDate);
      assert.ok(defaultTrends.body.data.filters.endDate);

      // Empty date range
      const emptyTrends = await requestJson(
        '/api/analytics/trends?startDate=2025-01-01&endDate=2025-01-10',
        { headers: authHeaders() }
      );
      assert.equal(emptyTrends.status, 200);
      assert.deepEqual(emptyTrends.body.data.trends, []);

      // 11. Combined filtering: startDate + endDate + severity + serviceId on /mttr and /dashboard
      const filteredMttr = await requestJson(
        `/api/analytics/mttr?startDate=2026-12-10&endDate=2026-12-11&severity=SEV-1&serviceId=${authSvc._id.toString()}`,
        { headers: authHeaders() }
      );
      assert.equal(filteredMttr.status, 200);
      assert.equal(filteredMttr.body.data.mttrMinutes, 120); // Only Incident B matches
      assert.equal(filteredMttr.body.data.resolvedIncidentsCount, 1);

      const filteredSvcAnalytics = await requestJson(
        `/api/analytics/services?startDate=2026-12-11&endDate=2026-12-12&serviceId=${authSvc._id.toString()}`,
        { headers: authHeaders() }
      );
      assert.equal(filteredSvcAnalytics.status, 200);
      assert.equal(filteredSvcAnalytics.body.data.count, 1);
      assert.equal(filteredSvcAnalytics.body.data.services[0].totalIncidents, 2); // C and E

      // 12. Invalid date parameters
      assert.equal(
        (
          await requestJson('/api/analytics/trends?startDate=not-a-date', {
            headers: authHeaders(),
          })
        ).status,
        400
      );
      assert.equal(
        (
          await requestJson('/api/analytics/dashboard?startDate=2026-02-30', {
            headers: authHeaders(),
          })
        ).status,
        400
      );
      assert.equal(
        (
          await requestJson('/api/analytics/mttr?startDate=2026-12-12&endDate=2026-12-01', {
            headers: authHeaders(),
          })
        ).status,
        400
      );

      // 13. Invalid service IDs
      assert.equal(
        (
          await requestJson('/api/analytics/dashboard?serviceId=bad-object-id', {
            headers: authHeaders(),
          })
        ).status,
        400
      );
      assert.equal(
        (
          await requestJson('/api/analytics/services?serviceId=bad-object-id', {
            headers: authHeaders(),
          })
        ).status,
        400
      );
    });
  }
);
