import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { NotFoundException } from '@nestjs/common';
import test from 'node:test';
import { BookingService } from '../src/bookings/booking.service.js';
import { CheckoutService } from '../src/checkout/checkout.service.js';
import { PrismaService } from '../src/database/prisma.service.js';

const customerId = randomUUID();
const otherCustomerId = randomUUID();
const orderId = randomUUID();
const itemId = randomUUID();
const secondItemId = randomUUID();
const hiddenSupplierId = randomUUID();

function orderFixture(userId = customerId) {
  return {
    id: orderId,
    status: 'PENDING',
    totalAmount: 18_014_398_509_481_990n,
    currencyCode: 'TOM',
    createdAt: new Date('2026-12-01T10:00:00Z'),
    items: [
      {
        id: itemId,
        productType: 'TRIP_PACKAGE',
        productTitleSnapshot: 'بستهٔ کویر',
        productSnapshot: {
          type: 'TRIP_PACKAGE',
          title: 'بستهٔ تاریخی',
          slug: 'historic-trip',
          description: 'توضیحات خریداری‌شده',
          provider: { id: hiddenSupplierId, displayName: 'نام خصوصی تأمین‌کننده' },
          images: [{ imageUrl: 'https://images.example.test/trip.jpg', altText: 'کویر' }],
          destinations: [{ id: randomUUID(), name: 'یزد', slug: 'yazd' }],
          tripPackage: {
            durationDays: 2,
            includedServices: ['اقامت'],
            excludedServices: [],
            itinerary: [{ dayNumber: 1, title: 'بازدید', description: null }],
            components: [
              {
                componentType: 'ACCOMMODATION',
                title: 'اقامتگاه',
                description: null,
                position: 1,
                quantity: 1,
                isIncluded: true,
                sellingAmount: '9007199254740995',
                sellingCurrencyCode: 'TOM',
                provider: { id: hiddenSupplierId, displayName: 'نام خصوصی دیگر' },
              },
            ],
          },
          flight: null,
        },
        quantity: 2,
        unitPriceAmount: 9_007_199_254_740_995n,
        currencyCode: 'TOM',
        lineTotalAmount: 18_014_398_509_481_990n,
        bookings: [
          {
            id: randomUUID(),
            status: 'CONFIRMED',
            guestCount: 2,
            serviceSnapshot: { components: [{ title: 'اقامتگاه' }] },
          },
          {
            id: randomUUID(),
            status: 'PENDING',
            guestCount: 2,
            serviceSnapshot: { components: [{ title: 'حمل‌ونقل' }] },
          },
        ],
      },
      {
        id: secondItemId,
        productType: 'FLIGHT',
        productTitleSnapshot: 'پرواز یزد',
        productSnapshot: {
          type: 'FLIGHT',
          title: 'پرواز یزد',
          slug: 'yazd-flight',
          description: null,
          provider: { id: hiddenSupplierId, displayName: 'تأمین‌کنندهٔ پرواز' },
          images: [],
          destinations: [],
          tripPackage: null,
          flight: {
            airline: 'هواپیمایی نمونه',
            flightNumber: 'AB123',
            originCode: 'THR',
            destinationCode: 'AZD',
            departureAt: '2026-12-12T10:00:00.000Z',
            arrivalAt: '2026-12-12T11:00:00.000Z',
            durationMinutes: 60,
            cabinClass: 'ECONOMY',
            baggageInformation: '۲۰ کیلوگرم',
          },
        },
        quantity: 2,
        unitPriceAmount: 0n,
        currencyCode: 'TOM',
        lineTotalAmount: 0n,
        bookings: [
          {
            id: randomUUID(),
            status: 'REJECTED',
            guestCount: 2,
            serviceSnapshot: { components: [] },
          },
        ],
      },
    ],
    payments: [
      {
        id: randomUUID(),
        status: 'PENDING',
        amount: 18_014_398_509_481_990n,
        currencyCode: 'TOM',
        createdAt: new Date('2026-12-01T10:01:00Z'),
        provider: 'private-provider',
        providerRef: 'private-payment-reference',
      },
    ],
    cancellationRequests: [
      {
        id: randomUUID(),
        status: 'REJECTED',
        reason: 'Travel plan changed',
        requestedAt: new Date('2026-12-01T10:02:00Z'),
        decidedAt: new Date('2026-12-01T10:03:00Z'),
        decisionReason: 'Private administrative reasoning',
      },
    ],
    userId,
  };
}

function serviceWithOrder(fixture: ReturnType<typeof orderFixture> | null) {
  let listArguments: unknown;
  let detailArguments: unknown;
  const prisma = {
    order: {
      findMany: async (args: unknown) => {
        listArguments = args;
        return fixture ? [fixture] : [];
      },
      count: async () => (fixture ? 1 : 0),
      findFirst: async (args: unknown) => {
        detailArguments = args;
        if (!fixture) return null;
        const { where } = args as { where: { id: string; userId: string } };
        return fixture.id === where.id && fixture.userId === where.userId ? fixture : null;
      },
    },
    $transaction: async (operations: Promise<unknown>[]) => Promise.all(operations),
  } as unknown as PrismaService;
  const bookingStatus = {
    toCustomerStatus(status: string) {
      if (status === 'REJECTED' || status === 'FAILED') return 'UNAVAILABLE';
      if (status === 'COMPLETED') return 'CONFIRMED';
      return status;
    },
  } as unknown as BookingService;

  return {
    service: new CheckoutService(prisma, bookingStatus),
    getListArguments: () => listArguments,
    getDetailArguments: () => detailArguments,
  };
}

test('customer order list filters, sorts, paginates, and returns independent progress statuses', async () => {
  const fixture = orderFixture();
  const harness = serviceWithOrder(fixture);
  const result = await harness.service.listCustomerOrders(customerId, {
    page: 2,
    pageSize: 5,
    status: 'PENDING',
  });

  assert.deepEqual(result.pagination, { page: 2, pageSize: 5, total: 1, pageCount: 1 });
  assert.equal(result.data[0]?.bookingProgress, 'MIXED');
  assert.equal(result.data[0]?.paymentStatus, 'PENDING');
  assert.equal(result.data[0]?.totalAmount, fixture.totalAmount.toString());
  assert.equal(result.data[0]?.items.length, 2);
  assert.deepEqual(
    result.data[0]?.items[0]?.bookings.map(({ status }) => status),
    ['MIXED'],
  );
  assert.deepEqual(result.data[0]?.items[0]?.bookings[0]?.serviceLabels, ['اقامتگاه', 'حمل‌ونقل']);
  assert.equal(result.data[0]?.items[1]?.bookings[0]?.status, 'UNAVAILABLE');

  const args = harness.getListArguments() as {
    where: unknown;
    orderBy: unknown;
    skip: number;
    take: number;
  };
  assert.deepEqual(args.where, { userId: customerId, status: 'PENDING' });
  assert.deepEqual(args.orderBy, [{ createdAt: 'desc' }, { id: 'desc' }]);
  assert.equal(args.skip, 5);
  assert.equal(args.take, 5);
});

test('customer order details use immutable snapshots and omit supplier and payment internals', async () => {
  const fixture = orderFixture();
  const harness = serviceWithOrder(fixture);
  const result = await harness.service.getCustomerOrder(customerId, orderId.toUpperCase());
  const serialized = JSON.stringify(result);

  const detailArguments = harness.getDetailArguments() as {
    where: { id: string; userId: string };
    select: {
      payments: { select: Record<string, unknown> };
      items: {
        select: {
          bookings: { select: Record<string, unknown> };
        };
      };
    };
  };
  assert.deepEqual(detailArguments.where, { id: orderId, userId: customerId });
  assert.deepEqual(Object.keys(detailArguments.select.payments.select).sort(), [
    'amount',
    'createdAt',
    'currencyCode',
    'id',
    'status',
  ]);
  assert.deepEqual(Object.keys(detailArguments.select.items.select.bookings.select).sort(), [
    'guestCount',
    'id',
    'serviceSnapshot',
    'status',
  ]);
  assert.equal(result.orderReference, orderId.toUpperCase());
  assert.equal(result.items[0]?.title, 'بستهٔ کویر');
  assert.equal(result.items[0]?.productSnapshot?.title, 'بستهٔ تاریخی');
  assert.equal(result.items[0]?.lineTotalAmount, '18014398509481990');
  assert.equal(
    result.items[0]?.productSnapshot?.tripPackage?.components[0]?.sellingAmount,
    '9007199254740995',
  );
  assert.equal(serialized.includes(hiddenSupplierId), false);
  assert.equal(serialized.includes('نام خصوصی'), false);
  assert.equal(serialized.includes('supplierCost'), false);
  assert.equal(serialized.includes('private-provider'), false);
  assert.equal(serialized.includes('private-payment-reference'), false);
  assert.equal(serialized.includes('Private administrative reasoning'), false);
  assert.equal(serialized.includes('decisionReason'), false);
  assert.equal(serialized.includes('Travel plan changed'), true);
});

test('customer cannot retrieve another customer order or an invalid reference', async () => {
  const fixture = orderFixture();
  const harness = serviceWithOrder(fixture);
  await assert.rejects(
    harness.service.getCustomerOrder(otherCustomerId, orderId),
    NotFoundException,
  );
  await assert.rejects(
    harness.service.getCustomerOrder(customerId, 'not-an-order-reference'),
    NotFoundException,
  );
});
