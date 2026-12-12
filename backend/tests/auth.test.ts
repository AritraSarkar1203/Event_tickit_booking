import { jest } from '@jest/globals';
import { Role } from '@prisma/client';
import bcrypt from 'bcrypt';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createInMemoryPrisma } from './helpers/inMemoryPrisma.js';

const mockPrisma = createInMemoryPrisma();

jest.unstable_mockModule('../src/config/prisma.js', () => ({
  prisma: mockPrisma,
  disconnectPrisma: jest.fn(async () => undefined),
}));

const { createApp } = await import('../src/app.js');
const { authenticate, authorize } = await import('../src/middlewares/auth.middleware.js');
const { errorHandler } = await import('../src/middlewares/error.middleware.js');
const app = createApp();

const rbacTestApp = express();
rbacTestApp.get('/api/v1/test-admin-only', authenticate, authorize(Role.ADMIN), (_req, res) => {
  res.status(200).json({ success: true, data: { message: 'Admin access granted' } });
});
rbacTestApp.use(errorHandler);

describe('Authentication & Authorization', () => {
  let ipCounter = 1;
  const nextIp = () => `198.51.100.${ipCounter++}`;

  beforeEach(() => {
    mockPrisma.__reset();
  });

  describe('POST /api/v1/auth/register', () => {
    it('registers a new USER, hashes password, and returns tokens', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .set('X-Forwarded-For', nextIp())
        .send({
          name: 'Alice Johnson',
          email: 'Alice@Example.com',
          password: 'StrongPassword1!',
          role: 'ADMIN', // must be ignored; public registration always creates USER
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user).toMatchObject({
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: Role.USER,
      });
      expect(res.body.data.user.passwordHash).toBeUndefined();
      expect(typeof res.body.data.accessToken).toBe('string');
      expect(typeof res.body.data.refreshToken).toBe('string');
    });

    it('rejects duplicate email registration with 409 Conflict', async () => {
      const ip = nextIp();
      await request(app).post('/api/v1/auth/register').set('X-Forwarded-For', ip).send({
        name: 'Alice',
        email: 'dup@example.com',
        password: 'StrongPassword1!',
      });

      const res = await request(app).post('/api/v1/auth/register').set('X-Forwarded-For', ip).send({
        name: 'Alice Two',
        email: 'DUP@example.com',
        password: 'StrongPassword1!',
      });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('CONFLICT');
    });

    it('rejects weak or invalid passwords with 400 Validation Error', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .set('X-Forwarded-For', nextIp())
        .send({
          name: 'Bob',
          email: 'bob@example.com',
          password: 'weak',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/v1/auth/login', () => {
    it('logs in with valid credentials and returns access and refresh tokens', async () => {
      const passwordHash = await bcrypt.hash('StrongPassword1!', 4);
      mockPrisma.__seedUser({
        name: 'Bob',
        email: 'bob@example.com',
        passwordHash,
        role: Role.USER,
      });

      const res = await request(app)
        .post('/api/v1/auth/login')
        .set('X-Forwarded-For', nextIp())
        .send({
          email: 'bob@example.com',
          password: 'StrongPassword1!',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe('bob@example.com');
      expect(res.body.data.accessToken).toBeTruthy();
      expect(res.body.data.refreshToken).toBeTruthy();
    });

    it('rejects incorrect password with 401 Unauthorized', async () => {
      const passwordHash = await bcrypt.hash('StrongPassword1!', 4);
      mockPrisma.__seedUser({
        name: 'Bob',
        email: 'bob@example.com',
        passwordHash,
      });

      const res = await request(app)
        .post('/api/v1/auth/login')
        .set('X-Forwarded-For', nextIp())
        .send({
          email: 'bob@example.com',
          password: 'WrongPassword1!',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('rejects unknown email with 401 Unauthorized', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .set('X-Forwarded-For', nextIp())
        .send({
          email: 'nobody@example.com',
          password: 'StrongPassword1!',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    });
  });

  describe('Tokens, Refresh, Logout & RBAC', () => {
    it('allows authenticated access to GET /api/v1/auth/me', async () => {
      const reg = await request(app)
        .post('/api/v1/auth/register')
        .set('X-Forwarded-For', nextIp())
        .send({
          name: 'Carol',
          email: 'carol@example.com',
          password: 'StrongPassword1!',
        });

      const meRes = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${reg.body.data.accessToken}`);

      expect(meRes.status).toBe(200);
      expect(meRes.body.data.user.email).toBe('carol@example.com');
    });

    it('rejects missing or malformed Authorization header with 401', async () => {
      const noHeader = await request(app).get('/api/v1/auth/me');
      expect(noHeader.status).toBe(401);

      const badHeader = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', 'Token invalid');
      expect(badHeader.status).toBe(401);
    });

    it('rejects expired access tokens with 401 TOKEN_EXPIRED', async () => {
      const expiredToken = jwt.sign(
        { sub: '00000000-0000-0000-0000-000000000001', email: 'a@b.com', role: Role.USER, type: 'access' },
        process.env.JWT_ACCESS_SECRET!,
        { expiresIn: -10 }
      );

      const res = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${expiredToken}`);

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('TOKEN_EXPIRED');
    });

    it('enforces role-based authorization (403 for USER, 200 for ADMIN)', async () => {
      const passwordHash = await bcrypt.hash('StrongPassword1!', 4);
      const regularUser = mockPrisma.__seedUser({
        name: 'Regular',
        email: 'user@example.com',
        passwordHash,
        role: Role.USER,
      });
      const adminUser = mockPrisma.__seedUser({
        name: 'Admin',
        email: 'admin@example.com',
        passwordHash,
        role: Role.ADMIN,
      });

      const userToken = jwt.sign(
        { sub: regularUser.id, email: regularUser.email, role: regularUser.role, type: 'access' },
        process.env.JWT_ACCESS_SECRET!,
        { expiresIn: '15m' }
      );
      const adminToken = jwt.sign(
        { sub: adminUser.id, email: adminUser.email, role: adminUser.role, type: 'access' },
        process.env.JWT_ACCESS_SECRET!,
        { expiresIn: '15m' }
      );

      const userRes = await request(rbacTestApp)
        .get('/api/v1/test-admin-only')
        .set('Authorization', `Bearer ${userToken}`);
      expect(userRes.status).toBe(403);
      expect(userRes.body.error.code).toBe('FORBIDDEN');

      const adminRes = await request(rbacTestApp)
        .get('/api/v1/test-admin-only')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminRes.status).toBe(200);
    });

    it('rotates refresh token and rejects reuse of old or expired refresh tokens', async () => {
      const ip = nextIp();
      const reg = await request(app)
        .post('/api/v1/auth/register')
        .set('X-Forwarded-For', ip)
        .send({
          name: 'Dave',
          email: 'dave@example.com',
          password: 'StrongPassword1!',
        });

      const oldRefresh = reg.body.data.refreshToken as string;

      const refreshRes = await request(app)
        .post('/api/v1/auth/refresh')
        .set('X-Forwarded-For', ip)
        .send({ refreshToken: oldRefresh });

      expect(refreshRes.status).toBe(200);
      expect(refreshRes.body.data.accessToken).toBeTruthy();
      expect(refreshRes.body.data.refreshToken).toBeTruthy();
      expect(refreshRes.body.data.refreshToken).not.toBe(oldRefresh);

      // Reusing already-rotated refresh token must fail
      const reuseRes = await request(app)
        .post('/api/v1/auth/refresh')
        .set('X-Forwarded-For', ip)
        .send({ refreshToken: oldRefresh });
      expect(reuseRes.status).toBe(401);

      // Expired refresh token must fail
      const expiredRefresh = jwt.sign(
        { sub: reg.body.data.user.id, email: 'dave@example.com', role: Role.USER, type: 'refresh' },
        process.env.JWT_REFRESH_SECRET!,
        { expiresIn: -10 }
      );
      const expiredRes = await request(app)
        .post('/api/v1/auth/refresh')
        .set('X-Forwarded-For', ip)
        .send({ refreshToken: expiredRefresh });
      expect(expiredRes.status).toBe(401);
    });

    it('revokes refresh token on logout', async () => {
      const ip = nextIp();
      const reg = await request(app)
        .post('/api/v1/auth/register')
        .set('X-Forwarded-For', ip)
        .send({
          name: 'Eve',
          email: 'eve@example.com',
          password: 'StrongPassword1!',
        });

      const refreshToken = reg.body.data.refreshToken as string;

      const logoutRes = await request(app)
        .post('/api/v1/auth/logout')
        .set('X-Forwarded-For', ip)
        .send({ refreshToken });

      expect(logoutRes.status).toBe(200);
      expect(logoutRes.body.success).toBe(true);

      const afterLogoutRefresh = await request(app)
        .post('/api/v1/auth/refresh')
        .set('X-Forwarded-For', ip)
        .send({ refreshToken });

      expect(afterLogoutRefresh.status).toBe(401);
    });
  });

  describe('Auth Rate Limiting', () => {
    it('returns 429 Too Many Requests when auth rate limit is exceeded', async () => {
      const attackerIp = '203.0.113.77';
      const maxRequests = Number(process.env.AUTH_RATE_LIMIT_MAX || 5);

      for (let i = 0; i < maxRequests; i += 1) {
        await request(app)
          .post('/api/v1/auth/login')
          .set('X-Forwarded-For', attackerIp)
          .send({ email: 'rate@example.com', password: 'WrongPassword1!' });
      }

      const blockedRes = await request(app)
        .post('/api/v1/auth/login')
        .set('X-Forwarded-For', attackerIp)
        .send({ email: 'rate@example.com', password: 'WrongPassword1!' });

      expect(blockedRes.status).toBe(429);
      expect(blockedRes.body.success).toBe(false);
      expect(blockedRes.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
    });
  });
});
