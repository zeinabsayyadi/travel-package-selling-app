import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL is required to seed the database.');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

async function seed(): Promise<void> {
  const provider = await prisma.provider.upsert({
    where: { slug: 'demo-provider' },
    update: {
      displayName: 'ارائه‌دهندهٔ نمونه',
      status: 'PENDING',
    },
    create: {
      displayName: 'ارائه‌دهندهٔ نمونه',
      slug: 'demo-provider',
      status: 'PENDING',
    },
  });

  const destination = await prisma.destination.upsert({
    where: { slug: 'demo-yazd' },
    update: {
      name: 'یزد (نمونه)',
      province: 'یزد',
      description: 'دادهٔ نمایشی برای بررسی ارتباط‌های پایگاه داده.',
    },
    create: {
      name: 'یزد (نمونه)',
      slug: 'demo-yazd',
      province: 'یزد',
      description: 'دادهٔ نمایشی برای بررسی ارتباط‌های پایگاه داده.',
    },
  });

  await prisma.travelPackage.upsert({
    where: {
      providerId_slug: {
        providerId: provider.id,
        slug: 'demo-yazd-walk',
      },
    },
    update: {
      title: 'گشت نمایشی یزد',
      status: 'DRAFT',
    },
    create: {
      providerId: provider.id,
      title: 'گشت نمایشی یزد',
      slug: 'demo-yazd-walk',
      description: 'بستهٔ نمایشی؛ برای فروش یا رزرو واقعی نیست.',
      durationDays: 1,
      priceAmount: 0n,
      currencyCode: 'TOM',
      status: 'DRAFT',
      destinations: {
        create: {
          destinationId: destination.id,
          position: 1,
        },
      },
      itinerary: {
        create: {
          dayNumber: 1,
          title: 'روز نمونه',
          description: 'این برنامه فقط برای آزمایش seed و ارتباط‌های schema است.',
        },
      },
    },
  });
}

try {
  await seed();
  console.info('Database seed completed with idempotent demo records.');
} finally {
  await prisma.$disconnect();
}
