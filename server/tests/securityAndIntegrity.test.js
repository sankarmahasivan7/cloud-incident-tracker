import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, beforeEach, describe, it } from 'node:test';
import express from 'express';
import mongoose from 'mongoose';
import app from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { validateServerConfig } from '../config/env.js';
import { errorHandler } from '../middleware/errorMiddleware.js';
import { createRateLimiter } from '../middleware/rateLimitMiddleware.js';
import Incident from '../models/Incident.js';
import PostMortem from '../models/PostMortem.js';
import Service from '../models/Service.js';
import User from '../models/User.js';

const testUri = process.env.TEST_MONGODB_URI || process.env.MONGODB_URI;
const TEST_JWT_SECRET = 'test-stage10-super-secure-jwt-signing-secret-2026';

describe(
  'Stage 10 Backend Security Hardening & Data Integrity Tests',
  { skip: !testUri ? 'TEST_MONGODB_URI or MONGODB_URI not configured' : false },
  () => {
    let server;
    let baseUrl;
    const savedEnv = { ...process.env };

    const requestRaw = async (path, options = {}) => {
      const response = await fetch(`${baseUrl}${path}`, {
        method: options.method || 'GET',
        headers: options.headers || {},
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      });
      const text = await response.text();
      let body;
      try {
        body = JSON.parse(text);
      } catch {
        body = text;
      }
      return { status: response.status, headers: response.headers, body };
    };

    before(async () => {
      process.env.JWT_SECRET = TEST_JWT_SECRET;
      process.env.JWT_EXPIRES_IN = '1h';
      process.env.CLIENT_ORIGIN = 'https://ops.example.vercel.app,http://localhost:5173';
      await connectDatabase(testUri, { dbName: 'cit_test_security_stage10' });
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
      process.env.NODE_ENV = 'test';
      process.env.JWT_SECRET = TEST_JWT_SECRET;
      process.env.CLIENT_ORIGIN = 'https://ops.example.vercel.app/,http://localhost:5173';
      delete process.env.FORCE_RATE_LIMIT;
    });

    after(async () => {
      Object.assign(process.env, savedEnv);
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

    it('1. validateServerConfig enforces required env vars and blocks weak/wildcard production config', () => {
      const prevEnv = { ...process.env };
      try {
        process.env.NODE_ENV = 'production';
        process.env.MONGODB_URI = '';
        process.env.JWT_SECRET = 'short';
        process.env.CLIENT_ORIGIN = '*';

        assert.throws(() => validateServerConfig(), /MONGODB_URI.*JWT_SECRET.*CLIENT_ORIGIN/);

        process.env.MONGODB_URI = 'mongodb://localhost:27017/test';
        process.env.JWT_SECRET = 'a-very-strong-production-secret-minimum-32-chars';
        process.env.CLIENT_ORIGIN = 'https://cloud-incident-tracker.vercel.app';
        assert.doesNotThrow(() => validateServerConfig());
      } finally {
        process.env = prevEnv;
      }
    });

    it('2. Enforces multi-origin CORS allowlist and rejects untrusted origins with 403', async () => {
      const allowedRes = await requestRaw('/api/health', {
        headers: { Origin: 'https://ops.example.vercel.app' },
      });
      assert.equal(allowedRes.status, 200);
      assert.equal(
        allowedRes.headers.get('access-control-allow-origin'),
        'https://ops.example.vercel.app'
      );

      const blockedRes = await requestRaw('/api/health', {
        headers: { Origin: 'https://malicious.example.net' },
      });
      assert.equal(blockedRes.status, 403);
      assert.equal(blockedRes.body.success, false);
      assert.match(blockedRes.body.message, /CORS/i);
    });

    it('3. Emits Helmet security headers and hides database name on health in production', async () => {
      const prevNodeEnv = process.env.NODE_ENV;
      try {
        process.env.NODE_ENV = 'production';
        const res = await requestRaw('/api/health');
        assert.equal(res.status, 200);
        assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
        assert.equal(res.headers.get('x-powered-by'), null);
        assert.equal(res.body.status, 'ok');
        assert.equal(res.body.database.status, 'connected');
        assert.equal(res.body.database.name, undefined);
      } finally {
        process.env.NODE_ENV = prevNodeEnv;
      }
    });

    it('4. Blocks NoSQL operator injection and strict-schema extra fields while preserving "$" in strings', async () => {
      const reg = await requestRaw('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: {
          name: 'Sanitize Engineer',
          email: 'sanitize@example.com',
          password: 'Valid$Password123!',
        },
      });
      assert.equal(reg.status, 201);
      const token = reg.body.data.token;

      // NoSQL $ne object injection inside login body
      const nosqlLogin = await requestRaw('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: {
          email: { $ne: null },
          password: { $gt: '' },
        },
      });
      assert.equal(nosqlLogin.status, 400);
      assert.equal(nosqlLogin.body.success, false);

      // Unexpected field rejected by strictObject on registration
      const extraFieldReg = await requestRaw('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: {
          name: 'Extra Key',
          email: 'extra@example.com',
          password: 'Valid$Password123!',
          isAdmin: true,
        },
      });
      assert.equal(extraFieldReg.status, 400);

      // Query operator injection stripped/rejected
      const nosqlQuery = await requestRaw('/api/incidents?status[$ne]=RESOLVED', {
        headers: { Authorization: `Bearer ${token}` },
      });
      assert.equal(nosqlQuery.status, 400);

      // Legitimate dollar sign inside string field preserved
      const svc = await Service.create({
        name: 'billing-core',
        description: 'Handles $USD settlement flows.',
        environment: 'PRODUCTION',
        owner: 'Payments',
      });
      const validInc = await requestRaw('/api/incidents', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: {
          title: 'Payment webhook cost $500/min spike',
          description: 'Retry storm costing ~$500/min in downstream egress charges.',
          severity: 'SEV-2',
          affectedServices: [svc._id.toString()],
        },
      });
      assert.equal(validInc.status, 201);
      assert.equal(
        validInc.body.data.incident.title,
        'Payment webhook cost $500/min spike'
      );
    });

    it('5. Enforces rate limiting headers and returns 429 Too Many Requests when threshold exceeded', async () => {
      const rateApp = express();
      rateApp.use(express.json());
      rateApp.post(
        '/limited-login',
        createRateLimiter({
          windowMs: 60_000,
          max: 2,
          keyPrefix: 'unit-rate-test',
          message: 'Too many authentication attempts.',
          skip: () => false,
        }),
        (_req, res) => res.status(200).json({ success: true })
      );
      rateApp.use(errorHandler);

      const rateServer = http.createServer(rateApp);
      await new Promise((resolve) => rateServer.listen(0, '127.0.0.1', resolve));
      const rateUrl = `http://127.0.0.1:${rateServer.address().port}/limited-login`;

      try {
        const r1 = await fetch(rateUrl, { method: 'POST' });
        assert.equal(r1.status, 200);
        assert.equal(r1.headers.get('ratelimit-limit'), '2');
        assert.equal(r1.headers.get('ratelimit-remaining'), '1');

        const r2 = await fetch(rateUrl, { method: 'POST' });
        assert.equal(r2.status, 200);
        assert.equal(r2.headers.get('ratelimit-remaining'), '0');

        const r3 = await fetch(rateUrl, { method: 'POST' });
        assert.equal(r3.status, 429);
        assert.ok(r3.headers.get('retry-after'));
        const body = await r3.json();
        assert.equal(body.success, false);
        assert.match(body.message, /Too many authentication attempts/i);
      } finally {
        await new Promise((resolve) => rateServer.close(resolve));
      }
    });

    it('6. Enforces Mongoose schema chronological bounds and 1-to-1 post-mortem uniqueness at DB layer', async () => {
      const user = await User.create({
        name: 'DB Integrity Tester',
        email: 'db.tester@example.com',
        password: 'Valid$Password123!',
      });
      const svc = await Service.create({
        name: 'catalog-api',
        description: 'Product catalog API.',
        environment: 'PRODUCTION',
        owner: 'Catalog Team',
      });

      const detectedAt = new Date('2026-12-12T10:00:00.000Z');
      await assert.rejects(
        () =>
          Incident.create({
            title: 'Invalid timeline incident',
            description: 'Attempt to set resolvedAt earlier than detectedAt.',
            severity: 'SEV-2',
            status: 'RESOLVED',
            affectedServices: [svc._id],
            reportedBy: user._id,
            detectedAt,
            resolvedAt: new Date('2026-12-12T09:00:00.000Z'),
          }),
        /ValidationError|before detectedAt/i
      );

      const validIncident = await Incident.create({
        title: 'Valid resolved incident',
        description: 'Resolved after detection cleanly.',
        severity: 'SEV-2',
        status: 'RESOLVED',
        affectedServices: [svc._id],
        reportedBy: user._id,
        detectedAt,
        mitigatedAt: new Date('2026-12-12T10:15:00.000Z'),
        resolvedAt: new Date('2026-12-12T10:30:00.000Z'),
      });

      await PostMortem.create({
        incident: validIncident._id,
        summary: 'First valid post-mortem report.',
        rootCause: 'Connection leak under spike.',
        businessImpact: 'Minor degraded latency.',
        resolutionSteps: 'Restarted pool workers.',
        lessonsLearned: 'Track active connections.',
        preventiveActions: 'Add pool exhaustion alert.',
        createdBy: user._id,
      });

      await assert.rejects(
        () =>
          PostMortem.create({
            incident: validIncident._id,
            summary: 'Duplicate post-mortem should fail unique constraint.',
            rootCause: 'Duplicate insert attempt.',
            businessImpact: 'None.',
            resolutionSteps: 'None.',
            lessonsLearned: 'Unique index works.',
            preventiveActions: 'Maintain unique index.',
            createdBy: user._id,
          }),
        (err) => err?.code === 11000
      );
    });

    it('7. Rejects malformed JSON (400) and oversized payloads >100kb (413)', async () => {
      const badJsonRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{"email":"broken"',
      });
      assert.equal(badJsonRes.status, 400);

      const largeRes = await requestRaw('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: {
          email: 'sec@example.com',
          password: 'a'.repeat(120 * 1024),
        },
      });
      assert.equal(largeRes.status, 413);
      assert.equal(largeRes.body.success, false);
    });
  }
);
