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
  ['dashboard.read', 'Read administrative dashboard overview'],
  ['users.read', 'Read user accounts'],
  ['users.manage', 'Manage user accounts'],
  ['roles.read', 'Read roles'],
  ['roles.manage', 'Manage roles'],
  ['permissions.read', 'Read permissions'],
  ['destinations.read', 'Read destination records'],
  ['destinations.manage', 'Manage destinations'],
  ['suppliers.read', 'Read supplier records'],
  ['suppliers.manage', 'Manage suppliers'],
  ['products.read', 'Read products'],
  ['products.manage', 'Manage products'],
  ['products.publish', 'Publish and unpublish products'],
  ['products.archive', 'Archive products'],
  ['orders.read', 'Read orders'],
  ['orders.manage', 'Manage orders'],
  ['orders.status.manage', 'Change order statuses'],
  ['orders.notes.manage', 'Read and add internal order notes'],
  ['orders.cancellations.read', 'Review cancellation requests'],
  ['orders.cancellations.decide', 'Approve or reject cancellation requests'],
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
      type: 'TOUR_OPERATOR',
    },
    create: {
      displayName: 'ارائه‌دهندهٔ نمونه',
      slug: 'demo-provider',
      type: 'TOUR_OPERATOR',
      status: 'PENDING',
    },
  });

  const country = await prisma.destination.upsert({
    where: { slug: 'demo-iran' },
    update: {
      name: 'ایران (نمونه)',
      type: 'COUNTRY',
      countryCode: 'IR',
    },
    create: {
      name: 'ایران (نمونه)',
      slug: 'demo-iran',
      type: 'COUNTRY',
      countryCode: 'IR',
      description: 'Destination hierarchy example for development.',
    },
  });

  const destination = await prisma.destination.upsert({
    where: { slug: 'demo-yazd' },
    update: {
      name: 'یزد (نمونه)',
      type: 'CITY',
      countryCode: 'IR',
      province: 'یزد',
      description: 'دادهٔ نمایشی برای بررسی ارتباط‌های پایگاه داده.',
      parentId: country.id,
    },
    create: {
      name: 'یزد (نمونه)',
      slug: 'demo-yazd',
      type: 'CITY',
      countryCode: 'IR',
      province: 'یزد',
      description: 'دادهٔ نمایشی برای بررسی ارتباط‌های پایگاه داده.',
      parentId: country.id,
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
