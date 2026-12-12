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

const TEST_JWT_SECRET = 'test-stage4-super-secure-jwt-signing-secret-2026';
const STRONG_PASSWORD = 'SecurePassword!2026';
const testUri = process.env.TEST_MONGODB_URI;

describe(
  'Stage 4 Integration Tests — Incident Management REST APIs',
  { skip: !testUri ? 'Set TEST_MONGODB_URI to execute Stage 4 integration tests' : false },
  () => {
    let server;
    let baseUrl;
    let adminUser;
    let engineerUser;
    let assigneeUser;
    let adminToken;
    let engineerToken;
    let authServiceDoc;
    let gatewayServiceDoc;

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

    before(async () => {
      process.env.JWT_SECRET = TEST_JWT_SECRET;
      process.env.JWT_EXPIRES_IN = '1h';
      await connectDatabase(testUri, { dbName: 'cit_test_incidents' });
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

      [adminUser, engineerUser, assigneeUser] = await User.create([
        {
          name: 'Admin Commander',
          email: 'admin.inc@example.com',
          password: STRONG_PASSWORD,
          role: USER_ROLES.ADMIN,
        },
        {
          name: 'OnCall Engineer',
          email: 'eng.inc@example.com',
          password: STRONG_PASSWORD,
          role: USER_ROLES.ENGINEER,
        },
        {
          name: 'Responder Engineer',
          email: 'responder.inc@example.com',
          password: STRONG_PASSWORD,
          role: USER_ROLES.ENGINEER,
        },
      ]);

      adminToken = signAuthToken(adminUser);
      engineerToken = signAuthToken(engineerUser);

      [authServiceDoc, gatewayServiceDoc] = await Service.create([
        {
          name: 'auth-service',
          description: 'JWT issuance and authentication service.',
          environment: SERVICE_ENVIRONMENTS.PRODUCTION,
          owner: 'Identity Team',
        },
        {
          name: 'api-gateway',
          description: 'Public API edge gateway and routing proxy.',
          environment: SERVICE_ENVIRONMENTS.PRODUCTION,
          owner: 'Platform Team',
        },
      ]);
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

    it('1. Successful incident creation sets defaults, generates incidentId, and associates reportedBy', async () => {
      const { status, body } = await requestJson('/api/incidents', {
        method: 'POST',
        headers: authHeaders(engineerToken),
        body: {
          title: 'Edge gateway 502 spike in us-east-1',
          description: 'Upstream connection resets observed across gateway ingress pods.',
          severity: 'SEV-1',
          affectedServices: [gatewayServiceDoc._id.toString(), authServiceDoc._id.toString()],
          assignedTo: assigneeUser._id.toString(),
        },
      });

      assert.equal(status, 201);
      assert.equal(body.success, true);
      const { incident } = body.data;
      assert.match(incident.incidentId, /^INC-\d{8}-[A-F0-9]{6}$/);
      assert.equal(incident.status, INCIDENT_STATUSES.INVESTIGATING);
      assert.equal(incident.severity, 'SEV-1');
      assert.equal(incident.reportedBy._id, engineerUser._id.toString());
      assert.equal(incident.assignedTo._id, assigneeUser._id.toString());
      assert.equal(incident.affectedServices.length, 2);
      assert.ok(incident.detectedAt);
      assert.ok(incident.createdAt);
      assert.equal(JSON.stringify(body).includes('$2'), false);
    });

    it('2. Incident creation without authentication returns 401', async () => {
      const { status } = await requestJson('/api/incidents', {
        method: 'POST',
        body: {
          title: 'Unauthenticated outage report',
          description: 'Attempted creation without bearer token.',
          severity: 'SEV-2',
          affectedServices: [authServiceDoc._id.toString()],
        },
      });

      assert.equal(status, 401);
    });

    it('3. Incident creation with invalid severity returns 400', async () => {
      const { status, body } = await requestJson('/api/incidents', {
        method: 'POST',
        headers: authHeaders(engineerToken),
        body: {
          title: 'Invalid severity outage',
          description: 'Testing invalid severity rejection at validation layer.',
          severity: 'SEV-9',
          affectedServices: [authServiceDoc._id.toString()],
        },
      });

      assert.equal(status, 400);
      assert.equal(body.success, false);
    });

    it('4. Incident creation with nonexistent service returns 404 (and invalid ObjectId returns 400)', async () => {
      const missingServiceId = new mongoose.Types.ObjectId().toString();
      const missingRes = await requestJson('/api/incidents', {
        method: 'POST',
        headers: authHeaders(engineerToken),
        body: {
          title: 'Nonexistent service outage',
          description: 'Referencing a service ID not stored in MongoDB.',
          severity: 'SEV-2',
          affectedServices: [missingServiceId],
        },
      });
      assert.equal(missingRes.status, 404);

      const invalidIdRes = await requestJson('/api/incidents', {
        method: 'POST',
        headers: authHeaders(engineerToken),
        body: {
          title: 'Malformed service ID outage',
          description: 'Testing invalid ObjectId format rejection.',
          severity: 'SEV-2',
          affectedServices: ['not-a-valid-objectid'],
        },
      });
      assert.equal(invalidIdRes.status, 400);
    });

    it('5–9. Supports listing, pagination, severity/status/service/assignedTo filtering, search, and sorting', async () => {
      const t1 = new Date('2026-12-12T01:00:00.000Z');
      const t2 = new Date('2026-12-12T02:00:00.000Z');
      const t3 = new Date('2026-12-12T03:00:00.000Z');

      const [inc1, inc2, inc3] = await Incident.create([
        {
          title: 'Redis cache latency (cluster-a)',
          description: 'Elevated cache read latencies across primary Redis shard.',
          severity: 'SEV-3',
          status: INCIDENT_STATUSES.INVESTIGATING,
          affectedServices: [authServiceDoc._id],
          reportedBy: engineerUser._id,
          assignedTo: assigneeUser._id,
          detectedAt: t1,
          createdAt: t1,
          updatedAt: t1,
        },
        {
          title: 'Gateway TLS handshake timeout',
          description: 'Ingress TLS workers exhausted during peak traffic.',
          severity: 'SEV-1',
          status: INCIDENT_STATUSES.MITIGATED,
          affectedServices: [gatewayServiceDoc._id],
          reportedBy: engineerUser._id,
          assignedTo: adminUser._id,
          detectedAt: t2,
          mitigatedAt: t3,
          createdAt: t2,
          updatedAt: t2,
        },
        {
          title: 'Auth token verification errors',
          description: 'Intermittent key rotation sync errors on auth replicas.',
          severity: 'SEV-1',
          status: INCIDENT_STATUSES.INVESTIGATING,
          affectedServices: [authServiceDoc._id, gatewayServiceDoc._id],
          reportedBy: adminUser._id,
          assignedTo: assigneeUser._id,
          detectedAt: t3,
          createdAt: t3,
          updatedAt: t3,
        },
      ]);

      // 5. Incident listing (default sort createdAt desc)
      const listRes = await requestJson('/api/incidents', {
        headers: authHeaders(engineerToken),
      });
      assert.equal(listRes.status, 200);
      assert.equal(listRes.body.pagination.total, 3);
      assert.equal(listRes.body.data.incidents[0]._id, inc3._id.toString());
      assert.equal(listRes.body.data.incidents[2]._id, inc1._id.toString());

      // 6. Pagination
      const page1 = await requestJson('/api/incidents?page=1&limit=2', {
        headers: authHeaders(engineerToken),
      });
      assert.equal(page1.status, 200);
      assert.equal(page1.body.count, 2);
      assert.equal(page1.body.pagination.totalPages, 2);
      assert.equal(page1.body.pagination.hasNextPage, true);
      assert.equal(page1.body.pagination.hasPrevPage, false);

      const page2 = await requestJson('/api/incidents?page=2&limit=2', {
        headers: authHeaders(engineerToken),
      });
      assert.equal(page2.status, 200);
      assert.equal(page2.body.count, 1);
      assert.equal(page2.body.pagination.hasNextPage, false);
      assert.equal(page2.body.pagination.hasPrevPage, true);

      const badPagination = await requestJson('/api/incidents?page=0&limit=500', {
        headers: authHeaders(engineerToken),
      });
      assert.equal(badPagination.status, 400);

      // 7. Severity filtering
      const sevRes = await requestJson('/api/incidents?severity=SEV-1', {
        headers: authHeaders(engineerToken),
      });
      assert.equal(sevRes.status, 200);
      assert.equal(sevRes.body.pagination.total, 2);

      // 8. Status filtering
      const statusRes = await requestJson('/api/incidents?status=MITIGATED', {
        headers: authHeaders(engineerToken),
      });
      assert.equal(statusRes.status, 200);
      assert.equal(statusRes.body.pagination.total, 1);
      assert.equal(statusRes.body.data.incidents[0]._id, inc2._id.toString());

      // Filter by affected service & assignedTo
      const svcFilterRes = await requestJson(
        `/api/incidents?service=${gatewayServiceDoc._id.toString()}&assignedTo=${assigneeUser._id.toString()}`,
        { headers: authHeaders(engineerToken) }
      );
      assert.equal(svcFilterRes.status, 200);
      assert.equal(svcFilterRes.body.pagination.total, 1);
      assert.equal(svcFilterRes.body.data.incidents[0]._id, inc3._id.toString());

      // 9. Incident search by title (with regex special chars) and by incidentId
      const titleSearch = await requestJson('/api/incidents?search=(cluster-a)', {
        headers: authHeaders(engineerToken),
      });
      assert.equal(titleSearch.status, 200);
      assert.equal(titleSearch.body.pagination.total, 1);
      assert.equal(titleSearch.body.data.incidents[0]._id, inc1._id.toString());

      const idSearch = await requestJson(`/api/incidents?search=${inc2.incidentId}`, {
        headers: authHeaders(engineerToken),
      });
      assert.equal(idSearch.status, 200);
      assert.equal(idSearch.body.pagination.total, 1);
      assert.equal(idSearch.body.data.incidents[0]._id, inc2._id.toString());
    });

    it('10 & 11. Retrieves incident by ID with populated refs and returns 404/400 for missing/invalid IDs', async () => {
      const created = await Incident.create({
        title: 'Database replica lag alert',
        description: 'Read replica lag exceeded 30 seconds on analytics node.',
        severity: 'SEV-2',
        affectedServices: [authServiceDoc._id],
        reportedBy: engineerUser._id,
        assignedTo: assigneeUser._id,
      });

      const foundRes = await requestJson(`/api/incidents/${created._id.toString()}`, {
        headers: authHeaders(engineerToken),
      });
      assert.equal(foundRes.status, 200);
      assert.equal(foundRes.body.data.incident.incidentId, created.incidentId);
      assert.equal(foundRes.body.data.incident.affectedServices[0].name, 'auth-service');
      assert.equal(foundRes.body.data.incident.reportedBy.email, 'eng.inc@example.com');
      assert.equal(foundRes.body.data.incident.assignedTo.email, 'responder.inc@example.com');

      const missingId = new mongoose.Types.ObjectId().toString();
      const missingRes = await requestJson(`/api/incidents/${missingId}`, {
        headers: authHeaders(engineerToken),
      });
      assert.equal(missingRes.status, 404);

      const invalidRes = await requestJson('/api/incidents/bad-object-id', {
        headers: authHeaders(engineerToken),
      });
      assert.equal(invalidRes.status, 400);
    });

    it('12–14. Updates permitted fields while rejecting protected fields and direct status changes', async () => {
      const created = await Incident.create({
        title: 'Original gateway slowdown',
        description: 'Initial description explaining elevated gateway latency.',
        severity: 'SEV-3',
        affectedServices: [gatewayServiceDoc._id],
        reportedBy: engineerUser._id,
        assignedTo: assigneeUser._id,
      });

      // 12. Successful partial update preserves omitted fields
      const updateRes = await requestJson(`/api/incidents/${created._id.toString()}`, {
        method: 'PATCH',
        headers: authHeaders(engineerToken),
        body: {
          severity: 'SEV-1',
          affectedServices: [authServiceDoc._id.toString(), gatewayServiceDoc._id.toString()],
          assignedTo: null,
        },
      });
      assert.equal(updateRes.status, 200);
      assert.equal(updateRes.body.data.incident.title, 'Original gateway slowdown');
      assert.equal(updateRes.body.data.incident.severity, 'SEV-1');
      assert.equal(updateRes.body.data.incident.affectedServices.length, 2);
      assert.equal(updateRes.body.data.incident.assignedTo, null);
      assert.equal(updateRes.body.data.incident.incidentId, created.incidentId);

      // 13. Reject protected field modifications on PATCH and POST
      for (const protectedPayload of [
        { incidentId: 'INC-OVERRIDE-1' },
        { reportedBy: adminUser._id.toString() },
        { detectedAt: new Date().toISOString() },
        { mitigatedAt: new Date().toISOString() },
        { resolvedAt: new Date().toISOString() },
        { createdAt: new Date().toISOString() },
      ]) {
        const res = await requestJson(`/api/incidents/${created._id.toString()}`, {
          method: 'PATCH',
          headers: authHeaders(engineerToken),
          body: protectedPayload,
        });
        assert.equal(res.status, 400);
      }

      const postProtected = await requestJson('/api/incidents', {
        method: 'POST',
        headers: authHeaders(engineerToken),
        body: {
          title: 'Protected field attempt',
          description: 'Client attempting to pass protected incidentId directly.',
          severity: 'SEV-2',
          affectedServices: [authServiceDoc._id.toString()],
          incidentId: 'INC-FORGED-999',
        },
      });
      assert.equal(postProtected.status, 400);

      // 14. Reject direct status modification on PATCH and POST
      const patchStatusRes = await requestJson(`/api/incidents/${created._id.toString()}`, {
        method: 'PATCH',
        headers: authHeaders(adminToken),
        body: { status: INCIDENT_STATUSES.RESOLVED },
      });
      assert.equal(patchStatusRes.status, 400);

      const postStatusRes = await requestJson('/api/incidents', {
        method: 'POST',
        headers: authHeaders(adminToken),
        body: {
          title: 'Status bypass attempt',
          description: 'Client attempting to start incident directly in RESOLVED status.',
          severity: 'SEV-2',
          affectedServices: [authServiceDoc._id.toString()],
          status: INCIDENT_STATUSES.RESOLVED,
        },
      });
      assert.equal(postStatusRes.status, 400);

      const dbIncident = await Incident.findById(created._id);
      assert.equal(dbIncident.status, INCIDENT_STATUSES.INVESTIGATING);
    });

    it('15–17. Enforces ADMIN-only deletion, deletes eligible incidents, and blocks deletion when a post-mortem exists', async () => {
      const eligible = await Incident.create({
        title: 'Disposable test outage',
        description: 'Eligible incident with no linked post-mortem report.',
        severity: 'SEV-4',
        affectedServices: [gatewayServiceDoc._id],
        reportedBy: engineerUser._id,
      });

      const withPostMortem = await Incident.create({
        title: 'Major billing outage',
        description: 'Resolved incident containing an immutable post-mortem report.',
        severity: 'SEV-1',
        status: INCIDENT_STATUSES.RESOLVED,
        affectedServices: [authServiceDoc._id],
        reportedBy: engineerUser._id,
        detectedAt: new Date('2026-12-12T01:00:00.000Z'),
        mitigatedAt: new Date('2026-12-12T01:15:00.000Z'),
        resolvedAt: new Date('2026-12-12T01:30:00.000Z'),
      });

      await PostMortem.create({
        incident: withPostMortem._id,
        summary: 'Billing webhook queue backlog caused delayed invoice settlement.',
        rootCause: 'Worker pool exhausted connections due to missing retry backoff.',
        businessImpact: 'Delayed billing confirmations for 30 minutes.',
        resolutionSteps: 'Scaled webhook workers and applied exponential backoff.',
        lessonsLearned: 'Load-test webhook burst traffic with retry storms.',
        preventiveActions: 'Configure queue depth autoscaling and dead-letter alerts.',
        createdBy: adminUser._id,
      });

      // 15. ENGINEER attempting deletion returns 403 Forbidden
      const engDeleteRes = await requestJson(`/api/incidents/${eligible._id.toString()}`, {
        method: 'DELETE',
        headers: authHeaders(engineerToken),
      });
      assert.equal(engDeleteRes.status, 403);
      assert.ok(await Incident.exists({ _id: eligible._id }));

      // 16. ADMIN deleting eligible incident succeeds without deleting Services or Users
      const adminDeleteRes = await requestJson(`/api/incidents/${eligible._id.toString()}`, {
        method: 'DELETE',
        headers: authHeaders(adminToken),
      });
      assert.equal(adminDeleteRes.status, 200);
      assert.equal(await Incident.exists({ _id: eligible._id }), null);
      assert.ok(await Service.exists({ _id: gatewayServiceDoc._id }));
      assert.ok(await User.exists({ _id: engineerUser._id }));

      const missingDeleteRes = await requestJson(`/api/incidents/${eligible._id.toString()}`, {
        method: 'DELETE',
        headers: authHeaders(adminToken),
      });
      assert.equal(missingDeleteRes.status, 404);

      // 17. Prevent deletion of an incident that has an associated post-mortem
      const pmDeleteRes = await requestJson(`/api/incidents/${withPostMortem._id.toString()}`, {
        method: 'DELETE',
        headers: authHeaders(adminToken),
      });
      assert.equal(pmDeleteRes.status, 409);
      assert.ok(await Incident.exists({ _id: withPostMortem._id }));
      assert.ok(await PostMortem.exists({ incident: withPostMortem._id }));
    });
  }
);
