import { Role } from '@prisma/client';
import { Router } from 'express';
import {
  addSeats,
  createEvent,
  deleteEvent,
  getEvent,
  listEvents,
  updateEvent,
} from '../controllers/event.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  addSeatsSchema,
  createEventSchema,
  eventIdParamsSchema,
  listEventsQuerySchema,
  updateEventSchema,
} from '../validators/event.validator.js';

export const eventRouter = Router();

eventRouter.get('/', validate({ query: listEventsQuerySchema }), asyncHandler(listEvents));
eventRouter.get('/:id', validate({ params: eventIdParamsSchema }), asyncHandler(getEvent));

eventRouter.post(
  '/',
  authenticate,
  authorize(Role.ADMIN),
  validate({ body: createEventSchema }),
  asyncHandler(createEvent)
);

eventRouter.patch(
  '/:id',
  authenticate,
  authorize(Role.ADMIN),
  validate({ params: eventIdParamsSchema, body: updateEventSchema }),
  asyncHandler(updateEvent)
);

eventRouter.post(
  '/:id/seats',
  authenticate,
  authorize(Role.ADMIN),
  validate({ params: eventIdParamsSchema, body: addSeatsSchema }),
  asyncHandler(addSeats)
);

eventRouter.delete(
  '/:id',
  authenticate,
  authorize(Role.ADMIN),
  validate({ params: eventIdParamsSchema }),
  asyncHandler(deleteEvent)
);
