import { Router } from 'express';
import {
  cancelUserBooking,
  createBooking,
  listMyBookings,
} from '../controllers/booking.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  bookingIdParamsSchema,
  createBookingSchema,
} from '../validators/booking.validator.js';

export const bookingRouter = Router();

bookingRouter.use(authenticate);

bookingRouter.post('/', validate({ body: createBookingSchema }), asyncHandler(createBooking));
bookingRouter.get('/me', asyncHandler(listMyBookings));
bookingRouter.post(
  '/:id/cancel',
  validate({ params: bookingIdParamsSchema }),
  asyncHandler(cancelUserBooking)
);
