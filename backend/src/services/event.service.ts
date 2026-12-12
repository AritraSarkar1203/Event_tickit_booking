import type { Event, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { eventRepository } from '../repositories/event.repository.js';
import type { EventDto, PaginatedEventsDto } from '../types/event.types.js';
import { AppError } from '../utils/AppError.js';
import type {
  CreateEventInput,
  ListEventsQuery,
  UpdateEventInput,
} from '../validators/event.validator.js';

function toEventDto(event: Event): EventDto {
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    eventDate: event.eventDate,
    ticketPrice: Number(event.ticketPrice),
    totalCapacity: event.totalCapacity,
    availableSeats: event.availableSeats,
    createdById: event.createdById,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
  };
}

function buildUpcomingWhereClause(query: ListEventsQuery): Prisma.EventWhereInput {
  const now = new Date();
  let dateLowerBound = now;
  let dateUpperBound: Date | undefined;

  if (query.date) {
    const startOfDay = new Date(query.date);
    startOfDay.setUTCHours(0, 0, 0, 0);
    const endOfDay = new Date(query.date);
    endOfDay.setUTCHours(23, 59, 59, 999);

    if (startOfDay > dateLowerBound) {
      dateLowerBound = startOfDay;
    }
    dateUpperBound = endOfDay;
  }

  if (query.startDate && query.startDate > dateLowerBound) {
    dateLowerBound = query.startDate;
  }

  if (query.endDate) {
    dateUpperBound =
      dateUpperBound && dateUpperBound < query.endDate ? dateUpperBound : query.endDate;
  }

  const where: Prisma.EventWhereInput = {
    eventDate: {
      gte: dateLowerBound,
      ...(dateUpperBound ? { lte: dateUpperBound } : {}),
    },
  };

  if (query.search) {
    where.OR = [
      { name: { contains: query.search, mode: 'insensitive' } },
      { venue: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  if (query.category) {
    where.category = { equals: query.category, mode: 'insensitive' };
  }

  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    where.ticketPrice = {
      ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
      ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}),
    };
  }

  return where;
}

export const eventService = {
  async createEvent(input: CreateEventInput, createdById: string): Promise<EventDto> {
    const existing = await eventRepository.findByEventCode(input.eventCode);
    if (existing) {
      throw AppError.conflict(`Event code '${input.eventCode}' already exists`);
    }

    const created = await eventRepository.create({
      eventCode: input.eventCode,
      name: input.name,
      venue: input.venue,
      category: input.category,
      eventDate: input.eventDate,
      ticketPrice: input.ticketPrice,
      totalCapacity: input.totalCapacity,
      availableSeats: input.totalCapacity,
      createdById,
    });

    return toEventDto(created);
  },

  async listUpcomingEvents(query: ListEventsQuery): Promise<PaginatedEventsDto> {
    const where = buildUpcomingWhereClause(query);
    const skip = (query.page - 1) * query.limit;
    const orderBy: Prisma.EventOrderByWithRelationInput = {
      [query.sortBy]: query.sortOrder,
    };

    const { events, total } = await eventRepository.findUpcomingPaginated({
      where,
      orderBy,
      skip,
      take: query.limit,
    });

    return {
      events: events.map(toEventDto),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  },

  async getEventById(id: string): Promise<EventDto> {
    const event = await eventRepository.findById(id);
    if (!event) {
      throw AppError.notFound('Event not found');
    }
    return toEventDto(event);
  },

  async updateEvent(id: string, input: UpdateEventInput): Promise<EventDto> {
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await eventRepository.findById(id, tx);
      if (!existing) {
        throw AppError.notFound('Event not found');
      }

      if (input.eventCode && input.eventCode !== existing.eventCode) {
        const duplicate = await eventRepository.findByEventCode(input.eventCode, tx);
        if (duplicate) {
          throw AppError.conflict(`Event code '${input.eventCode}' already exists`);
        }
      }

      const updateData: Prisma.EventUpdateInput = {
        ...(input.eventCode !== undefined ? { eventCode: input.eventCode } : {}),
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.venue !== undefined ? { venue: input.venue } : {}),
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.eventDate !== undefined ? { eventDate: input.eventDate } : {}),
        ...(input.ticketPrice !== undefined ? { ticketPrice: input.ticketPrice } : {}),
      };

      if (input.totalCapacity !== undefined) {
        const bookedSeats = existing.totalCapacity - existing.availableSeats;
        if (input.totalCapacity < bookedSeats) {
          throw AppError.badRequest(
            `Cannot reduce total capacity below ${bookedSeats} already allocated seats`,
            undefined,
            'INVALID_CAPACITY'
          );
        }
        updateData.totalCapacity = input.totalCapacity;
        updateData.availableSeats = input.totalCapacity - bookedSeats;
      }

      return eventRepository.updateById(id, updateData, tx);
    });

    return toEventDto(updated);
  },

  async addSeats(id: string, additionalSeats: number): Promise<EventDto> {
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await eventRepository.findById(id, tx);
      if (!existing) {
        throw AppError.notFound('Event not found');
      }

      if (existing.eventDate <= new Date()) {
        throw AppError.badRequest('Cannot add seats to a past event', undefined, 'PAST_EVENT');
      }

      return eventRepository.addSeatsAtomic(id, additionalSeats, tx);
    });

    return toEventDto(updated);
  },

  async deleteEvent(id: string): Promise<void> {
    const existing = await eventRepository.findById(id);
    if (!existing) {
      throw AppError.notFound('Event not found');
    }
    await eventRepository.deleteById(id);
  },
};
