import bcrypt from 'bcrypt';
import { PrismaClient, Role } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  const name = process.env.SEED_ADMIN_NAME?.trim() || 'System Admin';
  const saltRounds = Number(process.env.BCRYPT_SALT_ROUNDS || 12);

  if (!email || !password || password.startsWith('CHANGE_ME')) {
    throw new Error(
      'Set valid SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD in .env before running prisma:seed.'
    );
  }

  const passwordHash = await bcrypt.hash(password, saltRounds);

  const admin = await prisma.user.upsert({
    where: { email },
    update: { name, passwordHash, role: Role.ADMIN },
    create: {
      name,
      email,
      passwordHash,
      role: Role.ADMIN,
    },
    select: { id: true, name: true, email: true, role: true },
  });

  console.info('Seeded admin user:', admin);
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
