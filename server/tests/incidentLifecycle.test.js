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

const TEST_JWT_SECRET = 'test-stage5-super-secure-jwt-signing-secret-2026';
const STRONG_PASSWORD = 'SecurePassword!2026';
const testUri = process.env.TEST_MONGODB_URI;

describe(
  'Stage 5 Integration Tests — Incident Lifecycle Engine & Concurrency',
  { skip: !testUri ? 'Set TEST_MONGODB_URI to execute Stage 5 integration tests' : false },
  () => {
    let server;
    let baseUrl;
    let engineerOne;
    let engineerTwo;
    let adminUser;
    let engineerOneToken;
    let engineerTwoToken;
    let adminToken;
    let serviceDoc;

    const requestJson = async (path, options = {}) => {
      const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
      const res = await fetch(`${baseUrl}${path}`, {
        method: options.method || 'GET',
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      });
      const body = await res.json();
      return { status: res.status, body };
    };

    const authHeaders = (token) => ({ Authorization: `Bearer ${token}` });

    const createSeedIncident = (overrides = {}) =>
      Incident.create({
        title: 'Production database latency spike',
        description: 'Primary cluster query latency exceeded SLO threshold.',
        severity: 'SEV-1',
        affectedServices: [serviceDoc._id],
        reportedBy: engineerOne._id,
        ...overrides,
      });

    before(async () => {
      process.env.JWT_SECRET = TEST_JWT_SECRET;
      process.env.JWT_EXPIRES_IN = '1h';
      await connectDatabase(testUri, { dbName: 'cit_test_lifecycle' });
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

      [engineerOne, engineerTwo, adminUser] = await User.create([
        {
          name: 'Engineer Alpha',
          email: 'alpha.lifecycle@example.com',
          password: STRONG_PASSWORD,
          role: USER_ROLES.ENGINEER,
        },
        {
          name: 'Engineer Beta',
          email: 'beta.lifecycle@example.com',
          password: STRONG_PASSWORD,
          role: USER_ROLES.ENGINEER,
        },
        {
          name: 'Admin Commander',
          email: 'admin.lifecycle@example.com',
          password: STRONG_PASSWORD,
          role: USER_ROLES.ADMIN,
        },
      ]);

      engineerOneToken = signAuthToken(engineerOne);
      engineerTwoToken = signAuthToken(engineerTwo);
      adminToken = signAuthToken(adminUser);

      serviceDoc = await Service.create({
        name: 'orders-api',
        description: 'Order placement and fulfillment microservice.',
        environment: SERVICE_ENVIRONMENTS.PRODUCTION,
        owner: 'Core Commerce',
      });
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

    it('1 & 2. Allows INVESTIGATING -> MITIGATED -> RESOLVED and preserves fields', async () => {
      const incident = await createSeedIncident();
      const id = incident._id.toString();

      // 1. INVESTIGATING -> MITIGATED
      const mitigateRes = await requestJson(`/api/incidents/${id}/status`, {
        method: 'PATCH',
        headers: authHeaders(engineerOneToken),
        body: {
          status: INCIDENT_STATUSES.MITIGATED,
          comment: 'Temporary mitigation deployed via connection pool cap.',
        },
      });

      assert.equal(mitigateRes.status, 200);
      assert.equal(mitigateRes.body.data.incident.status, INCIDENT_STATUSES.MITIGATED);
      assert.equal(mitigateRes.body.data.incident.title, incident.title);
      assert.ok(mitigateRes.body.data.incident.mitigatedAt);
      assert.equal(mitigateRes.body.data.incident.resolvedAt, null);

      // 2. MITIGATED -> RESOLVED
      const resolveRes = await requestJson(`/api/incidents/${id}/status`, {
        method: 'PATCH',
        headers: authHeaders(adminToken),
        body: {
          status: INCIDENT_STATUSES.RESOLVED,
          comment: 'Root patch deployed and latency stabilized.',
        },
      });

      assert.equal(resolveRes.status, 200);
      assert.equal(resolveRes.body.data.incident.status, INCIDENT_STATUSES.RESOLVED);
      assert.equal(
        resolveRes.body.data.incident.mitigatedAt,
        mitigateRes.body.data.incident.mitigatedAt
      );
      assert.ok(resolveRes.body.data.incident.resolvedAt);
    });

    it('3–5. Rejects INVESTIGATING -> RESOLVED, RESOLVED -> INVESTIGATING, RESOLVED -> MITIGATED, and MITIGATED -> INVESTIGATING', async () => {
      const investigating = await createSeedIncident();
      const id = investigating._id.toString();

      // 3. INVESTIGATING -> RESOLVED
      const skipRes = await requestJson(`/api/incidents/${id}/status`, {
        method: 'PATCH',
        headers: authHeaders(engineerOneToken),
        body: { status: INCIDENT_STATUSES.RESOLVED },
      });
      assert.equal(skipRes.status, 409);

      // Move cleanly to MITIGATED, verify MITIGATED -> INVESTIGATING is rejected
      await requestJson(`/api/incidents/${id}/status`, {
        method: 'PATCH',
        headers: authHeaders(engineerOneToken),
        body: { status: INCIDENT_STATUSES.MITIGATED },
      });

      const backwardRes = await requestJson(`/api/incidents/${id}/status`, {
        method: 'PATCH',
        headers: authHeaders(engineerOneToken),
        body: { status: INCIDENT_STATUSES.INVESTIGATING },
      });
      assert.equal(backwardRes.status, 409);

      // Move cleanly to RESOLVED
      await requestJson(`/api/incidents/${id}/status`, {
        method: 'PATCH',
        headers: authHeaders(engineerOneToken),
        body: { status: INCIDENT_STATUSES.RESOLVED },
      });

      // 4. RESOLVED -> INVESTIGATING
      const reopenInvestigating = await requestJson(`/api/incidents/${id}/status`, {
        method: 'PATCH',
        headers: authHeaders(adminToken),
        body: { status: INCIDENT_STATUSES.INVESTIGATING },
      });
      assert.equal(reopenInvestigating.status, 409);

      // 5. RESOLVED -> MITIGATED
      const reopenMitigated = await requestJson(`/api/incidents/${id}/status`, {
        method: 'PATCH',
        headers: authHeaders(adminToken),
        body: { status: INCIDENT_STATUSES.MITIGATED },
      });
      assert.equal(reopenMitigated.status, 409);

      const dbIncident = await Incident.findById(id);
      assert.equal(dbIncident.status, INCIDENT_STATUSES.RESOLVED);
      assert.equal(dbIncident.statusHistory.length, 2);
    });

    it('6–8. Rejects invalid status/comment/ObjectId, missing incident (404), and unauthenticated requests (401)', async () => {
      const incident = await createSeedIncident();
      const id = incident._id.toString();

      // 6. Invalid status & invalid comment
      const badStatusRes = await requestJson(`/api/incidents/${id}/status`, {
        method: 'PATCH',
        headers: authHeaders(engineerOneToken),
        body: { status: 'CLOSED' },
      });
      assert.equal(badStatusRes.status, 400);

      const emptyCommentRes = await requestJson(`/api/incidents/${id}/status`, {
        method: 'PATCH',
        headers: authHeaders(engineerOneToken),
        body: { status: INCIDENT_STATUSES.MITIGATED, comment: '   ' },
      });
      assert.equal(emptyCommentRes.status, 400);

      const invalidIdRes = await requestJson('/api/incidents/invalid-object-id/status', {
        method: 'PATCH',
        headers: authHeaders(engineerOneToken),
        body: { status: INCIDENT_STATUSES.MITIGATED },
      });
      assert.equal(invalidIdRes.status, 400);

      // 7. Missing incident
      const missingId = new mongoose.Types.ObjectId().toString();
      const missingPatch = await requestJson(`/api/incidents/${missingId}/status`, {
        method: 'PATCH',
        headers: authHeaders(engineerOneToken),
        body: { status: INCIDENT_STATUSES.MITIGATED },
      });
      assert.equal(missingPatch.status, 404);

      const missingHistory = await requestJson(`/api/incidents/${missingId}/history`, {
        headers: authHeaders(engineerOneToken),
      });
      assert.equal(missingHistory.status, 404);

      // 8. Missing authentication
      const unauthPatch = await requestJson(`/api/incidents/${id}/status`, {
        method: 'PATCH',
        body: { status: INCIDENT_STATUSES.MITIGATED },
      });
      assert.equal(unauthPatch.status, 401);

      const unauthHistory = await requestJson(`/api/incidents/${id}/history`);
      assert.equal(unauthHistory.status, 401);
    });

    it('9 & 10. Records server-generated UTC timestamps and ignores client-supplied timestamps', async () => {
      const incident = await createSeedIncident();
      const id = incident._id.toString();
      const forgedTimestamp = '2001-01-01T00:00:00.000Z';

      const beforeMs = Date.now();
      const mitigateRes = await requestJson(`/api/incidents/${id}/status`, {
        method: 'PATCH',
        headers: authHeaders(engineerOneToken),
        body: {
          status: INCIDENT_STATUSES.MITIGATED,
          mitigatedAt: forgedTimestamp,
          resolvedAt: forgedTimestamp,
          detectedAt: forgedTimestamp,
          changedAt: forgedTimestamp,
        },
      });
      const afterMs = Date.now();

      assert.equal(mitigateRes.status, 200);
      const mitigatedMs = new Date(mitigateRes.body.data.incident.mitigatedAt).getTime();
      assert.ok(mitigatedMs >= beforeMs - 1000 && mitigatedMs <= afterMs + 1000);
      assert.notEqual(mitigateRes.body.data.incident.mitigatedAt, forgedTimestamp);
      assert.equal(mitigateRes.body.data.incident.resolvedAt, null);
      assert.ok(mitigatedMs >= new Date(incident.detectedAt).getTime());
    });

    it('11 & 12. Records user identity and returns chronological history (including empty history)', async () => {
      const incident = await createSeedIncident();
      const id = incident._id.toString();

      // Empty history before transitions
      const emptyHistoryRes = await requestJson(`/api/incidents/${id}/history`, {
        headers: authHeaders(engineerOneToken),
      });
      assert.equal(emptyHistoryRes.status, 200);
      assert.equal(emptyHistoryRes.body.count, 0);
      assert.deepEqual(emptyHistoryRes.body.data.history, []);

      await requestJson(`/api/incidents/${id}/status`, {
        method: 'PATCH',
        headers: authHeaders(engineerOneToken),
        body: {
          status: INCIDENT_STATUSES.MITIGATED,
          comment: 'Switched read traffic to healthy replica.',
        },
      });

      await requestJson(`/api/incidents/${id}/status`, {
        method: 'PATCH',
        headers: authHeaders(engineerTwoToken),
        body: {
          status: INCIDENT_STATUSES.RESOLVED,
        },
      });

      const historyRes = await requestJson(`/api/incidents/${id}/history`, {
        headers: authHeaders(adminToken),
      });

      assert.equal(historyRes.status, 200);
      assert.equal(historyRes.body.count, 2);
      assert.equal(historyRes.body.data.currentStatus, INCIDENT_STATUSES.RESOLVED);

      const [first, second] = historyRes.body.data.history;
      assert.equal(first.previousStatus, INCIDENT_STATUSES.INVESTIGATING);
      assert.equal(first.newStatus, INCIDENT_STATUSES.MITIGATED);
      assert.equal(first.changedBy._id, engineerOne._id.toString());
      assert.equal(first.changedBy.email, 'alpha.lifecycle@example.com');
      assert.equal(first.comment, 'Switched read traffic to healthy replica.');

      assert.equal(second.previousStatus, INCIDENT_STATUSES.MITIGATED);
      assert.equal(second.newStatus, INCIDENT_STATUSES.RESOLVED);
      assert.equal(second.changedBy._id, engineerTwo._id.toString());
      assert.equal(second.changedBy.email, 'beta.lifecycle@example.com');
      assert.equal(second.comment, null);

      assert.ok(new Date(first.changedAt).getTime() <= new Date(second.changedAt).getTime());
      assert.equal(JSON.stringify(historyRes.body).includes('$2'), false);
    });

    it('13. Rejects repeated identical transition requests without overwriting timestamps or duplicating history', async () => {
      const incident = await createSeedIncident();
      const id = incident._id.toString();

      const firstMitigate = await requestJson(`/api/incidents/${id}/status`, {
        method: 'PATCH',
        headers: authHeaders(engineerOneToken),
        body: { status: INCIDENT_STATUSES.MITIGATED },
      });
      assert.equal(firstMitigate.status, 200);
      const originalMitigatedAt = firstMitigate.body.data.incident.mitigatedAt;

      const repeatMitigate = await requestJson(`/api/incidents/${id}/status`, {
        method: 'PATCH',
        headers: authHeaders(engineerTwoToken),
        body: { status: INCIDENT_STATUSES.MITIGATED },
      });
      assert.equal(repeatMitigate.status, 409);

      const firstResolve = await requestJson(`/api/incidents/${id}/status`, {
        method: 'PATCH',
        headers: authHeaders(engineerOneToken),
        body: { status: INCIDENT_STATUSES.RESOLVED },
      });
      assert.equal(firstResolve.status, 200);
      const originalResolvedAt = firstResolve.body.data.incident.resolvedAt;

      const repeatResolve = await requestJson(`/api/incidents/${id}/status`, {
        method: 'PATCH',
        headers: authHeaders(adminToken),
        body: { status: INCIDENT_STATUSES.RESOLVED },
      });
      assert.equal(repeatResolve.status, 409);

      const dbIncident = await Incident.findById(id);
      assert.equal(dbIncident.mitigatedAt.toISOString(), originalMitigatedAt);
      assert.equal(dbIncident.resolvedAt.toISOString(), originalResolvedAt);
      assert.equal(dbIncident.statusHistory.length, 2);
    });

    it('14. Concurrent transition requests allow exactly one winner and prevent history/state corruption', async () => {
      const incident = await createSeedIncident();
      const id = incident._id.toString();

      // A. Concurrent identical MITIGATED transitions: strictly 1 winner (200), 3 conflicts (409)
      const mitigateRace = await Promise.all([
        requestJson(`/api/incidents/${id}/status`, {
          method: 'PATCH',
          headers: authHeaders(engineerOneToken),
          body: { status: INCIDENT_STATUSES.MITIGATED, comment: 'Attempt 1' },
        }),
        requestJson(`/api/incidents/${id}/status`, {
          method: 'PATCH',
          headers: authHeaders(engineerTwoToken),
          body: { status: INCIDENT_STATUSES.MITIGATED, comment: 'Attempt 2' },
        }),
        requestJson(`/api/incidents/${id}/status`, {
          method: 'PATCH',
          headers: authHeaders(adminToken),
          body: { status: INCIDENT_STATUSES.MITIGATED, comment: 'Attempt 3' },
        }),
        requestJson(`/api/incidents/${id}/status`, {
          method: 'PATCH',
          headers: authHeaders(engineerOneToken),
          body: { status: INCIDENT_STATUSES.MITIGATED, comment: 'Attempt 4' },
        }),
      ]);

      assert.equal(mitigateRace.filter((r) => r.status === 200).length, 1);
      assert.equal(mitigateRace.filter((r) => r.status === 409).length, 3);

      // B. Concurrent identical RESOLVED transitions: strictly 1 winner (200), 3 conflicts (409)
      const resolveRace = await Promise.all([
        requestJson(`/api/incidents/${id}/status`, {
          method: 'PATCH',
          headers: authHeaders(engineerOneToken),
          body: { status: INCIDENT_STATUSES.RESOLVED, comment: 'Resolve 1' },
        }),
        requestJson(`/api/incidents/${id}/status`, {
          method: 'PATCH',
          headers: authHeaders(engineerTwoToken),
          body: { status: INCIDENT_STATUSES.RESOLVED, comment: 'Resolve 2' },
        }),
        requestJson(`/api/incidents/${id}/status`, {
          method: 'PATCH',
          headers: authHeaders(adminToken),
          body: { status: INCIDENT_STATUSES.RESOLVED, comment: 'Resolve 3' },
        }),
        requestJson(`/api/incidents/${id}/status`, {
          method: 'PATCH',
          headers: authHeaders(engineerTwoToken),
          body: { status: INCIDENT_STATUSES.RESOLVED, comment: 'Resolve 4' },
        }),
      ]);

      assert.equal(resolveRace.filter((r) => r.status === 200).length, 1);
      assert.equal(resolveRace.filter((r) => r.status === 409).length, 3);

      const finalIncident = await Incident.findById(id).lean();
      assert.equal(finalIncident.status, INCIDENT_STATUSES.RESOLVED);
      assert.ok(finalIncident.mitigatedAt);
      assert.ok(finalIncident.resolvedAt);
      assert.equal(finalIncident.statusHistory.length, 2);
      assert.equal(finalIncident.statusHistory[0].previousStatus, INCIDENT_STATUSES.INVESTIGATING);
      assert.equal(finalIncident.statusHistory[0].newStatus, INCIDENT_STATUSES.MITIGATED);
      assert.equal(finalIncident.statusHistory[1].previousStatus, INCIDENT_STATUSES.MITIGATED);
      assert.equal(finalIncident.statusHistory[1].newStatus, INCIDENT_STATUSES.RESOLVED);

      // C. Mixed concurrent race (MITIGATED + RESOLVED simultaneously on fresh INVESTIGATING incident):
      // RESOLVED can never bypass MITIGATED regardless of arrival order
      const freshIncident = await createSeedIncident();
      const freshId = freshIncident._id.toString();
      await Promise.all([
        requestJson(`/api/incidents/${freshId}/status`, {
          method: 'PATCH',
          headers: authHeaders(engineerOneToken),
          body: { status: INCIDENT_STATUSES.MITIGATED },
        }),
        requestJson(`/api/incidents/${freshId}/status`, {
          method: 'PATCH',
          headers: authHeaders(engineerTwoToken),
          body: { status: INCIDENT_STATUSES.RESOLVED },
        }),
      ]);

      const mixedFinal = await Incident.findById(freshId).lean();
      assert.ok(mixedFinal.statusHistory.length >= 1 && mixedFinal.statusHistory.length <= 2);
      assert.equal(mixedFinal.statusHistory[0].previousStatus, INCIDENT_STATUSES.INVESTIGATING);
      assert.equal(mixedFinal.statusHistory[0].newStatus, INCIDENT_STATUSES.MITIGATED);
      if (mixedFinal.statusHistory.length === 2) {
        assert.equal(mixedFinal.statusHistory[1].previousStatus, INCIDENT_STATUSES.MITIGATED);
        assert.equal(mixedFinal.statusHistory[1].newStatus, INCIDENT_STATUSES.RESOLVED);
      }
    });
  }
);
