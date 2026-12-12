import type { Request, Response } from 'express';
import { prisma } from '../config/prisma.js';
import { logger } from '../config/logger.js';

export async function getHealth(_req: Request, res: Response): Promise<void> {
  let database: 'connected' | 'disconnected' = 'connected';

  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch (error) {
    database = 'disconnected';
    logger.warn({ err: error }, 'Database health check failed');
  }

  const healthy = database === 'connected';
  const statusCode = healthy ? 200 : 503;

  res.status(statusCode).json({
    success: healthy,
    data: {
      status: healthy ? 'ok' : 'degraded',
      database,
      uptime: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
}
