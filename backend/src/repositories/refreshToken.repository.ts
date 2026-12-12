import type { Prisma, RefreshToken, User } from '@prisma/client';
import { prisma } from '../config/prisma.js';

type DbClient = Prisma.TransactionClient | typeof prisma;

export type RefreshTokenWithUser = RefreshToken & { user: User | null };

export const refreshTokenRepository = {
  create(
    data: { tokenHash: string; userId: string; expiresAt: Date },
    client: DbClient = prisma
  ): Promise<RefreshToken> {
    return client.refreshToken.create({ data });
  },

  findByTokenHash(tokenHash: string): Promise<RefreshTokenWithUser | null> {
    return prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    }) as Promise<RefreshTokenWithUser | null>;
  },

  revokeById(id: string, client: DbClient = prisma): Promise<RefreshToken> {
    return client.refreshToken.update({
      where: { id },
      data: { revokedAt: new Date() },
    });
  },

  revokeByTokenHash(tokenHash: string, client: DbClient = prisma): Promise<{ count: number }> {
    return client.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },

  revokeAllForUser(userId: string, client: DbClient = prisma): Promise<{ count: number }> {
    return client.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },
};
