import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, beforeEach, describe, it } from 'node:test';
import mongoose from 'mongoose';
import app from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import Incident, { INCIDENT_STATUSES } from '../models/Incident.js';
import PostMortem from '../models/PostMortem.js';
import Service, { SERVICE_ENVIRONMENTS } from '../models/Service.js';
import User, { USER_ROLES } from '../models/User.js';
import { signAuthToken } from '../utils/jwt.js';

const TEST_JWT_SECRET = 'test-stage8-super-secure-jwt-signing-secret-2026';
const STRONG_PASSWORD = 'SecurePassword!2026';
const testUri = process.env.TEST_MONGODB_URI;

const VALID_POSTMORTEM_PAYLOAD = {
  summary: 'Connection pool exhaustion caused elevated 503 responses across edge nodes.',
  rootCause: 'Unbounded database connection retries saturated primary PostgreSQL pool.',
  businessImpact: '14% of checkout API calls failed between 01:00 and 01:45 UTC.',
  resolutionSteps: 'Applied connection pool cap, restarted API pods, and drained queue.',
  lessonsLearned: 'Need automated pool saturation alerts and circuit-breaker thresholds.',
  preventiveActions: 'Add maxPoolSize limits, backoff jitter, and synthetic canary alarms.',
};

describe(
  'Stage 8 Integration Tests — Post-Mortem Management & Integrity',
  { skip: !testUri ? 'Set TEST_MONGODB_URI to execute Stage 8 integration tests' : false },
  () => {
    let server;
    let baseUrl;
    let adminUser;
    let engineerOne;
    let engineerTwo;
    let adminToken;
    let engineerOneToken;
    let engineerTwoToken;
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

    const createIncidentInStatus = (status, overrides = {}) => {
      const detectedAt = new Date('2026-12-10T01:00:00.000Z');
      const mitigatedAt =
        status === INCIDENT_STATUSES.MITIGATED || status === INCIDENT_STATUSES.RESOLVED
          ? new Date('2026-12-10T01:15:00.000Z')
          : null;
      const resolvedAt =
        status === INCIDENT_STATUSES.RESOLVED
          ? new Date('2026-12-10T01:45:00.000Z')
          : null;

      return Incident.create({
        title: `Incident in ${status}`,
        description: `Testing post-mortem constraints on ${status} incident.`,
        severity: 'SEV-1',
        status,
        affectedServices: [serviceDoc._id],
        reportedBy: engineerOne._id,
        detectedAt,
        mitigatedAt,
        resolvedAt,
        ...overrides,
      });
    };

    before(async () => {
      process.env.JWT_SECRET = TEST_JWT_SECRET;
      process.env.JWT_EXPIRES_IN = '1h';
      await connectDatabase(testUri, { dbName: 'cit_test_postmortems' });
      await Promise.all([
        User.syncIndexes(),
        Service.syncIndexes(),
        Incident.syncIndexes(),
        PostMortem.syncIndexes(),
      ]);

      server = http.createServer(app);
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      baseUrl = `http://127.0.0.1:${server.address().port}`;
    });

    beforeEach(async () => {
      await Promise.all([
        PostMortem.deleteMany({}),
        Incident.deleteMany({}),
        Service.deleteMany({}),
        User.deleteMany({}),
      ]);

      [adminUser, engineerOne, engineerTwo] = await User.create([
        {
          name: 'Admin Reviewer',
          email: 'admin.pm@example.com',
          password: STRONG_PASSWORD,
          role: USER_ROLES.ADMIN,
        },
        {
          name: 'Author Engineer',
          email: 'eng1.pm@example.com',
          password: STRONG_PASSWORD,
          role: USER_ROLES.ENGINEER,
        },
        {
          name: 'Peer Engineer',
          email: 'eng2.pm@example.com',
          password: STRONG_PASSWORD,
          role: USER_ROLES.ENGINEER,
        },
      ]);

      adminToken = signAuthToken(adminUser);
      engineerOneToken = signAuthToken(engineerOne);
      engineerTwoToken = signAuthToken(engineerTwo);

      serviceDoc = await Service.create({
        name: 'checkout-gateway',
        description: 'Checkout edge routing microservice.',
        environment: SERVICE_ENVIRONMENTS.PRODUCTION,
        owner: 'Platform',
      });
    });

    after(async () => {
      await Promise.all([
        PostMortem.deleteMany({}),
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

    it('1, 4, 12 & 15. Creates a post-mortem for a RESOLVED incident, blocks duplicates (sequential & concurrent), and sets postMortemCompleted', async () => {
      const resolved = await createIncidentInStatus(INCIDENT_STATUSES.RESOLVED);
      const id = resolved._id.toString();

      // Before post-mortem, incident detail shows postMortemCompleted: false
      const beforeDetail = await requestJson(`/api/incidents/${id}`, {
        headers: authHeaders(engineerOneToken),
      });
      assert.equal(beforeDetail.status, 200);
      assert.equal(beforeDetail.body.data.incident.postMortemCompleted, false);

      // 1 & 12. Create post-mortem & verify creator info without password hash
      const createRes = await requestJson(`/api/incidents/${id}/postmortem`, {
        method: 'POST',
        headers: authHeaders(engineerOneToken),
        body: VALID_POSTMORTEM_PAYLOAD,
      });

      assert.equal(createRes.status, 201);
      const { postMortem } = createRes.body.data;
      assert.equal(postMortem.incident._id, id);
      assert.equal(postMortem.incident.incidentId, resolved.incidentId);
      assert.equal(postMortem.createdBy._id, engineerOne._id.toString());
      assert.equal(postMortem.createdBy.email, 'eng1.pm@example.com');
      assert.equal(postMortem.createdBy.password, undefined);
      assert.equal(JSON.stringify(createRes.body).includes('$2'), false);

      // 4. Duplicate post-mortem rejected
      const dupRes = await requestJson(`/api/incidents/${id}/postmortem`, {
        method: 'POST',
        headers: authHeaders(adminToken),
        body: VALID_POSTMORTEM_PAYLOAD,
      });
      assert.equal(dupRes.status, 409);

      // Concurrent duplicate race on a second resolved incident allows only 1 winner
      const resolvedTwo = await createIncidentInStatus(INCIDENT_STATUSES.RESOLVED);
      const race = await Promise.all([
        requestJson(`/api/incidents/${resolvedTwo._id.toString()}/postmortem`, {
          method: 'POST',
          headers: authHeaders(engineerOneToken),
          body: VALID_POSTMORTEM_PAYLOAD,
        }),
        requestJson(`/api/incidents/${resolvedTwo._id.toString()}/postmortem`, {
          method: 'POST',
          headers: authHeaders(engineerTwoToken),
          body: VALID_POSTMORTEM_PAYLOAD,
        }),
      ]);
      assert.equal(race.filter((r) => r.status === 201).length, 1);
      assert.equal(race.filter((r) => r.status === 409).length, 1);

      // 15. Incident GET detail and GET list reflect postMortemCompleted cleanly
      const afterDetail = await requestJson(`/api/incidents/${id}`, {
        headers: authHeaders(engineerOneToken),
      });
      assert.equal(afterDetail.status, 200);
      assert.equal(afterDetail.body.data.incident.postMortemCompleted, true);
      assert.equal(afterDetail.body.data.incident.postMortemId, postMortem._id);

      const listRes = await requestJson('/api/incidents', {
        headers: authHeaders(engineerOneToken),
      });
      assert.equal(listRes.status, 200);
      assert.equal(listRes.body.data.incidents.every((i) => i.postMortemCompleted === true), true);
    });

    it('2, 3, 5 & 11. Rejects INVESTIGATING, MITIGATED, nonexistent incident, invalid ObjectIds, and missing fields', async () => {
      const investigating = await createIncidentInStatus(INCIDENT_STATUSES.INVESTIGATING);
      const mitigated = await createIncidentInStatus(INCIDENT_STATUSES.MITIGATED);
      const resolved = await createIncidentInStatus(INCIDENT_STATUSES.RESOLVED);

      // 2. INVESTIGATING rejected (409)
      const invRes = await requestJson(
        `/api/incidents/${investigating._id.toString()}/postmortem`,
        {
          method: 'POST',
          headers: authHeaders(engineerOneToken),
          body: VALID_POSTMORTEM_PAYLOAD,
        }
      );
      assert.equal(invRes.status, 409);

      // 3. MITIGATED rejected (409)
      const mitRes = await requestJson(
        `/api/incidents/${mitigated._id.toString()}/postmortem`,
        {
          method: 'POST',
          headers: authHeaders(engineerOneToken),
          body: VALID_POSTMORTEM_PAYLOAD,
        }
      );
      assert.equal(mitRes.status, 409);

      // 5. Nonexistent incident (404) and malformed ID (400)
      const missingId = new mongoose.Types.ObjectId().toString();
      assert.equal(
        (
          await requestJson(`/api/incidents/${missingId}/postmortem`, {
            method: 'POST',
            headers: authHeaders(engineerOneToken),
            body: VALID_POSTMORTEM_PAYLOAD,
          })
        ).status,
        404
      );
      assert.equal(
        (
          await requestJson('/api/incidents/bad-objectid/postmortem', {
            method: 'POST',
            headers: authHeaders(engineerOneToken),
            body: VALID_POSTMORTEM_PAYLOAD,
          })
        ).status,
        400
      );

      // 11. Missing / short required fields rejected (400)
      const missingFieldsRes = await requestJson(
        `/api/incidents/${resolved._id.toString()}/postmortem`,
        {
          method: 'POST',
          headers: authHeaders(engineerOneToken),
          body: { summary: 'Only summary provided and still valid length' },
        }
      );
      assert.equal(missingFieldsRes.status, 400);
    });

    it('6–8 & 13. Retrieves post-mortems by list (with pagination & date filter), by ID, and by incident ID', async () => {
      const inc1 = await createIncidentInStatus(INCIDENT_STATUSES.RESOLVED);
      const inc2 = await createIncidentInStatus(INCIDENT_STATUSES.RESOLVED);
      const inc3WithoutPm = await createIncidentInStatus(INCIDENT_STATUSES.RESOLVED);

      const pm1 = await PostMortem.create({
        incident: inc1._id,
        ...VALID_POSTMORTEM_PAYLOAD,
        createdBy: engineerOne._id,
        createdAt: new Date('2026-12-10T10:00:00.000Z'),
        updatedAt: new Date('2026-12-10T10:00:00.000Z'),
      });
      const pm2 = await PostMortem.create({
        incident: inc2._id,
        ...VALID_POSTMORTEM_PAYLOAD,
        summary: 'Second resolved incident post-mortem summary for pagination.',
        createdBy: adminUser._id,
        createdAt: new Date('2026-12-11T10:00:00.000Z'),
        updatedAt: new Date('2026-12-11T10:00:00.000Z'),
      });

      // 6 & 13. List with pagination
      const page1 = await requestJson('/api/postmortems?page=1&limit=1', {
        headers: authHeaders(engineerTwoToken),
      });
      assert.equal(page1.status, 200);
      assert.equal(page1.body.count, 1);
      assert.equal(page1.body.pagination.total, 2);
      assert.equal(page1.body.pagination.totalPages, 2);
      assert.equal(page1.body.data.postMortems[0]._id, pm2._id.toString());

      // Date filtering
      const filteredList = await requestJson(
        '/api/postmortems?startDate=2026-12-10&endDate=2026-12-10',
        { headers: authHeaders(engineerTwoToken) }
      );
      assert.equal(filteredList.status, 200);
      assert.equal(filteredList.body.pagination.total, 1);
      assert.equal(filteredList.body.data.postMortems[0]._id, pm1._id.toString());

      // Invalid date rejected (400)
      assert.equal(
        (
          await requestJson('/api/postmortems?startDate=2026-02-30', {
            headers: authHeaders(engineerTwoToken),
          })
        ).status,
        400
      );

      // 7. Retrieve by post-mortem ID
      const byIdRes = await requestJson(`/api/postmortems/${pm1._id.toString()}`, {
        headers: authHeaders(engineerTwoToken),
      });
      assert.equal(byIdRes.status, 200);
      assert.equal(byIdRes.body.data.postMortem.incident.incidentId, inc1.incidentId);
      assert.equal(byIdRes.body.data.postMortem.createdBy.email, 'eng1.pm@example.com');

      assert.equal(
        (
          await requestJson(`/api/postmortems/${new mongoose.Types.ObjectId().toString()}`, {
            headers: authHeaders(engineerTwoToken),
          })
        ).status,
        404
      );
      assert.equal(
        (
          await requestJson('/api/postmortems/bad-id', {
            headers: authHeaders(engineerTwoToken),
          })
        ).status,
        400
      );

      // 8. Retrieve by incident ID
      const byIncRes = await requestJson(`/api/incidents/${inc2._id.toString()}/postmortem`, {
        headers: authHeaders(engineerOneToken),
      });
      assert.equal(byIncRes.status, 200);
      assert.equal(byIncRes.body.data.postMortem._id, pm2._id.toString());

      // Resolved incident with no post-mortem yet returns 404
      assert.equal(
        (
          await requestJson(`/api/incidents/${inc3WithoutPm._id.toString()}/postmortem`, {
            headers: authHeaders(engineerOneToken),
          })
        ).status,
        404
      );
    });

    it('9, 10 & 14. Updates post-mortem per ownership/ADMIN rules, rejects protected fields, and blocks unauthenticated/unsupported deletion', async () => {
      const resolved = await createIncidentInStatus(INCIDENT_STATUSES.RESOLVED);
      const otherResolved = await createIncidentInStatus(INCIDENT_STATUSES.RESOLVED);

      const pm = await PostMortem.create({
        incident: resolved._id,
        ...VALID_POSTMORTEM_PAYLOAD,
        createdBy: engineerOne._id,
      });
      const pmId = pm._id.toString();

      // Unauthenticated requests blocked (401)
      assert.equal((await requestJson('/api/postmortems')).status, 401);
      assert.equal(
        (
          await requestJson(`/api/postmortems/${pmId}`, {
            method: 'PATCH',
            body: { summary: 'Unauthenticated edit attempt' },
          })
        ).status,
        401
      );

      // 14. Another ENGINEER cannot update engineerOne's report (403 Forbidden)
      const peerPatchRes = await requestJson(`/api/postmortems/${pmId}`, {
        method: 'PATCH',
        headers: authHeaders(engineerTwoToken),
        body: { lessonsLearned: 'Unauthorized peer edit attempt.' },
      });
      assert.equal(peerPatchRes.status, 403);

      // 9. Creator ENGINEER can update their own report, preserving omitted fields
      const ownerPatchRes = await requestJson(`/api/postmortems/${pmId}`, {
        method: 'PATCH',
        headers: authHeaders(engineerOneToken),
        body: { preventiveActions: 'Added automated chaos testing and strict pool caps.' },
      });
      assert.equal(ownerPatchRes.status, 200);
      assert.equal(ownerPatchRes.body.data.postMortem.summary, VALID_POSTMORTEM_PAYLOAD.summary);
      assert.equal(
        ownerPatchRes.body.data.postMortem.preventiveActions,
        'Added automated chaos testing and strict pool caps.'
      );
      assert.ok(
        new Date(ownerPatchRes.body.data.postMortem.updatedAt).getTime() >=
          new Date(pm.updatedAt).getTime()
      );

      // 14. ADMIN can update any report
      const adminPatchRes = await requestJson(`/api/postmortems/${pmId}`, {
        method: 'PATCH',
        headers: authHeaders(adminToken),
        body: { businessImpact: 'Updated executive SLA impact assessment.' },
      });
      assert.equal(adminPatchRes.status, 200);
      assert.equal(
        adminPatchRes.body.data.postMortem.businessImpact,
        'Updated executive SLA impact assessment.'
      );

      // 10. Reject protected fields (incident, createdBy, createdAt, updatedAt) on PATCH and POST
      for (const forbiddenBody of [
        { incident: otherResolved._id.toString() },
        { createdBy: adminUser._id.toString() },
        { createdAt: new Date().toISOString() },
        { updatedAt: new Date().toISOString() },
      ]) {
        const res = await requestJson(`/api/postmortems/${pmId}`, {
          method: 'PATCH',
          headers: authHeaders(adminToken),
          body: forbiddenBody,
        });
        assert.equal(res.status, 400);
      }

      const postProtectedRes = await requestJson(
        `/api/incidents/${otherResolved._id.toString()}/postmortem`,
        {
          method: 'POST',
          headers: authHeaders(adminToken),
          body: {
            ...VALID_POSTMORTEM_PAYLOAD,
            createdBy: engineerOne._id.toString(),
          },
        }
      );
      assert.equal(postProtectedRes.status, 400);

      // Deletion is not exposed on post-mortems (404), keeping incident and report intact
      const deleteAttempt = await requestJson(`/api/postmortems/${pmId}`, {
        method: 'DELETE',
        headers: authHeaders(adminToken),
      });
      assert.equal(deleteAttempt.status, 404);
      assert.ok(await PostMortem.exists({ _id: pm._id }));
      assert.ok(await Incident.exists({ _id: resolved._id }));
    });
  }
);
