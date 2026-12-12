import { Role, type User } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { refreshTokenRepository } from '../repositories/refreshToken.repository.js';
import { userRepository } from '../repositories/user.repository.js';
import type { AuthResponseDto, AuthUserDto, TokenPair } from '../types/auth.types.js';
import { AppError } from '../utils/AppError.js';
import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/jwt.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import type { LoginInput, RegisterInput } from '../validators/auth.validator.js';

function toAuthUserDto(user: User): AuthUserDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

async function issueSessionTokens(user: User): Promise<TokenPair> {
  const accessToken = signAccessToken({
    sub: user.id,
    email: user.email,
    role: user.role,
  });

  const { token: refreshToken, expiresAt } = signRefreshToken({
    sub: user.id,
    email: user.email,
    role: user.role,
  });

  await refreshTokenRepository.create({
    tokenHash: hashToken(refreshToken),
    userId: user.id,
    expiresAt,
  });

  return { accessToken, refreshToken };
}

export const authService = {
  async register(input: RegisterInput): Promise<AuthResponseDto> {
    const existing = await userRepository.findByEmail(input.email);
    if (existing) {
      throw AppError.conflict('An account with this email already exists');
    }

    const passwordHash = await hashPassword(input.password);
    const user = await userRepository.create({
      name: input.name,
      email: input.email,
      passwordHash,
      role: Role.USER,
    });

    const tokens = await issueSessionTokens(user);
    return {
      user: toAuthUserDto(user),
      ...tokens,
    };
  },

  async login(input: LoginInput): Promise<AuthResponseDto> {
    const user = await userRepository.findByEmail(input.email);
    if (!user) {
      throw AppError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const isValid = await verifyPassword(input.password, user.passwordHash);
    if (!isValid) {
      throw AppError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const tokens = await issueSessionTokens(user);
    return {
      user: toAuthUserDto(user),
      ...tokens,
    };
  },

  async refresh(refreshToken: string): Promise<AuthResponseDto> {
    verifyRefreshToken(refreshToken);

    const tokenHash = hashToken(refreshToken);
    const storedToken = await refreshTokenRepository.findByTokenHash(tokenHash);

    if (!storedToken || !storedToken.user) {
      throw AppError.unauthorized('Invalid refresh token', 'INVALID_TOKEN');
    }

    if (storedToken.revokedAt !== null) {
      // Defensive rotation check: revoke remaining active sessions if reuse is detected
      await refreshTokenRepository.revokeAllForUser(storedToken.userId);
      throw AppError.unauthorized('Refresh token has been revoked', 'TOKEN_REVOKED');
    }

    if (storedToken.expiresAt <= new Date()) {
      throw AppError.unauthorized('Refresh token has expired', 'TOKEN_EXPIRED');
    }

    const user = storedToken.user;
    const accessToken = signAccessToken({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    const nextRefresh = signRefreshToken({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    await prisma.$transaction(async (tx) => {
      await refreshTokenRepository.revokeById(storedToken.id, tx);
      await refreshTokenRepository.create(
        {
          tokenHash: hashToken(nextRefresh.token),
          userId: user.id,
          expiresAt: nextRefresh.expiresAt,
        },
        tx
      );
    });

    return {
      user: toAuthUserDto(user),
      accessToken,
      refreshToken: nextRefresh.token,
    };
  },

  async logout(refreshToken: string): Promise<void> {
    await refreshTokenRepository.revokeByTokenHash(hashToken(refreshToken));
  },

  async getCurrentUser(userId: string): Promise<AuthUserDto> {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw AppError.unauthorized('User account no longer exists');
    }
    return toAuthUserDto(user);
  },
};
