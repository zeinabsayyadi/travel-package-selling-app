import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { Prisma } from '../src/generated/prisma/client.js';
import { PrismaService } from '../src/database/prisma.service.js';

const prisma = new PrismaService();

after(async () => {
  await prisma.$disconnect();
});

test('database stores package money as a JavaScript bigint', async () => {
  const demoPackage = await prisma.travelPackage.findUnique({
    where: {
      providerId_slug: {
        providerId: (
          await prisma.provider.findUniqueOrThrow({
            where: { slug: 'demo-provider' },
            select: { id: true },
          })
        ).id,
        slug: 'demo-yazd-walk',
      },
    },
    select: { priceAmount: true, currencyCode: true },
  });

  assert.ok(demoPackage);
  assert.equal(typeof demoPackage.priceAmount, 'bigint');
  assert.equal(demoPackage.currencyCode.trim(), 'TOM');
});

test('database rejects package durations below one day', async () => {
  const provider = await prisma.provider.findUniqueOrThrow({
    where: { slug: 'demo-provider' },
    select: { id: true },
  });

  await assert.rejects(
    prisma.travelPackage.create({
      data: {
        providerId: provider.id,
        title: 'Invalid integration test record',
        slug: 'invalid-duration-integration-test',
        durationDays: 0,
        priceAmount: 0n,
        currencyCode: 'TOM',
      },
    }),
  );
});

test('database prevents purchased order item snapshots from changing', async () => {
  await assert.rejects(
    prisma.$transaction(async (transaction) => {
      const user = await transaction.user.create({
        data: { fullName: 'Temporary integration record' },
      });
      const order = await transaction.order.create({
        data: {
          userId: user.id,
          totalAmount: 12500n,
          currencyCode: 'TOM',
        },
      });
      const item = await transaction.orderItem.create({
        data: {
          orderId: order.id,
          productType: 'ACTIVITY',
          productTitleSnapshot: 'Purchased snapshot',
          productSnapshot: { title: 'Purchased snapshot' },
          quantity: 1,
          unitPriceAmount: 12500n,
          supplierCostAmount: 5000n,
          supplierCostCurrencyCode: 'USD',
          lineTotalAmount: 12500n,
          currencyCode: 'TOM',
        },
      });

      await transaction.orderItem.update({
        where: { id: item.id },
        data: { productTitleSnapshot: 'Changed snapshot' },
      });
    }),
  );
});

test('checkout idempotency is unique per customer and safely rolls duplicate inserts back', async () => {
  await assert.rejects(
    prisma.$transaction(async (transaction) => {
      const firstUser = await transaction.user.create({
        data: { fullName: 'Temporary checkout idempotency user one' },
      });
      const secondUser = await transaction.user.create({
        data: { fullName: 'Temporary checkout idempotency user two' },
      });
      const firstOrder = await transaction.order.create({
        data: { userId: firstUser.id, totalAmount: 100n, currencyCode: 'TOM' },
      });
      const secondOrder = await transaction.order.create({
        data: { userId: secondUser.id, totalAmount: 100n, currencyCode: 'TOM' },
      });
      const duplicateOrder = await transaction.order.create({
        data: { userId: firstUser.id, totalAmount: 100n, currencyCode: 'TOM' },
      });
      const idempotencyKey = 'integration-checkout-key';
      const requestHash = 'a'.repeat(64);

      await transaction.checkoutRequest.create({
        data: {
          userId: firstUser.id,
          orderId: firstOrder.id,
          idempotencyKey,
          requestHash,
        },
      });
      await transaction.checkoutRequest.create({
        data: {
          userId: secondUser.id,
          orderId: secondOrder.id,
          idempotencyKey,
          requestHash,
        },
      });
      await transaction.checkoutRequest.create({
        data: {
          userId: firstUser.id,
          orderId: duplicateOrder.id,
          idempotencyKey,
          requestHash,
        },
      });
    }),
    (error: unknown) =>
      error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002',
  );
});
