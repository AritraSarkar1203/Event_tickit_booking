import type { Event, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';

type DbClient = Prisma.TransactionClient | typeof prisma;

export interface EventCreateData {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  eventDate: Date;
  ticketPrice: number;
  totalCapacity: number;
  availableSeats: number;
  createdById?: string;
}

export const eventRepository = {
  create(data: EventCreateData, client: DbClient = prisma): Promise<Event> {
    return client.event.create({ data });
  },

  findById(id: string, client: DbClient = prisma): Promise<Event | null> {
    return client.event.findUnique({ where: { id } });
  },

  findByEventCode(eventCode: string, client: DbClient = prisma): Promise<Event | null> {
    return client.event.findUnique({ where: { eventCode } });
  },

  async findUpcomingPaginated(params: {
    where: Prisma.EventWhereInput;
    orderBy: Prisma.EventOrderByWithRelationInput;
    skip: number;
    take: number;
  }): Promise<{ events: Event[]; total: number }> {
    const [events, total] = await Promise.all([
      prisma.event.findMany({
        where: params.where,
        orderBy: params.orderBy,
        skip: params.skip,
        take: params.take,
      }),
      prisma.event.count({ where: params.where }),
    ]);
    return { events, total };
  },

  updateById(
    id: string,
    data: Prisma.EventUpdateInput,
    client: DbClient = prisma
  ): Promise<Event> {
    return client.event.update({
      where: { id },
      data,
    });
  },

  addSeatsAtomic(id: string, additionalSeats: number, client: DbClient = prisma): Promise<Event> {
    return client.event.update({
      where: { id },
      data: {
        totalCapacity: { increment: additionalSeats },
        availableSeats: { increment: additionalSeats },
      },
    });
  },

  deleteById(id: string, client: DbClient = prisma): Promise<Event> {
    return client.event.delete({ where: { id } });
  },
};
