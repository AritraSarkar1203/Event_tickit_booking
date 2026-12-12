import { z } from 'zod';

const futureDateSchema = z.coerce
  .date({ invalid_type_error: 'Invalid event date' })
  .refine((date) => date.getTime() > Date.now(), {
    message: 'Event date must be in the future',
  });

const eventCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(3, 'Event code must be at least 3 characters')
  .max(64, 'Event code must be at most 64 characters')
  .regex(/^[A-Z0-9_-]+$/, 'Event code may only contain letters, numbers, hyphens, and underscores');

export const eventIdParamsSchema = z.object({
  id: z.string().uuid('Invalid event ID format'),
});

export const createEventSchema = z.object({
  eventCode: eventCodeSchema,
  name: z.string().trim().min(2, 'Event name must be at least 2 characters').max(200),
  venue: z.string().trim().min(2, 'Venue must be at least 2 characters').max(200),
  category: z.string().trim().min(2, 'Category must be at least 2 characters').max(80),
  eventDate: futureDateSchema,
  ticketPrice: z.coerce
    .number({ invalid_type_error: 'Ticket price must be a number' })
    .positive('Ticket price must be greater than 0')
    .max(1_000_000, 'Ticket price exceeds maximum limit'),
  totalCapacity: z.coerce
    .number({ invalid_type_error: 'Total capacity must be an integer' })
    .int('Total capacity must be a whole number')
    .min(1, 'Total capacity must be at least 1')
    .max(1_000_000, 'Total capacity exceeds maximum limit'),
});

export const updateEventSchema = z
  .object({
    eventCode: eventCodeSchema.optional(),
    name: z.string().trim().min(2).max(200).optional(),
    venue: z.string().trim().min(2).max(200).optional(),
    category: z.string().trim().min(2).max(80).optional(),
    eventDate: futureDateSchema.optional(),
    ticketPrice: z.coerce.number().positive('Ticket price must be greater than 0').max(1_000_000).optional(),
    totalCapacity: z.coerce.number().int().min(1, 'Total capacity must be at least 1').max(1_000_000).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update',
  });

export const addSeatsSchema = z.object({
  additionalSeats: z.coerce
    .number({ invalid_type_error: 'additionalSeats must be an integer' })
    .int('additionalSeats must be a whole number')
    .min(1, 'additionalSeats must be at least 1')
    .max(100_000, 'additionalSeats exceeds maximum batch limit'),
});

export const listEventsQuerySchema = z
  .object({
    search: z.string().trim().max(200).optional(),
    category: z.string().trim().max(80).optional(),
    date: z.coerce.date().optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
    minPrice: z.coerce.number().nonnegative().optional(),
    maxPrice: z.coerce.number().nonnegative().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    sortBy: z.enum(['eventDate', 'ticketPrice', 'name', 'createdAt']).default('eventDate'),
    sortOrder: z.enum(['asc', 'desc']).default('asc'),
  })
  .refine(
    (q) => q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice,
    { message: 'minPrice cannot be greater than maxPrice', path: ['minPrice'] }
  )
  .refine(
    (q) => q.startDate === undefined || q.endDate === undefined || q.startDate <= q.endDate,
    { message: 'startDate cannot be after endDate', path: ['startDate'] }
  );

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>;
