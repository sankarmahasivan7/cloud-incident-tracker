import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, beforeEach, describe, it } from 'node:test';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import app from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import User, { USER_ROLES } from '../models/User.js';
import { bootstrapAdmin } from '../utils/seedAdmin.js';
import { signAuthToken, verifyAuthToken } from '../utils/jwt.js';

const TEST_JWT_SECRET = 'test-stage3-super-secure-jwt-signing-secret-2026';
const STRONG_PASSWORD = 'SecurePassword!2026';

describe('Stage 3 Unit Tests — JWT & Validation Helpers', () => {
  before(() => {
    process.env.JWT_SECRET = TEST_JWT_SECRET;
    process.env.JWT_EXPIRES_IN = '1h';
  });

  it('signs and verifies JWT containing userId and role', () => {
    const fakeId = new mongoose.Types.ObjectId();
    const token = signAuthToken({ _id: fakeId, role: USER_ROLES.ENGINEER });
    const decoded = verifyAuthToken(token);
    assert.equal(decoded.userId, fakeId.toString());
    assert.equal(decoded.role, USER_ROLES.ENGINEER);
    assert.equal(decoded.sub, fakeId.toString());
  });

  it('rejects JWT signed with wrong secret or alg:none', () => {
    const fakeId = new mongoose.Types.ObjectId();
    const wrongSig = jwt.sign(
      { userId: fakeId.toString(), role: USER_ROLES.ADMIN },
      'wrong-secret',
      { issuer: 'cloud-incident-tracker' }
    );
    assert.throws(() => verifyAuthToken(wrongSig));

    const unsignedToken = jwt.sign(
      { userId: fakeId.toString(), role: USER_ROLES.ADMIN },
      null,
      { algorithm: 'none', issuer: 'cloud-incident-tracker' }
    );
    assert.throws(() => verifyAuthToken(unsignedToken));
  });
});

const testUri = process.env.TEST_MONGODB_URI;

describe(
  'Stage 3 Integration Tests — Auth, RBAC, Admin Bootstrap & Error Handling',
  { skip: !testUri ? 'Set TEST_MONGODB_URI to execute DB integration tests' : false },
  () => {
    let server;
    let baseUrl;

    const requestJson = async (path, options = {}) => {
      const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
      const res = await fetch(`${baseUrl}${path}`, {
        method: options.method || 'GET',
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      });
      const body = await res.json();
      return { status: res.status, headers: res.headers, body };
    };

    before(async () => {
      process.env.JWT_SECRET = TEST_JWT_SECRET;
      process.env.JWT_EXPIRES_IN = '1h';
      await connectDatabase(testUri, { dbName: 'cit_test_auth' });
      await User.syncIndexes();

      server = http.createServer(app);
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      const address = server.address();
      baseUrl = `http://127.0.0.1:${address.port}`;
    });

    beforeEach(async () => {
      await User.deleteMany({});
    });

    after(async () => {
      await User.deleteMany({});
      await mongoose.connection.dropDatabase();
      if (server?.listening) {
        await new Promise((resolve, reject) =>
          server.close((err) => (err ? reject(err) : resolve()))
        );
      }
      await disconnectDatabase();
    });

    it('1. Successful user registration defaults to ENGINEER and omits password hash', async () => {
      const { status, body } = await requestJson('/api/auth/register', {
        method: 'POST',
        body: {
          name: 'Grace Hopper',
          email: 'Grace.Hopper@Example.com',
          password: STRONG_PASSWORD,
        },
      });

      assert.equal(status, 201);
      assert.equal(body.success, true);
      assert.equal(body.data.user.email, 'grace.hopper@example.com');
      assert.equal(body.data.user.role, USER_ROLES.ENGINEER);
      assert.equal(body.data.user.password, undefined);
      assert.equal(JSON.stringify(body).includes('$2'), false);
      assert.ok(body.data.token);
    });

    it('2. Duplicate email registration returns 409 Conflict', async () => {
      await requestJson('/api/auth/register', {
        method: 'POST',
        body: {
          name: 'First User',
          email: 'dup@example.com',
          password: STRONG_PASSWORD,
        },
      });

      const { status, body } = await requestJson('/api/auth/register', {
        method: 'POST',
        body: {
          name: 'Second User',
          email: 'DUP@example.com',
          password: STRONG_PASSWORD,
        },
      });

      assert.equal(status, 409);
      assert.equal(body.success, false);
    });

    it('3. Successful login returns JWT with userId & role and omits password hash', async () => {
      await requestJson('/api/auth/register', {
        method: 'POST',
        body: {
          name: 'Linus Engineer',
          email: 'linus@example.com',
          password: STRONG_PASSWORD,
        },
      });

      const { status, body } = await requestJson('/api/auth/login', {
        method: 'POST',
        body: {
          email: 'linus@example.com',
          password: STRONG_PASSWORD,
        },
      });

      assert.equal(status, 200);
      assert.equal(body.success, true);
      assert.equal(body.data.user.password, undefined);
      assert.ok(body.data.token);

      const decoded = verifyAuthToken(body.data.token);
      assert.equal(decoded.userId, body.data.user.id);
      assert.equal(decoded.role, USER_ROLES.ENGINEER);
    });

    it('4. Login with incorrect password returns 401 without revealing whether email exists', async () => {
      await requestJson('/api/auth/register', {
        method: 'POST',
        body: {
          name: 'Alice Engineer',
          email: 'alice@example.com',
          password: STRONG_PASSWORD,
        },
      });

      const wrongPasswordRes = await requestJson('/api/auth/login', {
        method: 'POST',
        body: {
          email: 'alice@example.com',
          password: 'WrongPassword!999',
        },
      });

      const unknownEmailRes = await requestJson('/api/auth/login', {
        method: 'POST',
        body: {
          email: 'nobody@example.com',
          password: 'WrongPassword!999',
        },
      });

      assert.equal(wrongPasswordRes.status, 401);
      assert.equal(unknownEmailRes.status, 401);
      assert.equal(wrongPasswordRes.body.message, unknownEmailRes.body.message);
    });

    it('5. Access profile with valid JWT returns profile fields without password', async () => {
      const reg = await requestJson('/api/auth/register', {
        method: 'POST',
        body: {
          name: 'Profile Tester',
          email: 'profile@example.com',
          password: STRONG_PASSWORD,
        },
      });

      const { status, headers, body } = await requestJson('/api/auth/me', {
        headers: { Authorization: `Bearer ${reg.body.data.token}` },
      });

      assert.equal(status, 200);
      assert.equal(headers.get('cache-control'), 'no-store');
      assert.equal(body.data.user.id, reg.body.data.user.id);
      assert.equal(body.data.user.name, 'Profile Tester');
      assert.equal(body.data.user.email, 'profile@example.com');
      assert.equal(body.data.user.role, USER_ROLES.ENGINEER);
      assert.ok(body.data.user.createdAt);
      assert.equal(body.data.user.password, undefined);
    });

    it('6. Access profile without JWT returns 401 Unauthorized', async () => {
      const { status, body } = await requestJson('/api/auth/me');
      assert.equal(status, 401);
      assert.equal(body.success, false);
    });

    it('7. Access profile with invalid JWT returns 401 Unauthorized', async () => {
      const { status, body } = await requestJson('/api/auth/me', {
        headers: { Authorization: 'Bearer not.a.valid.jwt' },
      });
      assert.equal(status, 401);
      assert.equal(body.success, false);

      const badHeader = await requestJson('/api/auth/me', {
        headers: { Authorization: 'Basic dXNlcjpwYXNz' },
      });
      assert.equal(badHeader.status, 401);
    });

    it('8. Access profile with expired JWT returns 401 Unauthorized', async () => {
      const user = await User.create({
        name: 'Expired User',
        email: 'expired@example.com',
        password: STRONG_PASSWORD,
        role: USER_ROLES.ENGINEER,
      });

      const expiredToken = signAuthToken(user, { expiresIn: '-10s' });
      const { status, body } = await requestJson('/api/auth/me', {
        headers: { Authorization: `Bearer ${expiredToken}` },
      });

      assert.equal(status, 401);
      assert.match(body.message, /expired/i);
    });

    it('9. ENGINEER accessing administrative endpoints returns 403 Forbidden while assignable options succeed', async () => {
      const reg = await requestJson('/api/auth/register', {
        method: 'POST',
        body: {
          name: 'Regular Engineer',
          email: 'eng@example.com',
          password: STRONG_PASSWORD,
        },
      });

      const { status, body } = await requestJson('/api/users', {
        headers: { Authorization: `Bearer ${reg.body.data.token}` },
      });

      assert.equal(status, 403);
      assert.equal(body.success, false);

      const assignableRes = await requestJson('/api/users/assignable', {
        headers: { Authorization: `Bearer ${reg.body.data.token}` },
      });
      assert.equal(assignableRes.status, 200);
      assert.equal(assignableRes.body.data.users.length, 1);
      assert.equal(assignableRes.body.data.users[0].name, 'Regular Engineer');
      assert.equal(assignableRes.body.data.users[0].email, undefined);
      assert.equal(assignableRes.body.data.users[0].password, undefined);
    });

    it('10. ADMIN accessing administrative endpoints succeeds, prevents self role change, and omits passwords', async () => {
      const adminSeed = await bootstrapAdmin({
        name: 'Root Admin',
        email: 'root.admin@example.com',
        password: STRONG_PASSWORD,
      });
      assert.equal(adminSeed.created, true);

      // Verify idempotent bootstrap prevents duplicate initial admin
      const secondSeed = await bootstrapAdmin({
        name: 'Second Admin',
        email: 'second.admin@example.com',
        password: STRONG_PASSWORD,
      });
      assert.equal(secondSeed.created, false);

      const engineerReg = await requestJson('/api/auth/register', {
        method: 'POST',
        body: {
          name: 'Target Engineer',
          email: 'target@example.com',
          password: STRONG_PASSWORD,
        },
      });

      const adminLogin = await requestJson('/api/auth/login', {
        method: 'POST',
        body: {
          email: 'root.admin@example.com',
          password: STRONG_PASSWORD,
        },
      });
      const adminToken = adminLogin.body.data.token;
      const adminId = adminLogin.body.data.user.id;

      // ADMIN lists all users
      const listRes = await requestJson('/api/users', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.equal(listRes.status, 200);
      assert.equal(listRes.body.count, 2);
      for (const u of listRes.body.data.users) {
        assert.equal(u.password, undefined);
      }

      // ADMIN updates another user's role
      const targetId = engineerReg.body.data.user.id;
      const promoteRes = await requestJson(`/api/users/${targetId}/role`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: { role: 'ADMIN' },
      });
      assert.equal(promoteRes.status, 200);
      assert.equal(promoteRes.body.data.user.role, USER_ROLES.ADMIN);
      assert.equal(promoteRes.body.data.user.password, undefined);

      // ADMIN cannot change own role
      const selfChangeRes = await requestJson(`/api/users/${adminId}/role`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: { role: 'ENGINEER' },
      });
      assert.equal(selfChangeRes.status, 403);

      // Validation & missing user checks
      const badIdRes = await requestJson('/api/users/not-an-objectid/role', {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: { role: 'ENGINEER' },
      });
      assert.equal(badIdRes.status, 400);

      const missingId = new mongoose.Types.ObjectId().toString();
      const notFoundRes = await requestJson(`/api/users/${missingId}/role`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: { role: 'ENGINEER' },
      });
      assert.equal(notFoundRes.status, 404);
    });

    it('11. ENGINEER attempting role escalation via PATCH /api/users/:id/role returns 403 Forbidden', async () => {
      const eng = await requestJson('/api/auth/register', {
        method: 'POST',
        body: {
          name: 'Sneaky Engineer',
          email: 'sneaky@example.com',
          password: STRONG_PASSWORD,
        },
      });

      const res = await requestJson(`/api/users/${eng.body.data.user.id}/role`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${eng.body.data.token}` },
        body: { role: 'ADMIN' },
      });

      assert.equal(res.status, 403);
      const dbUser = await User.findById(eng.body.data.user.id);
      assert.equal(dbUser.role, USER_ROLES.ENGINEER);
    });

    it('12. Public user attempting ADMIN registration is denied and does not create an ADMIN', async () => {
      const res = await requestJson('/api/auth/register', {
        method: 'POST',
        body: {
          name: 'Mallory Attacker',
          email: 'mallory@example.com',
          password: STRONG_PASSWORD,
          role: 'ADMIN',
        },
      });

      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
      const created = await User.findOne({ email: 'mallory@example.com' });
      assert.equal(created, null);
    });

    it('validates weak registration passwords and rejects deleted-user tokens', async () => {
      const weakRes = await requestJson('/api/auth/register', {
        method: 'POST',
        body: {
          name: 'Weak Pass',
          email: 'weak@example.com',
          password: 'password',
        },
      });
      assert.equal(weakRes.status, 400);

      const validReg = await requestJson('/api/auth/register', {
        method: 'POST',
        body: {
          name: 'To Delete',
          email: 'delete@example.com',
          password: STRONG_PASSWORD,
        },
      });
      await User.findByIdAndDelete(validReg.body.data.user.id);

      const deletedTokenRes = await requestJson('/api/auth/me', {
        headers: { Authorization: `Bearer ${validReg.body.data.token}` },
      });
      assert.equal(deletedTokenRes.status, 401);
    });
  }
);
