import { jest } from '@jest/globals';
import { BookingStatus, Role } from '@prisma/client';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createInMemoryPrisma } from './helpers/inMemoryPrisma.js';

const mockPrisma = createInMemoryPrisma();

jest.unstable_mockModule('../src/config/prisma.js', () => ({
  prisma: mockPrisma,
  disconnectPrisma: jest.fn(async () => undefined),
}));

const { createApp } = await import('../src/app.js');
const app = createApp();

function makeToken(role: Role, userId: string) {
  return jwt.sign(
    { sub: userId, email: `${role.toLowerCase()}@example.com`, role, type: 'access' },
    process.env.JWT_ACCESS_SECRET!,
    { expiresIn: '15m' }
  );
}

const futureDate = (daysAhead: number) =>
  new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);

const pastDate = (daysAgo: number) =>
  new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);

describe('Booking System', () => {
  let userToken: string;
  let otherUserToken: string;
  let userId: string;
  let upcomingEventId: string;
  let pastEventId: string;

  beforeEach(async () => {
    mockPrisma.__reset();

    const user = mockPrisma.__seedUser({
      name: 'Alice User',
      email: 'alice@example.com',
      passwordHash: 'hash',
      role: Role.USER,
    });
    const otherUser = mockPrisma.__seedUser({
      name: 'Bob User',
      email: 'bob@example.com',
      passwordHash: 'hash',
      role: Role.USER,
    });

    userId = user.id;
    userToken = makeToken(Role.USER, user.id);
    otherUserToken = makeToken(Role.USER, otherUser.id);

    const upcomingEvent = await mockPrisma.event.create({
      data: {
        eventCode: 'conf-2027-01',
        name: 'Tech Summit 2027',
        venue: 'Grand Convention Center',
        category: 'Technology',
        eventDate: futureDate(10),
        ticketPrice: 50,
        totalCapacity: 100,
        availableSeats: 100,
        createdById: user.id,
      },
    });
    upcomingEventId = upcomingEvent.id;

    const pastEvent = await mockPrisma.event.create({
      data: {
        eventCode: 'past-2025-01',
        name: 'Past Concert',
        venue: 'Old Arena',
        category: 'Music',
        eventDate: pastDate(5),
        ticketPrice: 30,
        totalCapacity: 50,
        availableSeats: 50,
        createdById: user.id,
      },
    });
    pastEventId = pastEvent.id;
  });

  describe('POST /api/v1/bookings', () => {
    it('books tickets successfully and reduces available seats', async () => {
      const res = await request(app)
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ eventId: upcomingEventId, quantity: 3 });

      expect(res.status).toBe(201);
      expect(res.body.status).toBe('success');
      expect(res.body.data.booking).toMatchObject({
        userId,
        eventId: upcomingEventId,
        quantity: 3,
        status: BookingStatus.CONFIRMED,
      });
      expect(Number(res.body.data.booking.totalPrice)).toBe(150);

      const updatedEvent = await mockPrisma.event.findUnique({ where: { id: upcomingEventId } });
      expect(updatedEvent?.availableSeats).toBe(97);
    });

    it('rejects booking when requested quantity exceeds available seats', async () => {
      const res = await request(app)
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ eventId: upcomingEventId, quantity: 101 });

      expect(res.status).toBe(400);
      expect(res.body.error).toBeDefined();

      const event = await mockPrisma.event.findUnique({ where: { id: upcomingEventId } });
      expect(event?.availableSeats).toBe(100);
    });

    it('rejects invalid quantity (0, negative, or non-integer)', async () => {
      const zeroRes = await request(app)
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ eventId: upcomingEventId, quantity: 0 });
      expect(zeroRes.status).toBe(400);

      const negRes = await request(app)
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ eventId: upcomingEventId, quantity: -2 });
      expect(negRes.status).toBe(400);

      const floatRes = await request(app)
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ eventId: upcomingEventId, quantity: 1.5 });
      expect(floatRes.status).toBe(400);
    });

    it('rejects booking for past events', async () => {
      const res = await request(app)
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ eventId: pastEventId, quantity: 2 });

      expect(res.status).toBe(400);
      expect(res.body.error).toBeDefined();
    });

    it('rejects unauthorized booking without token', async () => {
      const res = await request(app)
        .post('/api/v1/bookings')
        .send({ eventId: upcomingEventId, quantity: 1 });

      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/v1/bookings/me', () => {
    it('returns only the logged-in user bookings with required fields', async () => {
      await request(app)
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ eventId: upcomingEventId, quantity: 2 });

      await request(app)
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${otherUserToken}`)
        .send({ eventId: upcomingEventId, quantity: 1 });

      const res = await request(app)
        .get('/api/v1/bookings/me')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('success');
      expect(res.body.data.bookings).toHaveLength(1);
      expect(res.body.data.bookings[0]).toMatchObject({
        eventName: 'Tech Summit 2027',
        venue: 'Grand Convention Center',
        quantity: 2,
        totalPrice: '100',
        status: BookingStatus.CONFIRMED,
      });
      expect(res.body.data.bookings[0].bookingDate).toBeDefined();
    });
  });

  describe('POST /api/v1/bookings/:id/cancel', () => {
    it('cancels own booking and restores available seats', async () => {
      const createRes = await request(app)
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ eventId: upcomingEventId, quantity: 4 });

      const bookingId = createRes.body.data.booking.id;

      const cancelRes = await request(app)
        .post(`/api/v1/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.data.booking.status).toBe(BookingStatus.CANCELLED);

      const event = await mockPrisma.event.findUnique({ where: { id: upcomingEventId } });
      expect(event?.availableSeats).toBe(100);
    });

    it('prevents duplicate cancellation', async () => {
      const createRes = await request(app)
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ eventId: upcomingEventId, quantity: 2 });

      const bookingId = createRes.body.data.booking.id;

      await request(app)
        .post(`/api/v1/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      const secondCancelRes = await request(app)
        .post(`/api/v1/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(secondCancelRes.status).toBe(400);
    });

    it('prevents cancellation after event has started', async () => {
      const booking = await mockPrisma.booking.create({
        data: {
          userId,
          eventId: pastEventId,
          quantity: 1,
          totalPrice: 30,
          status: BookingStatus.CONFIRMED,
        },
      });

      const res = await request(app)
        .post(`/api/v1/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(400);
    });

    it('forbids cancelling another user booking', async () => {
      const createRes = await request(app)
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ eventId: upcomingEventId, quantity: 1 });

      const bookingId = createRes.body.data.booking.id;

      const res = await request(app)
        .post(`/api/v1/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${otherUserToken}`);

      expect(res.status).toBe(403);
    });
  });
});
