import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AdminDashboardService } from '../src/admin-dashboard/admin-dashboard.service.js';
import { PrismaService } from '../src/database/prisma.service.js';

test('dashboard overview uses bounded datasets and keeps currency totals exact and separate', async () => {
  const countQueries: Array<{ model: string; where?: unknown }> = [];
  let rawQueryIndex = 0;
  const largeRevenue = 9_007_199_254_740_993_123n;
  const prisma = {
    user: {
      count: async ({ where }: { where: unknown }) => {
        countQueries.push({ model: 'user', where });
        return 12;
      },
      findMany: async ({ take }: { take: number }) => {
        assert.equal(take, 5);
        return [{ id: 'customer-1', fullName: 'Customer One', createdAt: new Date(0) }];
      },
    },
    product: {
      count: async (args?: { where?: unknown }) => {
        const where = args?.where;
        countQueries.push({ model: 'product', where });
        return where ? 2 : 7;
      },
    },
    order: {
      count: async () => 21,
      findMany: async ({ take }: { take: number }) => {
        assert.equal(take, 5);
        return [
          {
            id: 'order-1',
            status: 'PENDING',
            createdAt: new Date(0),
            totalAmount: largeRevenue,
            currencyCode: 'TOM ',
            user: { fullName: 'Customer One' },
            payments: [{ status: 'PENDING' }],
          },
        ];
      },
    },
    booking: {
      count: async ({ where }: { where: unknown }) => {
        assert.deepEqual(where, { status: { in: ['PENDING', 'SUPPLIER_CONTACTED'] } });
        return 3;
      },
    },
    $queryRaw: async () => {
      rawQueryIndex += 1;
      if (rawQueryIndex === 1) {
        return [
          { status: 'PENDING', count: 4 },
          { status: 'SUCCEEDED', count: 8 },
          { status: 'FAILED', count: 2 },
        ];
      }
      return [
        { currencyCode: 'TOM ', amount: largeRevenue },
        { currencyCode: 'USD', amount: 12500n },
      ];
    },
  } as unknown as PrismaService;

  const overview = await new AdminDashboardService(prisma).getOverview();

  assert.deepEqual(overview.stats, {
    customerCount: 12,
    totalProducts: 7,
    publishedProducts: 2,
    draftProducts: 2,
    archivedProducts: 2,
    totalOrders: 21,
    pendingPaymentOrders: 4,
    paidOrders: 8,
    pendingBookingConfirmations: 3,
  });
  assert.deepEqual(overview.revenueByCurrency, [
    { currencyCode: 'TOM', amount: '9007199254740993123' },
    { currencyCode: 'USD', amount: '12500' },
  ]);
  assert.equal(overview.recentOrders[0]?.totalAmount, '9007199254740993123');
  assert.equal(overview.recentOrders[0]?.orderReference, 'ORDER-1');
  assert.deepEqual(countQueries.find(({ model }) => model === 'user')?.where, {
    roles: { some: { role: { name: 'CUSTOMER' } } },
  });
  assert.equal(overview.recentCustomers.length, 1);
  assert.equal('supplierCostAmount' in overview.recentOrders[0]!, false);
});
