import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL is required to seed the database.');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const permissionDefinitions = [
  ['users.read', 'Read user accounts'],
  ['users.manage', 'Manage user accounts'],
  ['roles.read', 'Read roles'],
  ['roles.manage', 'Manage roles'],
  ['permissions.read', 'Read permissions'],
  ['products.read', 'Read products'],
  ['products.manage', 'Manage products'],
  ['orders.read', 'Read orders'],
  ['orders.manage', 'Manage orders'],
  ['bookings.read', 'Read bookings'],
  ['bookings.manage', 'Manage bookings'],
  ['payments.read', 'Read payments'],
  ['settings.manage', 'Manage site settings'],
] as const;

async function seedAuthorization(): Promise<void> {
  await prisma.$transaction(async (transaction) => {
    const customer = await transaction.role.upsert({
      where: { name: 'CUSTOMER' },
      update: { description: 'Customer account' },
      create: { name: 'CUSTOMER', description: 'Customer account' },
    });
    const admin = await transaction.role.upsert({
      where: { name: 'ADMIN' },
      update: { description: 'Administrator account' },
      create: { name: 'ADMIN', description: 'Administrator account' },
    });

    const permissions = await Promise.all(
      permissionDefinitions.map(([key, description]) =>
        transaction.permission.upsert({
          where: { key },
          update: { description },
          create: { key, description },
        }),
      ),
    );
    const productRead = permissions.find(({ key }) => key === 'products.read');
    if (!productRead) throw new Error('Required products.read permission is missing.');

    await transaction.rolePermission.deleteMany({
      where: { roleId: customer.id, permissionId: { not: productRead.id } },
    });

    for (const permission of permissions) {
      await transaction.rolePermission.upsert({
        where: {
          roleId_permissionId: {
            roleId: admin.id,
            permissionId: permission.id,
          },
        },
        update: {},
        create: { roleId: admin.id, permissionId: permission.id },
      });
    }

    await transaction.rolePermission.upsert({
      where: {
        roleId_permissionId: {
          roleId: customer.id,
          permissionId: productRead.id,
        },
      },
      update: {},
      create: { roleId: customer.id, permissionId: productRead.id },
    });
  });
}

async function seed(): Promise<void> {
  await seedAuthorization();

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
