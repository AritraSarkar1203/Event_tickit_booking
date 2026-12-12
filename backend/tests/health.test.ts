import { jest } from '@jest/globals';
import request from 'supertest';
import { createInMemoryPrisma } from './helpers/inMemoryPrisma.js';

const mockPrisma = createInMemoryPrisma();

jest.unstable_mockModule('../src/config/prisma.js', () => ({
  prisma: mockPrisma,
  disconnectPrisma: jest.fn(async () => undefined),
}));

const { createApp } = await import('../src/app.js');
const app = createApp();

describe('Health Check & Core Middleware', () => {
  beforeEach(() => {
    mockPrisma.__reset();
  });

  it('GET /api/v1/health returns 200 when database is reachable', async () => {
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.database).toBe('connected');
    expect(typeof res.body.data.uptime).toBe('number');
  });

  it('GET /api/v1/health returns 503 when database check fails', async () => {
    mockPrisma.__setDbHealthy(false);

    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(503);
    expect(res.body.success).toBe(false);
    expect(res.body.data.status).toBe('degraded');
    expect(res.body.data.database).toBe('disconnected');
  });

  it('returns 404 JSON payload for unknown routes', async () => {
    const res = await request(app).get('/api/v1/non-existent-route');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
