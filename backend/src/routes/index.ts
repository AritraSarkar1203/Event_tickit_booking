import { Router } from 'express';
import { authRouter } from './auth.routes.js';
import { bookingRouter } from './booking.routes.js';
import { eventRouter } from './event.routes.js';
import { healthRouter } from './health.routes.js';

export const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/events', eventRouter);
apiRouter.use('/bookings', bookingRouter);
