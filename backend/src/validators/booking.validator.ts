import { z } from 'zod';

export const createBookingSchema = z.object({
  eventId: z.string().uuid('Invalid event ID format'),
  quantity: z
    .number({ invalid_type_error: 'Quantity must be a number' })
    .int('Quantity must be an integer')
    .min(1, 'Quantity must be at least 1'),
});

export const bookingIdParamsSchema = z.object({
  id: z.string().uuid('Invalid booking ID format'),
});
