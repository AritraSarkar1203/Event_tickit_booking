import pino from 'pino';
import { env } from './env.js';

export const logger = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : env.LOG_LEVEL,
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'req.body.password',
      'req.body.refreshToken',
      'password',
      'passwordHash',
      'refreshToken',
    ],
    censor: '[REDACTED]',
  },
  base: {
    service: 'event-ticket-booking-api',
    env: env.NODE_ENV,
  },
});
