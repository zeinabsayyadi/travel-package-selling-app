import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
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
            where: { slug: 'demo-market-tours' },
            select: { id: true },
          })
        ).id,
        slug: 'demo-package-tehran-yazd',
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
    where: { slug: 'demo-market-tours' },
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

test('database allows supplier-level partial bookings and prevents duplicates per order item', async () => {
  const providerIds = [randomUUID(), randomUUID()];
  const orderItemId = randomUUID();
  await assert.rejects(
    prisma.$transaction(async (transaction) => {
      const user = await transaction.user.create({
        data: { fullName: 'Temporary booking lifecycle user' },
      });
      const providers = await Promise.all(
        providerIds.map((id) =>
          transaction.provider.create({
            data: {
              id,
              displayName: `Temporary booking supplier ${id}`,
              slug: `temporary-booking-${id}`,
              status: 'ACTIVE',
            },
          }),
        ),
      );
      const order = await transaction.order.create({
        data: { userId: user.id, totalAmount: 500n, currencyCode: 'TOM' },
      });
      const item = await transaction.orderItem.create({
        data: {
          id: orderItemId,
          orderId: order.id,
          productType: 'TRIP_PACKAGE',
          productTitleSnapshot: 'Temporary split booking',
          productSnapshot: { title: 'Temporary split booking' },
          quantity: 2,
          unitPriceAmount: 250n,
          lineTotalAmount: 500n,
          currencyCode: 'TOM',
        },
      });

      for (const provider of providers) {
        await transaction.booking.create({
          data: {
            userId: user.id,
            orderId: order.id,
            orderItemId: item.id,
            providerId: provider.id,
            supplierKey: provider.id,
            guestCount: item.quantity,
            serviceSnapshot: { supplierId: provider.id },
          },
        });
      }
      await transaction.bookingEvent.create({
        data: {
          bookingId: (
            await transaction.booking.findFirstOrThrow({
              where: { orderItemId: item.id, providerId: providers[0]!.id },
              select: { id: true },
            })
          ).id,
          actorUserId: user.id,
          type: 'STATUS_CHANGED',
          previousStatus: 'PENDING',
          newStatus: 'SUPPLIER_CONTACTED',
        },
      });

      await transaction.booking.create({
        data: {
          userId: user.id,
          orderId: order.id,
          orderItemId: item.id,
          providerId: providers[0]!.id,
          supplierKey: providers[0]!.id,
          guestCount: item.quantity,
          serviceSnapshot: { supplierId: providers[0]!.id },
        },
      });
    }),
    (error: unknown) =>
      error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002',
  );
});

test('database enforces cancellation uniqueness, decision integrity, and audited staff attribution', async () => {
  await assert.rejects(
    prisma.$transaction(async (transaction) => {
      const requester = await transaction.user.create({
        data: { fullName: 'Temporary cancellation requester' },
      });
      const order = await transaction.order.create({
        data: { userId: requester.id, totalAmount: 100n, currencyCode: 'TOM' },
      });
      const request = {
        orderId: order.id,
        requesterUserId: requester.id,
        reason: 'Temporary integration cancellation reason',
      };
      await transaction.cancellationRequest.create({ data: request });
      await transaction.cancellationRequest.create({ data: request });
    }),
    (error: unknown) =>
      error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002',
  );

  await assert.rejects(
    prisma.$transaction(async (transaction) => {
      const requester = await transaction.user.create({
        data: { fullName: 'Temporary invalid cancellation requester' },
      });
      const order = await transaction.order.create({
        data: { userId: requester.id, totalAmount: 100n, currencyCode: 'TOM' },
      });
      await transaction.cancellationRequest.create({
        data: {
          orderId: order.id,
          requesterUserId: requester.id,
          status: 'APPROVED',
          reason: 'Invalid decision record',
        },
      });
    }),
  );

  const rollbackError = new Error('Rollback cancellation audit fixture');
  await assert.rejects(
    prisma.$transaction(async (transaction) => {
      const requester = await transaction.user.create({
        data: { fullName: 'Temporary audited cancellation requester' },
      });
      const administrator = await transaction.user.create({
        data: { fullName: 'Temporary cancellation administrator' },
      });
      const order = await transaction.order.create({
        data: { userId: requester.id, totalAmount: 100n, currencyCode: 'TOM' },
      });
      const request = await transaction.cancellationRequest.create({
        data: {
          orderId: order.id,
          requesterUserId: requester.id,
          reason: 'Temporary valid cancellation reason',
        },
      });
      const decidedAt = new Date();
      await transaction.cancellationRequest.update({
        where: { id: request.id },
        data: {
          status: 'APPROVED',
          decisionReason: 'Temporary administrative decision',
          decidedByUserId: administrator.id,
          decidedAt,
        },
      });
      await transaction.orderEvent.create({
        data: {
          orderId: order.id,
          actorUserId: administrator.id,
          cancellationRequestId: request.id,
          type: 'CANCELLATION_DECIDED',
          note: 'Temporary administrative decision',
        },
      });

      const persisted = await transaction.cancellationRequest.findUniqueOrThrow({
        where: { id: request.id },
        select: { status: true, decidedByUserId: true, decidedAt: true },
      });
      assert.equal(persisted.status, 'APPROVED');
      assert.equal(persisted.decidedByUserId, administrator.id);
      assert.equal(persisted.decidedAt?.toISOString(), decidedAt.toISOString());
      assert.equal(
        await transaction.orderEvent.count({
          where: {
            orderId: order.id,
            actorUserId: administrator.id,
            cancellationRequestId: request.id,
            type: 'CANCELLATION_DECIDED',
          },
        }),
        1,
      );
      throw rollbackError;
    }),
    (error: unknown) => error === rollbackError,
  );
});
