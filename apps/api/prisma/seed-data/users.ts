import argon2 from 'argon2';
import type { PrismaClient } from '../../src/generated/prisma/client.js';

interface SeedAccount {
  email: string;
  fullName: string;
  password: string;
  roles: string[];
}

async function seedAccount(prisma: PrismaClient, account: SeedAccount): Promise<void> {
  const passwordHash = await argon2.hash(account.password, { type: argon2.argon2id });
  await prisma.$transaction(async (transaction) => {
    const existing = await transaction.user.findUnique({
      where: { email: account.email },
      select: { fullName: true },
    });
    if (existing && existing.fullName !== account.fullName) {
      throw new Error(`Refusing to overwrite non-demo account ${account.email}.`);
    }
    const user = await transaction.user.upsert({
      where: { email: account.email },
      update: {
        fullName: account.fullName,
        passwordHash,
        status: 'ACTIVE',
      },
      create: {
        email: account.email,
        fullName: account.fullName,
        passwordHash,
        status: 'ACTIVE',
      },
      select: { id: true },
    });
    const roles = await transaction.role.findMany({
      where: { name: { in: account.roles } },
      select: { id: true, name: true },
    });
    if (roles.length !== account.roles.length) {
      throw new Error(`A required role for ${account.email} has not been seeded.`);
    }
    await transaction.userRole.deleteMany({ where: { userId: user.id } });
    await transaction.userRole.createMany({
      data: roles.map(({ id }) => ({ userId: user.id, roleId: id })),
    });
  });
}

export async function seedDevelopmentUsers(
  prisma: PrismaClient,
  environment: NodeJS.ProcessEnv,
): Promise<void> {
  const superAdminPassword = environment.DEV_SUPERADMIN_PASSWORD;
  const adminPassword = environment.DEV_ADMIN_PASSWORD;
  const customerPassword = environment.DEV_CUSTOMER_PASSWORD;
  if (
    !superAdminPassword ||
    !adminPassword ||
    !customerPassword ||
    [superAdminPassword, adminPassword, customerPassword].some((password) => password.length < 12)
  ) {
    throw new Error(
      'All development account passwords must be configured with at least 12 characters.',
    );
  }
  const accounts: SeedAccount[] = [
    {
      email: 'superadmin@example.test',
      fullName: 'مدیر ارشد نمایشی',
      password: superAdminPassword,
      roles: ['SUPER_ADMIN', 'ADMIN'],
    },
    {
      email: 'admin@example.test',
      fullName: 'مدیر نمایشی',
      password: adminPassword,
      roles: ['ADMIN'],
    },
    {
      email: 'customer1@example.test',
      fullName: 'مشتری نمایشی یک',
      password: customerPassword,
      roles: ['CUSTOMER'],
    },
    {
      email: 'customer2@example.test',
      fullName: 'مشتری نمایشی دو',
      password: customerPassword,
      roles: ['CUSTOMER'],
    },
  ];
  for (const account of accounts) await seedAccount(prisma, account);
}

export async function seedProductionSuperAdmin(
  prisma: PrismaClient,
  email: string,
  password: string,
): Promise<void> {
  const existing = await prisma.user.findUnique({
    where: { email },
    select: {
      passwordHash: true,
      roles: { select: { role: { select: { name: true } } } },
    },
  });
  if (existing) {
    if (!existing.passwordHash || !existing.roles.some(({ role }) => role.name === 'SUPER_ADMIN')) {
      throw new Error(
        'Configured production administrator email is already owned by another user.',
      );
    }
    return;
  }

  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  await prisma.user.create({
    data: {
      email,
      fullName: 'System administrator',
      passwordHash,
      status: 'ACTIVE',
      roles: {
        create: [
          { role: { connect: { name: 'SUPER_ADMIN' } } },
          { role: { connect: { name: 'ADMIN' } } },
        ],
      },
    },
  });
}
