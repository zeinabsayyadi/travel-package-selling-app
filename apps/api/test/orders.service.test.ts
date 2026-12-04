import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { ConflictException, NotFoundException } from '@nestjs/common';
import test from 'node:test';
import type { BookingService } from '../src/bookings/booking.service.js';
import { OrdersService } from '../src/orders/orders.service.js';
import type { PrismaService } from '../src/database/prisma.service.js';

const customerId = randomUUID();
const adminId = randomUUID();
const orderId = randomUUID();
const requestId = randomUUID();
const createdAt = new Date('2026-12-01T10:00:00.000Z');

function makeAdminOrder(status: 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED' = 'PENDING') {
  return {
    id: orderId,
    status,
    totalAmount: 18_014_398_509_481_990n,
    currencyCode: 'TOM',
    createdAt,
    updatedAt: createdAt,
    user: {
      id: customerId,
      fullName: 'Customer Name',
      email: 'customer@example.test',
      phone: '+989121234567',
      createdAt,
    },
    items: [
      {
        id: randomUUID(),
        productType: 'TRIP_PACKAGE',
        productTitleSnapshot: 'Purchased desert package',
        productSnapshot: {
          title: 'Historical product title',
          description: 'Historical description',
          supplierCostAmount: '100',
          supplierCostCurrencyCode: 'USD',
        },
        quantity: 2,
        unitPriceAmount: 9_007_199_254_740_995n,
        currencyCode: 'TOM',
        lineTotalAmount: 18_014_398_509_481_990n,
      },
    ],
    payments: [
      {
        id: randomUUID(),
        status: 'PENDING',
        amount: 18_014_398_509_481_990n,
        currencyCode: 'TOM',
        createdAt,
      },
    ],
    events: [
      {
        id: randomUUID(),
        type: 'STATUS_CHANGED',
        previousStatus: 'PENDING',
        newStatus: 'CONFIRMED',
        createdAt,
        actor: { id: adminId, fullName: 'Admin User' },
        note: 'Private event note should not be returned in order details',
      },
    ],
    cancellationRequests: [
      { id: requestId, status: 'PENDING', requestedAt: createdAt, decidedAt: null },
    ],
  };
}

function cancellationFixture(status: 'PENDING' | 'APPROVED' | 'REJECTED' = 'PENDING') {
  return {
    id: requestId,
    orderId,
    requesterUserId: customerId,
    decidedByUserId: status === 'PENDING' ? null : adminId,
    status,
    reason: 'Travel plan changed',
    decisionReason: status === 'PENDING' ? null : 'Reviewed and documented',
    requestedAt: createdAt,
    decidedAt: status === 'PENDING' ? null : createdAt,
    requester: {
      id: customerId,
      fullName: 'Customer Name',
      email: 'customer@example.test',
      phone: '+989121234567',
    },
    decidedBy: status === 'PENDING' ? null : { id: adminId, fullName: 'Admin User' },
    order: {
      id: orderId,
      status: 'PENDING',
      totalAmount: 18_014_398_509_481_990n,
      currencyCode: 'TOM',
      createdAt,
      user: {
        id: customerId,
        fullName: 'Customer Name',
        email: 'customer@example.test',
        phone: '+989121234567',
      },
    },
  };
}

function createHarness() {
  let orderStatus: 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED' = 'PENDING';
  let itemBookingStatuses: string[] = ['PENDING'];
  let lockMissing = false;
  let approvedRequest = false;
  let requestState: ReturnType<typeof cancellationFixture> | null = null;
  let requestConflict = false;
  const writes: Array<{ table: string; args: unknown }> = [];
  let listArguments: unknown;
  let countArguments: unknown;
  let orderDetailArguments: unknown;
  let notes: Array<{
    id: string;
    note: string;
    createdAt: Date;
    actor: { id: string; fullName: string };
  }> = [];
  const adminOrder = makeAdminOrder();
  const transaction = {
    $queryRaw: async () => (lockMissing ? [] : [{ id: orderId }]),
    order: {
      findUniqueOrThrow: async () => ({
        status: orderStatus,
        items: [
          {
            bookings: itemBookingStatuses.map((status) => ({ status })),
          },
        ],
      }),
      update: async ({ data }: { data: { status: typeof orderStatus } }) => {
        orderStatus = data.status;
        writes.push({ table: 'order.update', args: data });
        return { id: orderId, status: orderStatus };
      },
    },
    orderEvent: {
      create: async ({ data }: { data: unknown }) => {
        writes.push({ table: 'orderEvent.create', args: data });
        return data;
      },
      findMany: async () => notes,
    },
    cancellationRequest: {
      findFirst: async ({ where }: { where: { status: string | { in: string[] } } }) => {
        if (requestConflict) return cancellationFixture('PENDING');
        if (where.status === 'APPROVED' && approvedRequest) return cancellationFixture('APPROVED');
        if (typeof where.status === 'object' && requestState?.status === 'PENDING') {
          return requestState;
        }
        return null;
      },
      create: async ({
        data,
      }: {
        data: { orderId: typeof orderId; requesterUserId: typeof customerId; reason: string };
      }) => {
        requestState = {
          ...cancellationFixture(),
          ...data,
        };
        writes.push({ table: 'cancellationRequest.create', args: data });
        return {
          id: requestId,
          status: 'PENDING',
          reason: data.reason,
          requestedAt: createdAt,
          decidedAt: null,
        };
      },
      findUniqueOrThrow: async () => requestState ?? cancellationFixture(),
      update: async ({ data }: { data: Partial<ReturnType<typeof cancellationFixture>> }) => {
        requestState = { ...cancellationFixture(), ...requestState, ...data };
        writes.push({ table: 'cancellationRequest.update', args: data });
        return requestState;
      },
      findUnique: async () => requestState ?? cancellationFixture('APPROVED'),
      findMany: async (args: unknown) => {
        listArguments = args;
        return [cancellationFixture()];
      },
      count: async ({ where }: { where: unknown }) => {
        countArguments = where;
        return 1;
      },
    },
  };
  const prisma = {
    $transaction: async (operation: unknown) => {
      if (Array.isArray(operation)) return Promise.all(operation as Promise<unknown>[]);
      return (operation as (tx: unknown) => Promise<unknown>)(transaction);
    },
    order: {
      findMany: async (args: unknown) => {
        listArguments = args;
        return [
          {
            id: orderId,
            status: orderStatus,
            totalAmount: 18_014_398_509_481_990n,
            currencyCode: 'TOM',
            createdAt,
            user: {
              id: customerId,
              fullName: 'Customer Name',
              email: 'customer@example.test',
              phone: '+989121234567',
            },
            payments: [{ status: 'PENDING' }],
            bookings: [{ status: 'PENDING' }, { status: 'CONFIRMED' }],
          },
        ];
      },
      count: async ({ where }: { where: unknown }) => {
        countArguments = where;
        return 1;
      },
      findUnique: async (args: unknown) => {
        orderDetailArguments = args;
        return adminOrder;
      },
    },
    cancellationRequest: transaction.cancellationRequest,
    orderEvent: transaction.orderEvent,
  } as unknown as PrismaService;
  const bookings = {
    listOperationalForOrder: async () => [
      {
        id: randomUUID(),
        status: 'PENDING',
        participantCount: 2,
        supplier: { id: randomUUID(), displayName: 'Supplier' },
        item: {
          id: adminOrder.items[0]!.id,
          title: 'Purchased desert package',
          type: 'TRIP_PACKAGE',
        },
        events: [],
      },
    ],
  } as unknown as BookingService;

  return {
    service: new OrdersService(prisma, bookings),
    writes,
    setOrderStatus: (status: typeof orderStatus) => {
      orderStatus = status;
    },
    setItemBookingStatuses: (statuses: string[]) => {
      itemBookingStatuses = statuses;
    },
    setLockMissing: (value: boolean) => {
      lockMissing = value;
    },
    setApprovedRequest: (value: boolean) => {
      approvedRequest = value;
    },
    setRequestState: (value: ReturnType<typeof cancellationFixture> | null) => {
      requestState = value;
    },
    setRequestConflict: (value: boolean) => {
      requestConflict = value;
    },
    setNotes: (value: typeof notes) => {
      notes = value;
    },
    getListArguments: () => listArguments,
    getCountArguments: () => countArguments,
    getOrderDetailArguments: () => orderDetailArguments,
  };
}

test('admin order list applies search, filters, database pagination, and exact sorting', async () => {
  const harness = createHarness();
  const result = await harness.service.listForAdmin({
    page: 2,
    pageSize: 10,
    search: 'Customer Name',
    status: 'PENDING',
    paymentStatus: 'SUCCEEDED',
    createdFrom: '2026-12-01T00:00:00.000Z',
    createdTo: '2026-12-02T00:00:00.000Z',
    sortBy: 'totalAmount',
    sortOrder: 'asc',
  });
  const args = harness.getListArguments() as {
    where: Record<string, unknown>;
    orderBy: unknown;
    skip: number;
    take: number;
    select: Record<string, unknown>;
  };

  assert.equal(result.pagination.total, 1);
  assert.equal(result.data[0]?.totalAmount, '18014398509481990');
  assert.deepEqual(args.orderBy, [{ totalAmount: 'asc' }, { id: 'asc' }]);
  assert.equal(args.skip, 10);
  assert.equal(args.take, 10);
  assert.deepEqual(harness.getCountArguments(), args.where);
  assert.deepEqual(args.where.status, 'PENDING');
  assert.deepEqual(args.where.payments, { some: { status: 'SUCCEEDED' } });
  assert.equal(JSON.stringify(args.where).includes('Customer Name'), true);
  assert.equal(JSON.stringify(args.where).includes('createdAt'), true);
  assert.equal(JSON.stringify(result).includes('supplierCost'), false);
  assert.equal(JSON.stringify(result).includes('customer@example.test'), false);
  assert.equal(JSON.stringify(args.select).includes('supplierCost'), false);
});

test('admin detail uses purchase snapshots and excludes private payment and supplier costs', async () => {
  const harness = createHarness();
  const result = await harness.service.getForAdmin(orderId);
  const serialized = JSON.stringify(result);

  assert.equal(result.customer.id, customerId);
  assert.equal(result.items[0]?.title, 'Purchased desert package');
  assert.equal(result.items[0]?.productSnapshot?.title, 'Historical product title');
  assert.equal(result.items[0]?.lineTotalAmount, '18014398509481990');
  assert.equal(result.bookings[0]?.supplier?.displayName, 'Supplier');
  assert.equal(serialized.includes('supplierCostAmount'), false);
  assert.equal(serialized.includes('providerRef'), false);
  assert.equal(
    serialized.includes('Private event note should not be returned in order details'),
    false,
  );
  const selection = JSON.stringify(
    (harness.getOrderDetailArguments() as { select: unknown }).select,
  );
  assert.equal(selection.includes('note'), false);
  assert.equal(selection.includes('supplierCost'), false);
});

test('valid order transition records the actor and leaves payment and booking states independent', async () => {
  const harness = createHarness();
  await harness.service.changeStatus(orderId, adminId, {
    status: 'CONFIRMED',
    note: 'Reviewed by operations',
  });

  const update = harness.writes.find(({ table }) => table === 'order.update');
  const event = harness.writes.find(({ table }) => table === 'orderEvent.create');
  assert.deepEqual(update?.args, { status: 'CONFIRMED' });
  assert.deepEqual(event?.args, {
    orderId,
    actorUserId: adminId,
    type: 'STATUS_CHANGED',
    previousStatus: 'PENDING',
    newStatus: 'CONFIRMED',
    note: 'Reviewed by operations',
  });
  assert.equal(
    harness.writes.some(({ table }) => table.startsWith('payment.')),
    false,
  );
  assert.equal(
    harness.writes.some(({ table }) => table.startsWith('booking.')),
    false,
  );
});

test('invalid order transitions and incomplete fulfilment are rejected without writes', async () => {
  const invalid = createHarness();
  invalid.setOrderStatus('COMPLETED');
  await assert.rejects(
    invalid.service.changeStatus(orderId, adminId, { status: 'PENDING' }),
    ConflictException,
  );
  assert.equal(invalid.writes.length, 0);

  const partial = createHarness();
  partial.setOrderStatus('CONFIRMED');
  partial.setItemBookingStatuses(['CONFIRMED', 'PENDING']);
  await assert.rejects(
    partial.service.changeStatus(orderId, adminId, { status: 'COMPLETED' }),
    ConflictException,
  );
  assert.equal(partial.writes.length, 0);

  partial.setItemBookingStatuses(['CONFIRMED', 'COMPLETED']);
  await partial.service.changeStatus(orderId, adminId, { status: 'COMPLETED' });
  assert.deepEqual(partial.writes.find(({ table }) => table === 'order.update')?.args, {
    status: 'COMPLETED',
  });
});

test('order cancellation status requires an approved customer request', async () => {
  const harness = createHarness();
  await assert.rejects(
    harness.service.changeStatus(orderId, adminId, { status: 'CANCELLED' }),
    ConflictException,
  );
  assert.equal(harness.writes.length, 0);

  harness.setApprovedRequest(true);
  await harness.service.changeStatus(orderId, adminId, { status: 'CANCELLED' });
  assert.deepEqual(harness.writes.find(({ table }) => table === 'order.update')?.args, {
    status: 'CANCELLED',
  });
});

test('customer cancellation requests are owner-scoped, eligible, and audited', async () => {
  const harness = createHarness();
  harness.setLockMissing(true);
  await assert.rejects(
    harness.service.requestCancellation(customerId, orderId, { reason: 'Travel plan changed' }),
    NotFoundException,
  );
  assert.equal(harness.writes.length, 0);

  harness.setLockMissing(false);
  const result = await harness.service.requestCancellation(customerId, orderId, {
    reason: 'Travel plan changed',
  });
  assert.equal(result.status, 'PENDING');
  assert.equal(result.reason, 'Travel plan changed');
  assert.deepEqual(harness.writes.filter(({ table }) => table === 'orderEvent.create')[0]?.args, {
    orderId,
    actorUserId: customerId,
    cancellationRequestId: requestId,
    type: 'CANCELLATION_REQUESTED',
    note: 'Travel plan changed',
  });
});

test('duplicate cancellation requests and ineligible orders are rejected', async () => {
  const duplicate = createHarness();
  duplicate.setRequestConflict(true);
  await assert.rejects(
    duplicate.service.requestCancellation(customerId, orderId, { reason: 'Try again' }),
    ConflictException,
  );

  const ineligible = createHarness();
  ineligible.setOrderStatus('COMPLETED');
  await assert.rejects(
    ineligible.service.requestCancellation(customerId, orderId, { reason: 'Too late' }),
    ConflictException,
  );
});

test('cancellation decision is audited and does not update order, bookings, or payments', async () => {
  const harness = createHarness();
  harness.setRequestState(cancellationFixture());
  const result = await harness.service.decideCancellation(requestId, adminId, {
    status: 'APPROVED',
    decisionReason: 'Reviewed and documented',
  });

  assert.equal(result.status, 'APPROVED');
  const decision = harness.writes.find(({ table }) => table === 'cancellationRequest.update')
    ?.args as {
    status: string;
    decisionReason: string;
    decidedByUserId: string;
    decidedAt: Date;
  };
  assert.equal(decision.status, 'APPROVED');
  assert.equal(decision.decisionReason, 'Reviewed and documented');
  assert.equal(decision.decidedByUserId, adminId);
  assert.ok(decision.decidedAt instanceof Date);
  assert.equal(
    harness.writes.some(
      ({ table }) =>
        table === 'order.update' || table.startsWith('booking.') || table.startsWith('payment.'),
    ),
    false,
  );
  assert.equal(
    harness.writes.some(
      ({ table, args }) =>
        table === 'orderEvent.create' && JSON.stringify(args).includes('CANCELLATION_DECIDED'),
    ),
    true,
  );
});

test('internal order notes are separately stored and only returned by the notes operation', async () => {
  const harness = createHarness();
  const note = {
    id: randomUUID(),
    note: 'Call customer before the travel date',
    createdAt,
    actor: { id: adminId, fullName: 'Admin User' },
  };
  harness.setNotes([note]);
  assert.deepEqual(await harness.service.listInternalNotes(orderId), [note]);
  await harness.service.addInternalNote(orderId, adminId, { note: 'New private note' });
  assert.equal(
    harness.writes.some(({ table }) => table === 'orderEvent.create'),
    true,
  );
});

test('cancellation request queue filters and paginates at the database', async () => {
  const harness = createHarness();
  const result = await harness.service.listCancellationRequests({
    page: 2,
    pageSize: 5,
    status: 'PENDING',
    search: 'Customer Name',
  });
  const args = harness.getListArguments() as {
    where: Record<string, unknown>;
    skip: number;
    take: number;
  };
  assert.equal(result.pagination.total, 1);
  assert.equal(result.data[0]?.order.totalAmount, '18014398509481990');
  assert.deepEqual(args.where.status, 'PENDING');
  assert.equal(args.skip, 5);
  assert.equal(args.take, 5);
  assert.equal(JSON.stringify(args.where).includes('Customer Name'), true);
  assert.deepEqual(harness.getCountArguments(), args.where);
});
