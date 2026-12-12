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

const TEST_JWT_SECRET = 'test-stage6-super-secure-jwt-signing-secret-2026';
const STRONG_PASSWORD = 'SecurePassword!2026';
const testUri = process.env.TEST_MONGODB_URI;

describe(
  'Stage 6 Integration Tests — Microservice Registry, History & Impact',
  { skip: !testUri ? 'Set TEST_MONGODB_URI to execute Stage 6 integration tests' : false },
  () => {
    let server;
    let baseUrl;
    let adminUser;
    let engineerUser;
    let adminToken;
    let engineerToken;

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
      await connectDatabase(testUri, { dbName: 'cit_test_services' });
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

      [adminUser, engineerUser] = await User.create([
        {
          name: 'Platform Admin',
          email: 'admin.svc@example.com',
          password: STRONG_PASSWORD,
          role: USER_ROLES.ADMIN,
        },
        {
          name: 'Platform Engineer',
          email: 'eng.svc@example.com',
          password: STRONG_PASSWORD,
          role: USER_ROLES.ENGINEER,
        },
      ]);

      adminToken = signAuthToken(adminUser);
      engineerToken = signAuthToken(engineerUser);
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

    it('1 & 2. ADMIN creates a service while ENGINEER creation is rejected (403) and unauthenticated is 401', async () => {
      const unauthRes = await requestJson('/api/services', {
        method: 'POST',
        body: {
          name: 'unauth-service',
          description: 'Attempt without authentication.',
          environment: 'PRODUCTION',
          owner: 'Platform',
        },
      });
      assert.equal(unauthRes.status, 401);

      const engRes = await requestJson('/api/services', {
        method: 'POST',
        headers: authHeaders(engineerToken),
        body: {
          name: 'payments-api',
          description: 'Processes credit card charges and payouts.',
          environment: 'PRODUCTION',
          owner: 'Payments Team',
        },
      });
      assert.equal(engRes.status, 403);

      const adminRes = await requestJson('/api/services', {
        method: 'POST',
        headers: authHeaders(adminToken),
        body: {
          name: 'payments-api',
          description: 'Processes credit card charges and payouts.',
          owner: 'Payments Team',
        },
      });
      assert.equal(adminRes.status, 201);
      assert.equal(adminRes.body.data.service.name, 'payments-api');
      assert.equal(adminRes.body.data.service.environment, SERVICE_ENVIRONMENTS.PRODUCTION);

      const badEnvRes = await requestJson('/api/services', {
        method: 'POST',
        headers: authHeaders(adminToken),
        body: {
          name: 'qa-api',
          description: 'Invalid environment test.',
          environment: 'QA',
          owner: 'QA Team',
        },
      });
      assert.equal(badEnvRes.status, 400);
    });

    it('3 & 4. ADMIN updates a service while ENGINEER update/delete are rejected (403)', async () => {
      const created = await Service.create({
        name: 'notifications-worker',
        description: 'Dispatches email and webhook notifications.',
        environment: SERVICE_ENVIRONMENTS.STAGING,
        owner: 'Messaging Team',
      });
      const id = created._id.toString();

      const engPatch = await requestJson(`/api/services/${id}`, {
        method: 'PATCH',
        headers: authHeaders(engineerToken),
        body: { owner: 'Hijacked Team' },
      });
      assert.equal(engPatch.status, 403);

      const engDelete = await requestJson(`/api/services/${id}`, {
        method: 'DELETE',
        headers: authHeaders(engineerToken),
      });
      assert.equal(engDelete.status, 403);

      const adminPatch = await requestJson(`/api/services/${id}`, {
        method: 'PATCH',
        headers: authHeaders(adminToken),
        body: {
          environment: 'PRODUCTION',
          owner: 'Core Reliability',
        },
      });
      assert.equal(adminPatch.status, 200);
      assert.equal(adminPatch.body.data.service.name, 'notifications-worker');
      assert.equal(adminPatch.body.data.service.environment, SERVICE_ENVIRONMENTS.PRODUCTION);
      assert.equal(adminPatch.body.data.service.owner, 'Core Reliability');
    });

    it('5. Duplicate service name creation and rename are rejected with 409 Conflict', async () => {
      const svcOne = await Service.create({
        name: 'billing-core',
        description: 'Core subscription ledger.',
        environment: SERVICE_ENVIRONMENTS.PRODUCTION,
        owner: 'FinOps',
      });
      const svcTwo = await Service.create({
        name: 'analytics-ingest',
        description: 'Telemetry event ingestion service.',
        environment: SERVICE_ENVIRONMENTS.STAGING,
        owner: 'Data Team',
      });

      const dupCreate = await requestJson('/api/services', {
        method: 'POST',
        headers: authHeaders(adminToken),
        body: {
          name: 'Billing-Core',
          description: 'Case-insensitive duplicate test.',
          environment: 'PRODUCTION',
          owner: 'FinOps',
        },
      });
      assert.equal(dupCreate.status, 409);

      const dupRename = await requestJson(`/api/services/${svcTwo._id.toString()}`, {
        method: 'PATCH',
        headers: authHeaders(adminToken),
        body: { name: 'billing-core' },
      });
      assert.equal(dupRename.status, 409);
      assert.equal((await Service.findById(svcOne._id)).name, 'billing-core');
    });

    it('6–10. Supports listing, pagination, environment filtering, name search, details retrieval, and invalid/missing IDs', async () => {
      const s1 = await Service.create({
        name: 'api-gateway (edge)',
        description: 'Public API gateway.',
        environment: SERVICE_ENVIRONMENTS.PRODUCTION,
        owner: 'Platform',
      });
      await Service.create({
        name: 'search-indexer',
        description: 'Indexes incident documents.',
        environment: SERVICE_ENVIRONMENTS.STAGING,
        owner: 'Search',
      });
      await Service.create({
        name: 'dev-sandbox',
        description: 'Developer sandbox environment.',
        environment: SERVICE_ENVIRONMENTS.DEVELOPMENT,
        owner: 'DX',
      });

      // 6. Listing & pagination (accessible to ENGINEER)
      const listRes = await requestJson('/api/services?page=1&limit=2', {
        headers: authHeaders(engineerToken),
      });
      assert.equal(listRes.status, 200);
      assert.equal(listRes.body.count, 2);
      assert.equal(listRes.body.pagination.total, 3);
      assert.equal(listRes.body.pagination.totalPages, 2);
      assert.equal(listRes.body.data.services[0].impact.totalIncidents, 0);

      // 7. Environment filtering
      const envRes = await requestJson('/api/services?environment=STAGING', {
        headers: authHeaders(engineerToken),
      });
      assert.equal(envRes.status, 200);
      assert.equal(envRes.body.pagination.total, 1);
      assert.equal(envRes.body.data.services[0].name, 'search-indexer');

      // 8. Name search (with regex special chars)
      const searchRes = await requestJson('/api/services?search=(edge)', {
        headers: authHeaders(engineerToken),
      });
      assert.equal(searchRes.status, 200);
      assert.equal(searchRes.body.pagination.total, 1);
      assert.equal(searchRes.body.data.services[0]._id, s1._id.toString());

      // 9. Details retrieval
      const detailRes = await requestJson(`/api/services/${s1._id.toString()}`, {
        headers: authHeaders(engineerToken),
      });
      assert.equal(detailRes.status, 200);
      assert.equal(detailRes.body.data.service.name, 'api-gateway (edge)');
      assert.deepEqual(detailRes.body.data.service.impact, {
        totalIncidents: 0,
        activeIncidents: 0,
        resolvedIncidents: 0,
        criticalIncidents: 0,
        mostRecentIncident: null,
      });

      // 10. Invalid & missing IDs + invalid pagination
      assert.equal(
        (await requestJson('/api/services/not-valid-id', { headers: authHeaders(engineerToken) }))
          .status,
        400
      );
      assert.equal(
        (
          await requestJson(`/api/services/${new mongoose.Types.ObjectId().toString()}`, {
            headers: authHeaders(engineerToken),
          })
        ).status,
        404
      );
      assert.equal(
        (
          await requestJson('/api/services?page=0&limit=500', {
            headers: authHeaders(engineerToken),
          })
        ).status,
        400
      );
    });

    it('11–13. Verifies service incident history, incident filtering by service, and accurate impact statistics', async () => {
      const [gatewaySvc, authSvc, idleSvc] = await Service.create([
        {
          name: 'gateway-svc',
          description: 'Edge proxy.',
          environment: SERVICE_ENVIRONMENTS.PRODUCTION,
          owner: 'Edge',
        },
        {
          name: 'auth-svc',
          description: 'Token verification.',
          environment: SERVICE_ENVIRONMENTS.PRODUCTION,
          owner: 'Security',
        },
        {
          name: 'idle-svc',
          description: 'Service with zero incidents.',
          environment: SERVICE_ENVIRONMENTS.DEVELOPMENT,
          owner: 'Labs',
        },
      ]);

      const d1 = new Date('2026-12-10T01:00:00.000Z');
      const d2 = new Date('2026-12-11T01:00:00.000Z');
      const d3 = new Date('2026-12-12T01:00:00.000Z');

      // Create incidents: 2 multi-service (gateway + auth), 1 single-service (gateway)
      const [inc1, inc2, inc3] = await Incident.create([
        {
          title: 'Resolved SEV-1 outage',
          description: 'Early outage resolved completely.',
          severity: 'SEV-1',
          status: INCIDENT_STATUSES.RESOLVED,
          affectedServices: [gatewaySvc._id, authSvc._id],
          reportedBy: engineerUser._id,
          detectedAt: d1,
          mitigatedAt: new Date('2026-12-10T01:10:00.000Z'),
          resolvedAt: new Date('2026-12-10T01:30:00.000Z'),
        },
        {
          title: 'Mitigated SEV-2 latency',
          description: 'Mitigated latency affecting gateway only.',
          severity: 'SEV-2',
          status: INCIDENT_STATUSES.MITIGATED,
          affectedServices: [gatewaySvc._id],
          reportedBy: adminUser._id,
          detectedAt: d2,
          mitigatedAt: new Date('2026-12-11T01:20:00.000Z'),
        },
        {
          title: 'Active SEV-1 token failure',
          description: 'Latest critical outage impacting gateway and auth.',
          severity: 'SEV-1',
          status: INCIDENT_STATUSES.INVESTIGATING,
          affectedServices: [gatewaySvc._id, authSvc._id],
          reportedBy: engineerUser._id,
          detectedAt: d3,
        },
      ]);

      // 11. GET /api/services/:id/incidents (sorted by detectedAt desc, supports severity/status filters & pagination, no nested population)
      const svcHistoryRes = await requestJson(
        `/api/services/${gatewaySvc._id.toString()}/incidents?page=1&limit=2`,
        { headers: authHeaders(engineerToken) }
      );
      assert.equal(svcHistoryRes.status, 200);
      assert.equal(svcHistoryRes.body.pagination.total, 3);
      assert.equal(svcHistoryRes.body.data.incidents[0]._id, inc3._id.toString());
      assert.equal(svcHistoryRes.body.data.incidents[1]._id, inc2._id.toString());
      assert.equal(typeof svcHistoryRes.body.data.incidents[0].reportedBy, 'string');
      assert.equal(svcHistoryRes.body.data.incidents[0].statusHistory, undefined);

      const filteredHistoryRes = await requestJson(
        `/api/services/${gatewaySvc._id.toString()}/incidents?severity=SEV-1&status=RESOLVED`,
        { headers: authHeaders(engineerToken) }
      );
      assert.equal(filteredHistoryRes.status, 200);
      assert.equal(filteredHistoryRes.body.pagination.total, 1);
      assert.equal(filteredHistoryRes.body.data.incidents[0]._id, inc1._id.toString());

      // 12. GET /api/incidents?service=:id filters incidents accurately
      const incFilterRes = await requestJson(
        `/api/incidents?service=${authSvc._id.toString()}`,
        { headers: authHeaders(engineerToken) }
      );
      assert.equal(incFilterRes.status, 200);
      assert.equal(incFilterRes.body.pagination.total, 2);

      // 13. Service impact calculations (no MTTR field leaked)
      const gatewayDetail = await requestJson(`/api/services/${gatewaySvc._id.toString()}`, {
        headers: authHeaders(engineerToken),
      });
      assert.equal(gatewayDetail.status, 200);
      assert.equal(gatewayDetail.body.data.service.impact.totalIncidents, 3);
      assert.equal(gatewayDetail.body.data.service.impact.activeIncidents, 2);
      assert.equal(gatewayDetail.body.data.service.impact.resolvedIncidents, 1);
      assert.equal(gatewayDetail.body.data.service.impact.criticalIncidents, 2);
      assert.equal(
        gatewayDetail.body.data.service.impact.mostRecentIncident._id,
        inc3._id.toString()
      );
      assert.equal(gatewayDetail.body.data.service.impact.averageMttrMinutes, undefined);

      const authDetail = await requestJson(`/api/services/${authSvc._id.toString()}`, {
        headers: authHeaders(engineerToken),
      });
      assert.equal(authDetail.body.data.service.impact.totalIncidents, 2);
      assert.equal(authDetail.body.data.service.impact.activeIncidents, 1);
      assert.equal(authDetail.body.data.service.impact.resolvedIncidents, 1);
      assert.equal(authDetail.body.data.service.impact.criticalIncidents, 2);

      const idleDetail = await requestJson(`/api/services/${idleSvc._id.toString()}`, {
        headers: authHeaders(engineerToken),
      });
      assert.equal(idleDetail.body.data.service.impact.totalIncidents, 0);
      assert.equal(idleDetail.body.data.service.impact.mostRecentIncident, null);
    });

    it('14. Blocks deletion of referenced services (409) while allowing safe deletion of unreferenced services', async () => {
      const referencedSvc = await Service.create({
        name: 'critical-ledger',
        description: 'Referenced by incident records.',
        environment: SERVICE_ENVIRONMENTS.PRODUCTION,
        owner: 'Ledger Team',
      });
      const unreferencedSvc = await Service.create({
        name: 'unused-prototype',
        description: 'No incidents associated.',
        environment: SERVICE_ENVIRONMENTS.DEVELOPMENT,
        owner: 'Labs',
      });

      const linkedIncident = await Incident.create({
        title: 'Ledger historical outage',
        description: 'Resolved incident referencing critical-ledger.',
        severity: 'SEV-2',
        status: INCIDENT_STATUSES.RESOLVED,
        affectedServices: [referencedSvc._id],
        reportedBy: adminUser._id,
      });

      const conflictRes = await requestJson(`/api/services/${referencedSvc._id.toString()}`, {
        method: 'DELETE',
        headers: authHeaders(adminToken),
      });
      assert.equal(conflictRes.status, 409);
      assert.equal(conflictRes.body.details.referencingIncidentCount, 1);
      assert.ok(await Service.exists({ _id: referencedSvc._id }));
      assert.ok(await Incident.exists({ _id: linkedIncident._id }));

      const deleteOk = await requestJson(`/api/services/${unreferencedSvc._id.toString()}`, {
        method: 'DELETE',
        headers: authHeaders(adminToken),
      });
      assert.equal(deleteOk.status, 200);
      assert.equal(await Service.exists({ _id: unreferencedSvc._id }), null);
    });
  }
);
