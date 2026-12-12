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

  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;

  const sampleEvents = [
    {
      eventCode: 'TECH-SUMMIT-2026',
      name: 'Global Tech & AI Summit',
      venue: 'Grand Convention Center, Hall A',
      category: 'Technology',
      eventDate: new Date(now + 7 * dayMs),
      ticketPrice: 79.0,
      totalCapacity: 150,
      availableSeats: 150,
    },
    {
      eventCode: 'INDIE-FEST-2026',
      name: 'Indie Music & Arts Festival',
      venue: 'Riverside Amphitheater',
      category: 'Music',
      eventDate: new Date(now + 14 * dayMs),
      ticketPrice: 45.0,
      totalCapacity: 200,
      availableSeats: 200,
    },
    {
      eventCode: 'STARTUP-PITCH-2026',
      name: 'Startup Founders Pitch Night',
      venue: 'Innovation Hub Auditorium',
      category: 'Business',
      eventDate: new Date(now + 21 * dayMs),
      ticketPrice: 25.0,
      totalCapacity: 80,
      availableSeats: 80,
    },
    {
      eventCode: 'DESIGN-CONF-2026',
      name: 'Modern UI/UX Design Workshop',
      venue: 'Creative Studio Loft',
      category: 'Design',
      eventDate: new Date(now + 30 * dayMs),
      ticketPrice: 59.5,
      totalCapacity: 40,
      availableSeats: 40,
    },
    {
      eventCode: 'SOLDOUT-GALA-2026',
      name: 'Symphony Orchestra Gala',
      venue: 'City Philharmonic Hall',
      category: 'Music',
      eventDate: new Date(now + 10 * dayMs),
      ticketPrice: 120.0,
      totalCapacity: 50,
      availableSeats: 0,
    },
  ];

  for (const ev of sampleEvents) {
    await prisma.event.upsert({
      where: { eventCode: ev.eventCode },
      update: {},
      create: {
        ...ev,
        createdById: admin.id,
      },
    });
  }

  console.info(`Seeded ${sampleEvents.length} sample events.`);
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
