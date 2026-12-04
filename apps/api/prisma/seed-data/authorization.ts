import type { PrismaClient } from '../../src/generated/prisma/client.js';

export const permissionDefinitions = [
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

const adminPermissionKeys = new Set([
  'dashboard.read',
  'users.read',
  'users.manage',
  'destinations.read',
  'destinations.manage',
  'suppliers.read',
  'suppliers.manage',
  'products.read',
  'products.manage',
  'products.publish',
  'products.archive',
  'orders.read',
  'orders.manage',
  'orders.status.manage',
  'orders.notes.manage',
  'orders.cancellations.read',
  'orders.cancellations.decide',
  'bookings.read',
  'bookings.manage',
  'payments.read',
  'settings.manage',
]);

export async function seedAuthorization(prisma: PrismaClient): Promise<void> {
  const roleDefinitions = [
    { name: 'CUSTOMER', description: 'Customer account', permissionKeys: ['products.read'] },
    {
      name: 'ADMIN',
      description: 'Development administrator with configured operational permissions',
      permissionKeys: [...adminPermissionKeys],
    },
    {
      name: 'SUPER_ADMIN',
      description: 'Super administrator with every configured permission',
      permissionKeys: permissionDefinitions.map(([key]) => key),
    },
  ] as const;

  await prisma.$transaction(async (transaction) => {
    const permissions = await Promise.all(
      permissionDefinitions.map(([key, description]) =>
        transaction.permission.upsert({
          where: { key },
          update: { description },
          create: { key, description },
        }),
      ),
    );
    const permissionIdByKey = new Map(permissions.map(({ id, key }) => [key, id]));

    for (const definition of roleDefinitions) {
      const role = await transaction.role.upsert({
        where: { name: definition.name },
        update: { description: definition.description },
        create: { name: definition.name, description: definition.description },
      });
      await transaction.rolePermission.deleteMany({ where: { roleId: role.id } });
      const permissionIds = definition.permissionKeys.map((key) => {
        const permissionId = permissionIdByKey.get(key);
        if (!permissionId) throw new Error(`Missing permission definition: ${key}`);
        return permissionId;
      });
      await transaction.rolePermission.createMany({
        data: permissionIds.map((permissionId) => ({ roleId: role.id, permissionId })),
        skipDuplicates: true,
      });
    }
  });
}
