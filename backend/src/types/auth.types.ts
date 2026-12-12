import type { Role } from '@prisma/client';

export interface AuthUserDto {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: Date;
}

export interface AuthenticatedPrincipal {
  userId: string;
  email: string;
  role: Role;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponseDto extends TokenPair {
  user: AuthUserDto;
}
