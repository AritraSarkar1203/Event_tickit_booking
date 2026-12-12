import { jest } from '@jest/globals';
import { Role } from '@prisma/client';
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

function makeToken(role: Role, userId = '00000000-0000-0000-0000-000000000001') {
  return jwt.sign(
    { sub: userId, email: `${role.toLowerCase()}@example.com`, role, type: 'access' },
    process.env.JWT_ACCESS_SECRET!,
    { expiresIn: '15m' }
  );
}

const futureDate = (daysAhead: number) =>
  new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();

const pastDate = (daysAgo: number) =>
  new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();

describe('Event Management', () => {
  let adminToken: string;
  let userToken: string;

  beforeEach(() => {
    mockPrisma.__reset();
    const admin = mockPrisma.__seedUser({
      name: 'Admin User',
      email: 'admin@example.com',
      passwordHash: 'hash',
      role: Role.ADMIN,
    });
    const user = mockPrisma.__seedUser({
      name: 'Regular User',
      email: 'user@example.com',
      passwordHash: 'hash',
      role: Role.USER,
    });
    adminToken = makeToken(Role.ADMIN, admin.id);
    userToken = makeToken(Role.USER, user.id);
  });

  describe('POST /api/v1/events (Admin)', () => {
    it('creates an event with availableSeats initialized to totalCapacity', async () => {
      const res = await request(app)
        .post('/api/v1/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'rock-2027-01',
          name: 'Rock Night Live',
          venue: 'Madison Square Garden',
          category: 'Concert',
          eventDate: futureDate(30),
          ticketPrice: 99.5,
          totalCapacity: 500,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.event).toMatchObject({
        eventCode: 'ROCK-2027-01',
        name: 'Rock Night Live',
        venue: 'Madison Square Garden',
        category: 'Concert',
        ticketPrice: 99.5,
        totalCapacity: 500,
        availableSeats: 500,
      });
      expect(res.body.data.event.id).toBeTruthy();
    });

    it('forbids non-admin users from creating events (403)', async () => {
      const res = await request(app)
        .post('/api/v1/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          eventCode: 'EVT-USER-1',
          name: 'Unauthorized Event',
          venue: 'Arena',
          category: 'Concert',
          eventDate: futureDate(10),
          ticketPrice: 25,
          totalCapacity: 100,
        });

      expect(res.status).toBe(403);
    });

    it('enforces unique eventCode with 409 Conflict', async () => {
      const payload = {
        eventCode: 'EVT-DUP-001',
        name: 'Tech Summit',
        venue: 'Convention Center',
        category: 'Conference',
        eventDate: futureDate(20),
        ticketPrice: 150,
        totalCapacity: 300,
      };

      const first = await request(app)
        .post('/api/v1/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload);
      expect(first.status).toBe(201);

      const second = await request(app)
        .post('/api/v1/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...payload, eventCode: 'evt-dup-001', name: 'Duplicate Summit' });
      expect(second.status).toBe(409);
      expect(second.body.error.code).toBe('CONFLICT');
    });

    it('rejects past event dates with 400 Validation Error', async () => {
      const res = await request(app)
        .post('/api/v1/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-PAST-1',
          name: 'Past Event',
          venue: 'Old Hall',
          category: 'Theater',
          eventDate: pastDate(2),
          ticketPrice: 40,
          totalCapacity: 50,
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects invalid seat capacity and negative/zero ticket price', async () => {
      const badSeats = await request(app)
        .post('/api/v1/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-BAD-SEATS',
          name: 'Zero Seats',
          venue: 'Hall',
          category: 'Workshop',
          eventDate: futureDate(5),
          ticketPrice: 20,
          totalCapacity: 0,
        });
      expect(badSeats.status).toBe(400);

      const badPrice = await request(app)
        .post('/api/v1/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-BAD-PRICE',
          name: 'Negative Price',
          venue: 'Hall',
          category: 'Workshop',
          eventDate: futureDate(5),
          ticketPrice: -10,
          totalCapacity: 50,
        });
      expect(badPrice.status).toBe(400);
    });
  });

  describe('GET /api/v1/events & GET /api/v1/events/:id (Public)', () => {
    beforeEach(async () => {
      // Seed 3 upcoming events via Prisma mock and 1 past event directly
      await mockPrisma.event.create({
        data: {
          eventCode: 'PAST-001',
          name: 'Yesterday Concert',
          venue: 'Old Stadium',
          category: 'Concert',
          eventDate: new Date(pastDate(1)),
          ticketPrice: 50,
          totalCapacity: 100,
          availableSeats: 100,
        },
      });
      await mockPrisma.event.create({
        data: {
          eventCode: 'CONF-001',
          name: 'Node.js Conf',
          venue: 'Moscone West',
          category: 'Conference',
          eventDate: new Date(futureDate(10)),
          ticketPrice: 200,
          totalCapacity: 400,
          availableSeats: 400,
        },
      });
      await mockPrisma.event.create({
        data: {
          eventCode: 'JAZZ-001',
          name: 'Blue Note Jazz',
          venue: 'Blue Note Club',
          category: 'Concert',
          eventDate: new Date(futureDate(5)),
          ticketPrice: 60,
          totalCapacity: 120,
          availableSeats: 120,
        },
      });
      await mockPrisma.event.create({
        data: {
          eventCode: 'SPRT-001',
          name: 'City Derby Finals',
          venue: 'National Stadium',
          category: 'Sports',
          eventDate: new Date(futureDate(20)),
          ticketPrice: 120,
          totalCapacity: 1000,
          availableSeats: 1000,
        },
      });
    });

    it('lists only upcoming events with pagination and sorting', async () => {
      const res = await request(app).get(
        '/api/v1/events?page=1&limit=2&sortBy=ticketPrice&sortOrder=asc'
      );

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.events).toHaveLength(2);
      expect(res.body.data.pagination).toEqual({
        page: 1,
        limit: 2,
        total: 3,
        totalPages: 2,
      });
      // Cheapest upcoming first: Jazz (60), then Derby (120)
      expect(res.body.data.events[0].eventCode).toBe('JAZZ-001');
      expect(res.body.data.events[1].eventCode).toBe('SPRT-001');
    });

    it('searches by name and venue', async () => {
      const byName = await request(app).get('/api/v1/events?search=Jazz');
      expect(byName.status).toBe(200);
      expect(byName.body.data.events).toHaveLength(1);
      expect(byName.body.data.events[0].eventCode).toBe('JAZZ-001');

      const byVenue = await request(app).get('/api/v1/events?search=Moscone');
      expect(byVenue.status).toBe(200);
      expect(byVenue.body.data.events).toHaveLength(1);
      expect(byVenue.body.data.events[0].eventCode).toBe('CONF-001');
    });

    it('filters by category, price range, and date range', async () => {
      const byCat = await request(app).get('/api/v1/events?category=Concert');
      expect(byCat.status).toBe(200);
      expect(byCat.body.data.events).toHaveLength(1);
      expect(byCat.body.data.events[0].eventCode).toBe('JAZZ-001');

      const byPrice = await request(app).get('/api/v1/events?minPrice=100&maxPrice=150');
      expect(byPrice.status).toBe(200);
      expect(byPrice.body.data.events).toHaveLength(1);
      expect(byPrice.body.data.events[0].eventCode).toBe('SPRT-001');

      const byDateRange = await request(app).get(
        `/api/v1/events?startDate=${encodeURIComponent(futureDate(8))}&endDate=${encodeURIComponent(futureDate(15))}`
      );
      expect(byDateRange.status).toBe(200);
      expect(byDateRange.body.data.events).toHaveLength(1);
      expect(byDateRange.body.data.events[0].eventCode).toBe('CONF-001');
    });

    it('gets event details by ID and returns 404 for unknown ID', async () => {
      const listRes = await request(app).get('/api/v1/events');
      const eventId = listRes.body.data.events[0].id as string;

      const detailRes = await request(app).get(`/api/v1/events/${eventId}`);
      expect(detailRes.status).toBe(200);
      expect(detailRes.body.data.event.id).toBe(eventId);

      const missingRes = await request(app).get(
        '/api/v1/events/00000000-0000-4000-8000-000000000099'
      );
      expect(missingRes.status).toBe(404);

      const badIdRes = await request(app).get('/api/v1/events/not-a-uuid');
      expect(badIdRes.status).toBe(400);
      expect(badIdRes.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('filters by exact UTC date query parameter', async () => {
      const targetDate = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10);
      const res = await request(app).get(`/api/v1/events?date=${targetDate}`);

      expect(res.status).toBe(200);
      expect(res.body.data.events).toHaveLength(1);
      expect(res.body.data.events[0].eventCode).toBe('CONF-001');
    });
  });

  describe('PATCH / DELETE / Add Seats (Admin)', () => {
    it('updates event details and recalculates availableSeats safely', async () => {
      const created = await mockPrisma.event.create({
        data: {
          eventCode: 'UPD-001',
          name: 'Original Name',
          venue: 'Original Venue',
          category: 'Theater',
          eventDate: new Date(futureDate(15)),
          ticketPrice: 75,
          totalCapacity: 100,
          availableSeats: 60, // 40 already booked
        },
      });

      // Cannot reduce capacity below 40 booked seats
      const invalidCap = await request(app)
        .patch(`/api/v1/events/${created.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ totalCapacity: 30 });
      expect(invalidCap.status).toBe(400);

      // Increase capacity from 100 -> 150 => availableSeats becomes 110
      const updated = await request(app)
        .patch(`/api/v1/events/${created.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Updated Name', totalCapacity: 150, ticketPrice: 85 });

      expect(updated.status).toBe(200);
      expect(updated.body.data.event).toMatchObject({
        name: 'Updated Name',
        ticketPrice: 85,
        totalCapacity: 150,
        availableSeats: 110,
      });
    });

    it('adds seats atomically via POST /api/v1/events/:id/seats', async () => {
      const created = await mockPrisma.event.create({
        data: {
          eventCode: 'SEAT-001',
          name: 'Seat Test Event',
          venue: 'Main Hall',
          category: 'Concert',
          eventDate: new Date(futureDate(12)),
          ticketPrice: 55,
          totalCapacity: 200,
          availableSeats: 150,
        },
      });

      const badAdd = await request(app)
        .post(`/api/v1/events/${created.id}/seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ additionalSeats: 0 });
      expect(badAdd.status).toBe(400);

      const userAdd = await request(app)
        .post(`/api/v1/events/${created.id}/seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ additionalSeats: 50 });
      expect(userAdd.status).toBe(403);

      const okAdd = await request(app)
        .post(`/api/v1/events/${created.id}/seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ additionalSeats: 50 });
      expect(okAdd.status).toBe(200);
      expect(okAdd.body.data.event.totalCapacity).toBe(250);
      expect(okAdd.body.data.event.availableSeats).toBe(200);

      const pastEvt = await mockPrisma.event.create({
        data: {
          eventCode: 'PAST-SEAT-1',
          name: 'Past Event',
          venue: 'Old Hall',
          category: 'Concert',
          eventDate: new Date(pastDate(2)),
          ticketPrice: 50,
          totalCapacity: 100,
          availableSeats: 50,
        },
      });
      const pastAdd = await request(app)
        .post(`/api/v1/events/${pastEvt.id}/seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ additionalSeats: 10 });
      expect(pastAdd.status).toBe(400);
      expect(pastAdd.body.error.code).toBe('PAST_EVENT');
    });

    it('deletes an event (Admin only)', async () => {
      const created = await mockPrisma.event.create({
        data: {
          eventCode: 'DEL-001',
          name: 'Delete Me',
          venue: 'Venue',
          category: 'Workshop',
          eventDate: new Date(futureDate(7)),
          ticketPrice: 30,
          totalCapacity: 40,
          availableSeats: 40,
        },
      });

      const userDelete = await request(app)
        .delete(`/api/v1/events/${created.id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(userDelete.status).toBe(403);

      const adminDelete = await request(app)
        .delete(`/api/v1/events/${created.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminDelete.status).toBe(200);

      const afterDelete = await request(app).get(`/api/v1/events/${created.id}`);
      expect(afterDelete.status).toBe(404);
    });
  });
});
