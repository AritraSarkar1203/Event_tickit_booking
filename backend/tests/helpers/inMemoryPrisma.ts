import crypto from 'node:crypto';
import { BookingStatus, Prisma, Role } from '@prisma/client';

export interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  createdAt: Date;
  updatedAt: Date;
}

export interface StoredRefreshToken {
  id: string;
  tokenHash: string;
  userId: string;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

export interface StoredEvent {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  eventDate: Date;
  ticketPrice: Prisma.Decimal;
  totalCapacity: number;
  availableSeats: number;
  version: number;
  createdById: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface StoredBooking {
  id: string;
  userId: string;
  eventId: string;
  quantity: number;
  totalPrice: Prisma.Decimal;
  status: BookingStatus;
  createdAt: Date;
  updatedAt: Date;
}

function makeUniqueError(target: string[]): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError(
    `Unique constraint failed on the fields: (${target.join(',')})`,
    {
      code: 'P2002',
      clientVersion: '6.19.3',
      meta: { target },
    }
  );
}

function makeNotFoundError(): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('Record to update or delete does not exist.', {
    code: 'P2025',
    clientVersion: '6.19.3',
  });
}

export function createInMemoryPrisma() {
  const users: StoredUser[] = [];
  const refreshTokens: StoredRefreshToken[] = [];
  const events: StoredEvent[] = [];
  const bookings: StoredBooking[] = [];
  let dbHealthy = true;

  const client = {
    __setDbHealthy(healthy: boolean) {
      dbHealthy = healthy;
    },
    __reset() {
      users.length = 0;
      refreshTokens.length = 0;
      events.length = 0;
      dbHealthy = true;
    },
    __seedUser(user: Partial<StoredUser> & Pick<StoredUser, 'email' | 'passwordHash' | 'name'>) {
      const now = new Date();
      const record: StoredUser = {
        id: user.id ?? crypto.randomUUID(),
        name: user.name,
        email: user.email,
        passwordHash: user.passwordHash,
        role: user.role ?? Role.USER,
        createdAt: user.createdAt ?? now,
        updatedAt: user.updatedAt ?? now,
      };
      users.push(record);
      return record;
    },
    async $queryRaw() {
      if (!dbHealthy) {
        throw new Error('Database connection refused');
      }
      return [{ '?column?': 1 }];
    },
    async $disconnect() {
      return undefined;
    },
    async $transaction<T>(fn: (tx: typeof client) => Promise<T>): Promise<T> {
      return fn(client);
    },
    user: {
      async findUnique({ where }: { where: { id?: string; email?: string } }) {
        return (
          users.find(
            (u) =>
              (where.id !== undefined && u.id === where.id) ||
              (where.email !== undefined && u.email === where.email)
          ) ?? null
        );
      },
      async create({
        data,
      }: {
        data: { name: string; email: string; passwordHash: string; role?: Role };
      }) {
        if (users.some((u) => u.email === data.email)) {
          throw makeUniqueError(['email']);
        }
        const now = new Date();
        const created: StoredUser = {
          id: crypto.randomUUID(),
          name: data.name,
          email: data.email,
          passwordHash: data.passwordHash,
          role: data.role ?? Role.USER,
          createdAt: now,
          updatedAt: now,
        };
        users.push(created);
        return { ...created };
      },
    },
    refreshToken: {
      async create({
        data,
      }: {
        data: { tokenHash: string; userId: string; expiresAt: Date };
      }) {
        if (refreshTokens.some((t) => t.tokenHash === data.tokenHash)) {
          throw makeUniqueError(['token_hash']);
        }
        const created: StoredRefreshToken = {
          id: crypto.randomUUID(),
          tokenHash: data.tokenHash,
          userId: data.userId,
          expiresAt: data.expiresAt,
          revokedAt: null,
          createdAt: new Date(),
        };
        refreshTokens.push(created);
        return { ...created };
      },
      async findUnique({
        where,
        include,
      }: {
        where: { tokenHash?: string; id?: string };
        include?: { user?: boolean };
      }) {
        const token =
          refreshTokens.find(
            (t) =>
              (where.tokenHash !== undefined && t.tokenHash === where.tokenHash) ||
              (where.id !== undefined && t.id === where.id)
          ) ?? null;
        if (!token) return null;
        if (include?.user) {
          const user = users.find((u) => u.id === token.userId) ?? null;
          return { ...token, user };
        }
        return { ...token };
      },
      async update({
        where,
        data,
      }: {
        where: { id?: string; tokenHash?: string };
        data: { revokedAt?: Date | null };
      }) {
        const idx = refreshTokens.findIndex(
          (t) =>
            (where.id !== undefined && t.id === where.id) ||
            (where.tokenHash !== undefined && t.tokenHash === where.tokenHash)
        );
        if (idx === -1) throw makeNotFoundError();
        const existing = refreshTokens[idx]!;
        const updated: StoredRefreshToken = {
          ...existing,
          revokedAt: data.revokedAt !== undefined ? data.revokedAt : existing.revokedAt,
        };
        refreshTokens[idx] = updated;
        return { ...updated };
      },
      async updateMany({
        where,
        data,
      }: {
        where: { userId?: string; tokenHash?: string; revokedAt?: null };
        data: { revokedAt: Date };
      }) {
        let count = 0;
        for (let i = 0; i < refreshTokens.length; i += 1) {
          const t = refreshTokens[i]!;
          const matchesUser = where.userId === undefined || t.userId === where.userId;
          const matchesHash = where.tokenHash === undefined || t.tokenHash === where.tokenHash;
          const matchesRevoked = where.revokedAt === undefined || t.revokedAt === null;
          if (matchesUser && matchesHash && matchesRevoked) {
            refreshTokens[i] = { ...t, revokedAt: data.revokedAt };
            count += 1;
          }
        }
        return { count };
      },
    },
    event: {
      async create({
        data,
      }: {
        data: {
          eventCode: string;
          name: string;
          venue: string;
          category: string;
          eventDate: Date;
          ticketPrice: number | string | Prisma.Decimal;
          totalCapacity: number;
          availableSeats: number;
          createdById?: string | null;
        };
      }) {
        if (events.some((e) => e.eventCode === data.eventCode)) {
          throw makeUniqueError(['event_code']);
        }
        const now = new Date();
        const created: StoredEvent = {
          id: crypto.randomUUID(),
          eventCode: data.eventCode,
          name: data.name,
          venue: data.venue,
          category: data.category,
          eventDate: new Date(data.eventDate),
          ticketPrice: new Prisma.Decimal(data.ticketPrice),
          totalCapacity: data.totalCapacity,
          availableSeats: data.availableSeats,
          version: 0,
          createdById: data.createdById ?? null,
          createdAt: now,
          updatedAt: now,
        };
        events.push(created);
        return { ...created };
      },
      async findUnique({ where }: { where: { id?: string; eventCode?: string } }) {
        return (
          events.find(
            (e) =>
              (where.id !== undefined && e.id === where.id) ||
              (where.eventCode !== undefined && e.eventCode === where.eventCode)
          ) ?? null
        );
      },
      async findMany({
        where,
        orderBy,
        skip = 0,
        take,
      }: {
        where?: Record<string, unknown>;
        orderBy?: Record<string, 'asc' | 'desc'>;
        skip?: number;
        take?: number;
      } = {}) {
        let filtered = filterEvents(events, where);
        if (orderBy) {
          const [field, dir] = Object.entries(orderBy)[0] ?? [];
          if (field && dir) {
            filtered = [...filtered].sort((a, b) => compareEvents(a, b, field, dir));
          }
        }
        const end = take !== undefined ? skip + take : undefined;
        return filtered.slice(skip, end).map((e) => ({ ...e }));
      },
      async count({ where }: { where?: Record<string, unknown> } = {}) {
        return filterEvents(events, where).length;
      },
      async update({
        where,
        data,
      }: {
        where: { id: string };
        data: Record<string, unknown>;
      }) {
        const idx = events.findIndex((e) => e.id === where.id);
        if (idx === -1) throw makeNotFoundError();
        const existing = events[idx]!;
        if (
          typeof data.eventCode === 'string' &&
          events.some((e) => e.eventCode === data.eventCode && e.id !== existing.id)
        ) {
          throw makeUniqueError(['event_code']);
        }

        const resolveNumericUpdate = (current: number, val: unknown): number => {
          if (typeof val === 'number') return val;
          if (val && typeof val === 'object' && 'increment' in val) {
            return current + Number((val as { increment: number }).increment);
          }
          if (val && typeof val === 'object' && 'decrement' in val) {
            return current - Number((val as { decrement: number }).decrement);
          }
          return current;
        };

        const updated: StoredEvent = {
          ...existing,
          eventCode: typeof data.eventCode === 'string' ? data.eventCode : existing.eventCode,
          name: typeof data.name === 'string' ? data.name : existing.name,
          venue: typeof data.venue === 'string' ? data.venue : existing.venue,
          category: typeof data.category === 'string' ? data.category : existing.category,
          eventDate:
            data.eventDate instanceof Date
              ? data.eventDate
              : typeof data.eventDate === 'string'
                ? new Date(data.eventDate)
                : existing.eventDate,
          ticketPrice:
            data.ticketPrice !== undefined
              ? new Prisma.Decimal(data.ticketPrice as Prisma.Decimal.Value)
              : existing.ticketPrice,
          totalCapacity: resolveNumericUpdate(existing.totalCapacity, data.totalCapacity),
          availableSeats: resolveNumericUpdate(existing.availableSeats, data.availableSeats),
          version: resolveNumericUpdate(existing.version, data.version),
          updatedAt: new Date(),
        };
        events[idx] = updated;
        return { ...updated };
      },
      async delete({ where }: { where: { id: string } }) {
        const idx = events.findIndex((e) => e.id === where.id);
        if (idx === -1) throw makeNotFoundError();
        const [deleted] = events.splice(idx, 1);
        return { ...deleted! };
      },
    },
    booking: {
      async create({
        data,
        include,
      }: {
        data: {
          userId: string;
          eventId: string;
          quantity: number;
          totalPrice: Prisma.Decimal.Value;
          status?: BookingStatus;
        };
        include?: { event?: boolean };
      }) {
        const now = new Date();
        const booking: StoredBooking = {
          id: crypto.randomUUID(),
          userId: data.userId,
          eventId: data.eventId,
          quantity: data.quantity,
          totalPrice: new Prisma.Decimal(data.totalPrice),
          status: data.status ?? BookingStatus.CONFIRMED,
          createdAt: now,
          updatedAt: now,
        };
        bookings.push(booking);
        if (include?.event) {
          const event = events.find((e) => e.id === booking.eventId) ?? null;
          return { ...booking, event: event ? { ...event } : null };
        }
        return { ...booking };
      },
      async findMany({
        where,
        include,
        orderBy,
      }: {
        where?: { userId?: string };
        include?: { event?: boolean };
        orderBy?: { createdAt?: 'asc' | 'desc' };
      } = {}) {
        let result = bookings.filter((b) => (!where?.userId ? true : b.userId === where.userId));
        if (orderBy?.createdAt) {
          const mult = orderBy.createdAt === 'asc' ? 1 : -1;
          result = [...result].sort((a, b) => (a.createdAt.getTime() - b.createdAt.getTime()) * mult);
        }
        return result.map((b) => {
          if (include?.event) {
            const event = events.find((e) => e.id === b.eventId) ?? null;
            return { ...b, event: event ? { ...event } : null };
          }
          return { ...b };
        });
      },
      async findUnique({
        where,
        include,
      }: {
        where: { id: string };
        include?: { event?: boolean };
      }) {
        const booking = bookings.find((b) => b.id === where.id);
        if (!booking) return null;
        if (include?.event) {
          const event = events.find((e) => e.id === booking.eventId) ?? null;
          return { ...booking, event: event ? { ...event } : null };
        }
        return { ...booking };
      },
      async update({
        where,
        data,
        include,
      }: {
        where: { id: string };
        data: { status?: BookingStatus };
        include?: { event?: boolean };
      }) {
        const idx = bookings.findIndex((b) => b.id === where.id);
        if (idx === -1) throw makeNotFoundError();
        const existing = bookings[idx]!;
        const updated: StoredBooking = {
          ...existing,
          status: data.status ?? existing.status,
          updatedAt: new Date(),
        };
        bookings[idx] = updated;
        if (include?.event) {
          const event = events.find((e) => e.id === updated.eventId) ?? null;
          return { ...updated, event: event ? { ...event } : null };
        }
        return { ...updated };
      },
    },
  };

  return client;
}

function filterEvents(list: StoredEvent[], where?: Record<string, unknown>): StoredEvent[] {
  if (!where) return list;

  return list.filter((event) => {
    if (Array.isArray(where.OR)) {
      const orMatch = where.OR.some((clause) => matchesClause(event, clause as Record<string, unknown>));
      if (!orMatch) return false;
    }

    if (Array.isArray(where.AND)) {
      const andMatch = where.AND.every((clause) =>
        filterEvents([event], clause as Record<string, unknown>).length === 1
      );
      if (!andMatch) return false;
    }

    return matchesClause(event, where);
  });
}

function matchesClause(event: StoredEvent, clause: Record<string, unknown>): boolean {
  for (const [key, condition] of Object.entries(clause)) {
    if (key === 'OR' || key === 'AND' || condition === undefined) continue;

    if (key === 'category' && condition && typeof condition === 'object' && 'equals' in condition) {
      const target = String((condition as { equals: string }).equals).toLowerCase();
      if (event.category.toLowerCase() !== target) return false;
      continue;
    }

    if ((key === 'name' || key === 'venue') && condition && typeof condition === 'object' && 'contains' in condition) {
      const needle = String((condition as { contains: string }).contains).toLowerCase();
      const hay = event[key].toLowerCase();
      if (!hay.includes(needle)) return false;
      continue;
    }

    if (key === 'eventDate' && condition && typeof condition === 'object') {
      const c = condition as { gte?: Date; lte?: Date; gt?: Date; lt?: Date };
      const t = event.eventDate.getTime();
      if (c.gte && t < new Date(c.gte).getTime()) return false;
      if (c.gt && t <= new Date(c.gt).getTime()) return false;
      if (c.lte && t > new Date(c.lte).getTime()) return false;
      if (c.lt && t >= new Date(c.lt).getTime()) return false;
      continue;
    }

    if (key === 'ticketPrice' && condition && typeof condition === 'object') {
      const c = condition as { gte?: number; lte?: number };
      const price = Number(event.ticketPrice);
      if (c.gte !== undefined && price < Number(c.gte)) return false;
      if (c.lte !== undefined && price > Number(c.lte)) return false;
      continue;
    }
  }
  return true;
}

function compareEvents(a: StoredEvent, b: StoredEvent, field: string, dir: 'asc' | 'desc'): number {
  const mult = dir === 'asc' ? 1 : -1;
  switch (field) {
    case 'eventDate':
      return (a.eventDate.getTime() - b.eventDate.getTime()) * mult;
    case 'createdAt':
      return (a.createdAt.getTime() - b.createdAt.getTime()) * mult;
    case 'ticketPrice':
      return (Number(a.ticketPrice) - Number(b.ticketPrice)) * mult;
    case 'name':
      return a.name.localeCompare(b.name) * mult;
    default:
      return 0;
  }
}
