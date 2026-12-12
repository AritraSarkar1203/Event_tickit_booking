import { Router } from 'express';
import { getMe, login, logout, refresh, register } from '../controllers/auth.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { authRateLimiter } from '../middlewares/rateLimit.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  loginSchema,
  logoutSchema,
  refreshTokenSchema,
  registerSchema,
} from '../validators/auth.validator.js';

export const authRouter = Router();

authRouter.post('/register', authRateLimiter, validate({ body: registerSchema }), asyncHandler(register));
authRouter.post('/login', authRateLimiter, validate({ body: loginSchema }), asyncHandler(login));
authRouter.post('/refresh', authRateLimiter, validate({ body: refreshTokenSchema }), asyncHandler(refresh));
authRouter.post('/logout', validate({ body: logoutSchema }), asyncHandler(logout));
authRouter.get('/me', authenticate, asyncHandler(getMe));
