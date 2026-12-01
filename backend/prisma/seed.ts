import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  const hashedPassword = await bcrypt.hash('demo123', 12);

  const demoUser = await prisma.user.upsert({
    where: { email: 'demo@sweety.app' },
    update: {},
    create: {
      name: 'Demo User',
      email: 'demo@sweety.app',
      password: hashedPassword,
    },
  });

  console.log('Created demo user:', demoUser.email);

  const readingsData = [
    { date: '2025-01-15', slot: 'MORNING_FASTING', value: 95 },
    { date: '2025-01-15', slot: 'AFTER_BREAKFAST', value: 140 },
    { date: '2025-01-15', slot: 'AFTER_LUNCH', value: 130 },
    { date: '2025-01-15', slot: 'AFTER_DINNER', value: 125 },
    { date: '2025-01-16', slot: 'MORNING_FASTING', value: 90 },
    { date: '2025-01-16', slot: 'AFTER_BREAKFAST', value: 135 },
    { date: '2025-01-16', slot: 'AFTER_LUNCH', value: 128 },
    { date: '2025-01-16', slot: 'AFTER_DINNER', value: 120 },
    { date: '2025-01-20', slot: 'MORNING_FASTING', value: 88 },
    { date: '2025-01-20', slot: 'AFTER_BREAKFAST', value: 142 },
    { date: '2025-01-20', slot: 'AFTER_LUNCH', value: 132 },
    { date: '2025-01-20', slot: 'AFTER_DINNER', value: 118 },
    { date: '2025-01-25', slot: 'MORNING_FASTING', value: 92 },
    { date: '2025-01-25', slot: 'AFTER_BREAKFAST', value: 138 },
    { date: '2025-02-01', slot: 'MORNING_FASTING', value: 94 },
    { date: '2025-02-01', slot: 'AFTER_BREAKFAST', value: 136 },
    { date: '2025-02-01', slot: 'AFTER_LUNCH', value: 129 },
    { date: '2025-02-01', slot: 'AFTER_DINNER', value: 122 },
    { date: '2025-02-10', slot: 'MORNING_FASTING', value: 89 },
    { date: '2025-02-10', slot: 'AFTER_BREAKFAST', value: 141 },
    { date: '2025-02-10', slot: 'AFTER_LUNCH', value: 131 },
    { date: '2025-02-10', slot: 'AFTER_DINNER', value: 119 },
    { date: '2025-02-15', slot: 'MORNING_FASTING', value: 91 },
    { date: '2025-02-15', slot: 'AFTER_BREAKFAST', value: 139 },
    { date: '2025-02-15', slot: 'AFTER_LUNCH', value: 127 },
    { date: '2025-02-15', slot: 'AFTER_DINNER', value: 121 },
    { date: '2025-03-01', slot: 'MORNING_FASTING', value: 93 },
    { date: '2025-03-01', slot: 'AFTER_BREAKFAST', value: 137 },
    { date: '2025-03-01', slot: 'AFTER_LUNCH', value: 130 },
    { date: '2025-03-01', slot: 'AFTER_DINNER', value: 124 },
  ];

  for (const reading of readingsData) {
    await prisma.reading.upsert({
      where: {
        userId_date_slot: {
          userId: demoUser.id,
          date: new Date(reading.date + 'T00:00:00'),
          slot: reading.slot as any,
        },
      },
      update: { value: reading.value },
      create: {
        userId: demoUser.id,
        date: new Date(reading.date + 'T00:00:00'),
        slot: reading.slot as any,
        value: reading.value,
      },
    });
  }

  console.log('Created sample readings');
  console.log('Seeding completed!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });