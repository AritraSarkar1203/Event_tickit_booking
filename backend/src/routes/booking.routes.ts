import { Role } from '@prisma/client';
import { Router } from 'express';
import {
  cancelUserBooking,
  createBooking,
  listAllBookings,
  listMyBookings,
} from '../controllers/booking.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  bookingIdParamsSchema,
  createBookingSchema,
} from '../validators/booking.validator.js';

export const bookingRouter = Router();

bookingRouter.use(authenticate);

bookingRouter.get('/', authorize(Role.ADMIN), asyncHandler(listAllBookings));
bookingRouter.post('/', validate({ body: createBookingSchema }), asyncHandler(createBooking));
bookingRouter.get('/me', asyncHandler(listMyBookings));
bookingRouter.post(
  '/:id/cancel',
  validate({ params: bookingIdParamsSchema }),
  asyncHandler(cancelUserBooking)
);
