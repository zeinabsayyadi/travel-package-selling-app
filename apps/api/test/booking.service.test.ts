import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import type { Prisma } from '../src/generated/prisma/client.js';
import { BookingService } from '../src/bookings/booking.service.js';
import type {
  AddBookingNoteDto,
  BookingStatusValue,
  TransitionBookingDto,
} from '../src/bookings/dto/booking.dto.js';
import type { PrismaService } from '../src/database/prisma.service.js';

const customerId = randomUUID();
const adminId = randomUUID();
const supplierA = randomUUID();
const supplierB = randomUUID();
const orderId = randomUUID();
const itemId = randomUUID();

interface OrderItemRow {
  id: string;
  productType: 'TRIP_PACKAGE' | 'FLIGHT' | 'ACCOMMODATION' | 'ACTIVITY';
  productTitleSnapshot: string;
  productSnapshot: Prisma.JsonValue;
  quantity: number;
  createdAt: Date;
  bookings: Array<{ supplierKey: string }>;
}

interface OrderRow {
  id: string;
  userId: string;
  status: string;
  payments: Array<{ status: string }>;
  checkoutRequest: { id: string } | null;
  items: OrderItemRow[];
}

interface BookingRow {
  id: string;
  userId: string | null;
  orderId: string | null;
  orderItemId: string | null;
  supplierKey: string;
  providerId: string | null;
  status: BookingStatusValue;
  guestCount: number;
  supplierReference: string | null;
  serviceSnapshot: Prisma.JsonValue | null;
  createdAt: Date;
  updatedAt: Date;
}

interface BookingEventRow {
  id: string;
  bookingId: string;
  actorUserId: string | null;
  type: string;
  previousStatus: BookingStatusValue | null;
  newStatus: BookingStatusValue | null;
  note: string | null;
  supplierReference: string | null;
  createdAt: Date;
}

interface FakeState {
  orders: Map<string, OrderRow>;
  bookings: Map<string, BookingRow>;
  events: BookingEventRow[];
}

const supplierSnapshot = (id: string, displayName: string) => ({
  id,
  displayName,
});

function packageSnapshot() {
  return {
    type: 'TRIP_PACKAGE',
    title: 'بستهٔ کویری',
    provider: supplierSnapshot(supplierA, 'همراه سفر'),
    tripPackage: {
      durationDays: 4,
      includedServices: [],
      excludedServices: [],
      itinerary: [
        { dayNumber: 1, title: 'ورود', description: null },
        { dayNumber: 2, title: 'گشت نخست', description: null },
        { dayNumber: 3, title: 'گشت دوم', description: null },
        { dayNumber: 4, title: 'بازگشت', description: null },
      ],
      components: [
        {
          title: 'اقامتگاه',
          provider: supplierSnapshot(supplierB, 'اقامت یزد'),
        },
        { title: 'حمل‌ونقل', provider: null },
      ],
    },
  } satisfies Prisma.InputJsonObject;
}

function orderItem(
  id = itemId,
  productType: OrderItemRow['productType'] = 'TRIP_PACKAGE',
  productSnapshot: Prisma.JsonValue = packageSnapshot(),
  quantity = 4,
): OrderItemRow {
  return {
    id,
    productType,
    productTitleSnapshot: 'بستهٔ کویری',
    productSnapshot,
    quantity,
    createdAt: new Date('2025-01-01T00:00:00.000Z'),
    bookings: [],
  };
}

function makeOrder(overrides: Partial<OrderRow> = {}): OrderRow {
  return {
    id: orderId,
    userId: customerId,
    status: 'PENDING',
    payments: [{ status: 'PENDING' }],
    checkoutRequest: { id: randomUUID() },
    items: [orderItem()],
    ...overrides,
  };
}

function paidOrder(overrides: Partial<OrderRow> = {}): OrderRow {
  return makeOrder({
    status: 'CONFIRMED',
    payments: [{ status: 'SUCCEEDED' }],
    ...overrides,
  });
}

function emptyState(orders: OrderRow[] = [makeOrder()]): FakeState {
  return {
    orders: new Map(orders.map((order) => [order.id, structuredClone(order)])),
    bookings: new Map(),
    events: [],
  };
}

class FakePrisma {
  state: FakeState;
  failEventWrite = false;
  readonly activeSuppliers = new Set<string>([supplierA, supplierB]);
  private queue = Promise.resolve();

  constructor(orders: OrderRow[] = [makeOrder()]) {
    this.state = emptyState(orders);
  }

  readonly orderItem = {
    findMany: async ({
      where,
      skip,
      take,
    }: {
      where: { order: { is: { userId: string } } };
      skip: number;
      take: number;
    }) => this.customerItems(where.order.is.userId).slice(skip, skip + take),
    count: async ({ where }: { where: { order: { is: { userId: string } } } }) =>
      this.customerItems(where.order.is.userId).length,
  };

  async $transaction<T>(
    operation: ((transaction: Prisma.TransactionClient) => Promise<T>) | Array<Promise<unknown>>,
  ): Promise<T> {
    if (Array.isArray(operation)) return (await Promise.all(operation)) as T;
    const previous = this.queue;
    let release!: () => void;
    this.queue = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;
    const next = structuredClone(this.state);
    try {
      const result = await operation(
        this.transactionFor(next) as unknown as Prisma.TransactionClient,
      );
      this.state = next;
      return result;
    } finally {
      release();
    }
  }

  readonly booking = {
    findUnique: async ({ where }: { where: { id: string } }) => {
      const booking = this.state.bookings.get(where.id);
      return booking ? this.adminBooking(booking) : null;
    },
  };

  private transactionFor(state: FakeState) {
    return {
      $queryRaw: async (query: Prisma.Sql) => {
        const id = String(query.values[0]);
        return state.bookings.has(id) ? [{ id }] : [];
      },
      order: {
        findUnique: async ({ where }: { where: { id: string } }) => {
          const order = state.orders.get(where.id);
          if (!order) return null;
          return {
            ...order,
            items: order.items.map((item) => ({
              ...item,
              bookings: [...state.bookings.values()]
                .filter((booking) => booking.orderItemId === item.id)
                .map(({ supplierKey }) => ({ supplierKey })),
            })),
          };
        },
      },
      booking: {
        createMany: async ({
          data,
        }: {
          data: Array<{
            userId: string;
            orderId: string;
            orderItemId: string;
            providerId: string | null;
            supplierKey: string;
            status: BookingStatusValue;
            guestCount: number;
            serviceSnapshot: Prisma.InputJsonValue;
          }>;
        }) => {
          let count = 0;
          for (const entry of data) {
            const exists = [...state.bookings.values()].some(
              (booking) =>
                booking.orderItemId === entry.orderItemId &&
                booking.supplierKey === entry.supplierKey,
            );
            if (exists) continue;
            const now = new Date();
            const id = randomUUID();
            state.bookings.set(id, {
              id,
              ...entry,
              serviceSnapshot: entry.serviceSnapshot as Prisma.JsonValue,
              supplierReference: null,
              createdAt: now,
              updatedAt: now,
            });
            count += 1;
          }
          return { count };
        },
        findUniqueOrThrow: async ({ where }: { where: { id: string } }) => {
          const booking = state.bookings.get(where.id);
          if (!booking) throw new Error('Booking not found');
          return {
            status: booking.status,
            providerId: booking.providerId,
            supplierReference: booking.supplierReference,
          };
        },
        update: async ({
          where,
          data,
        }: {
          where: { id: string };
          data: {
            status?: BookingStatusValue;
            providerId?: string;
            supplierReference?: string;
          };
        }) => {
          const booking = state.bookings.get(where.id);
          if (!booking) throw new Error('Booking not found');
          Object.assign(booking, data, { updatedAt: new Date() });
          return booking;
        },
      },
      bookingEvent: {
        create: async ({
          data,
        }: {
          data: {
            bookingId: string;
            actorUserId: string;
            type: string;
            previousStatus?: BookingStatusValue;
            newStatus?: BookingStatusValue;
            note?: string;
            supplierReference?: string;
          };
        }) => {
          if (this.failEventWrite) throw new Error('injected audit failure');
          const event: BookingEventRow = {
            id: randomUUID(),
            bookingId: data.bookingId,
            actorUserId: data.actorUserId,
            type: data.type,
            previousStatus: data.previousStatus ?? null,
            newStatus: data.newStatus ?? null,
            note: data.note ?? null,
            supplierReference: data.supplierReference ?? null,
            createdAt: new Date(),
          };
          state.events.push(event);
          return event;
        },
      },
      provider: {
        findFirst: async ({ where }: { where: { id: string } }) =>
          this.activeSuppliers.has(where.id) ? { id: where.id } : null,
      },
    };
  }

  private customerItems(userId: string) {
    const items: Array<
      Omit<OrderItemRow, 'bookings'> & {
        order: { id: string; createdAt: Date };
        bookings: Array<{
          status: BookingStatusValue;
          serviceSnapshot: Prisma.JsonValue | null;
          createdAt: Date;
          updatedAt: Date;
        }>;
      }
    > = [];
    for (const order of this.state.orders.values()) {
      if (order.userId !== userId) continue;
      for (const item of order.items) {
        const bookings = [...this.state.bookings.values()].filter(
          (booking) =>
            booking.orderId === order.id &&
            booking.orderItemId === item.id &&
            booking.userId === userId,
        );
        if (bookings.length === 0) continue;
        items.push({
          ...item,
          order: { id: order.id, createdAt: item.createdAt },
          bookings: bookings.map((booking) => ({
            status: booking.status,
            serviceSnapshot: booking.serviceSnapshot,
            createdAt: booking.createdAt,
            updatedAt: booking.updatedAt,
          })),
        });
      }
    }
    return items;
  }

  private adminBooking(booking: BookingRow) {
    const order = booking.orderId ? this.state.orders.get(booking.orderId) : undefined;
    const item = order?.items.find(({ id }) => id === booking.orderItemId);
    const providerName =
      booking.providerId === supplierA
        ? 'همراه سفر'
        : booking.providerId === supplierB
          ? 'اقامت یزد'
          : null;
    return {
      id: booking.id,
      status: booking.status,
      guestCount: booking.guestCount,
      supplierReference: booking.supplierReference,
      serviceSnapshot: booking.serviceSnapshot,
      createdAt: booking.createdAt,
      updatedAt: booking.updatedAt,
      user: { id: customerId, fullName: 'Customer', email: null, phone: null },
      provider: booking.providerId
        ? {
            id: booking.providerId,
            displayName: providerName,
            status: 'ACTIVE',
            contactName: null,
            contactEmail: null,
            contactPhone: null,
          }
        : null,
      orderItem: item
        ? {
            productTitleSnapshot: item.productTitleSnapshot,
            productType: item.productType,
            order: {
              id: order!.id,
              status: order!.status,
              payments: order!.payments,
            },
          }
        : null,
      events: this.state.events
        .filter(({ bookingId }) => bookingId === booking.id)
        .map((event) => ({
          ...event,
          actor: event.actorUserId
            ? { id: event.actorUserId, fullName: event.actorUserId === adminId ? 'Admin' : 'Other' }
            : null,
        })),
    };
  }
}

function bookingForService(
  store: FakePrisma,
  status: BookingStatusValue,
  providerId: string | null = supplierA,
): string {
  const id = randomUUID();
  const now = new Date();
  store.state.bookings.set(id, {
    id,
    userId: customerId,
    orderId,
    orderItemId: itemId,
    supplierKey: providerId ?? 'UNASSIGNED',
    providerId,
    status,
    guestCount: 2,
    supplierReference: null,
    serviceSnapshot: {},
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

function serviceFor(store: FakePrisma): BookingService {
  return new BookingService(store as unknown as PrismaService);
}

test('checkout materialization creates one pending booking per supplier and preserves quantity', async () => {
  const store = new FakePrisma([paidOrder()]);
  await store.$transaction((transaction) =>
    serviceFor(store).ensureBookingsForOrder(transaction, orderId),
  );
  const bookings = [...store.state.bookings.values()];
  assert.equal(bookings.length, 2);
  assert.deepEqual(
    bookings.map(({ providerId, guestCount, status }) => [providerId, guestCount, status]),
    [
      [supplierA, 4, 'PENDING'],
      [supplierB, 4, 'PENDING'],
    ],
  );
  assert.ok(bookings.every((booking) => booking.orderId === orderId));
  assert.ok(bookings.every((booking) => booking.orderItemId === itemId));
  assert.ok(bookings.every((booking) => booking.userId === customerId));
  const primary = bookings.find(({ providerId }) => providerId === supplierA);
  const services = primary?.serviceSnapshot as { components: Array<{ title: string }> };
  assert.deepEqual(
    services.components.map(({ title }) => title),
    ['حمل‌ونقل'],
  );
});

test('reprocessing an order is idempotent and preserves legacy bookings', async () => {
  const store = new FakePrisma([paidOrder()]);
  const service = serviceFor(store);
  await Promise.all([
    store.$transaction((transaction) => service.ensureBookingsForOrder(transaction, orderId)),
    store.$transaction((transaction) => service.ensureBookingsForOrder(transaction, orderId)),
  ]);
  assert.equal(store.state.bookings.size, 2);

  const legacyStore = new FakePrisma();
  bookingForService(legacyStore, 'PENDING');
  const legacy = [...legacyStore.state.bookings.values()][0]!;
  legacy.supplierKey = 'LEGACY';
  await legacyStore.$transaction((transaction) =>
    serviceFor(legacyStore).ensureBookingsForOrder(transaction, orderId),
  );
  assert.equal(legacyStore.state.bookings.size, 1);
});

test('all supported order-item types create supplier bookings', async () => {
  for (const productType of ['TRIP_PACKAGE', 'FLIGHT', 'ACCOMMODATION', 'ACTIVITY'] as const) {
    const id = randomUUID();
    const order = paidOrder({ items: [orderItem(id, productType)] });
    const store = new FakePrisma([order]);
    await store.$transaction((transaction) =>
      serviceFor(store).ensureBookingsForOrder(transaction, orderId),
    );
    assert.equal(store.state.bookings.size, productType === 'TRIP_PACKAGE' ? 2 : 1, productType);
  }
});

test('unpaid orders cannot materialize bookings', async () => {
  const store = new FakePrisma();
  await assert.rejects(
    store.$transaction((transaction) =>
      serviceFor(store).ensureBookingsForOrder(transaction, orderId),
    ),
    /رزروها فقط پس از تأیید پرداخت/,
  );
  assert.equal(store.state.bookings.size, 0);
});

test('only orders created through checkout can materialize bookings', async () => {
  const order = makeOrder({ checkoutRequest: null });
  const store = new FakePrisma([order]);
  await assert.rejects(
    store.$transaction((transaction) =>
      serviceFor(store).ensureBookingsForOrder(transaction, orderId),
    ),
    /Checkout order not found/,
  );
  assert.equal(store.state.bookings.size, 0);
});

test('all configured lifecycle transitions are accepted and audited', async () => {
  const allowed: Array<[BookingStatusValue, BookingStatusValue]> = [
    ['PENDING', 'SUPPLIER_CONTACTED'],
    ['PENDING', 'REJECTED'],
    ['PENDING', 'CANCELLED'],
    ['PENDING', 'FAILED'],
    ['SUPPLIER_CONTACTED', 'CONFIRMED'],
    ['SUPPLIER_CONTACTED', 'REJECTED'],
    ['SUPPLIER_CONTACTED', 'CANCELLED'],
    ['SUPPLIER_CONTACTED', 'FAILED'],
    ['CONFIRMED', 'CANCELLED'],
    ['FAILED', 'PENDING'],
  ];

  for (const [from, to] of allowed) {
    const store = new FakePrisma();
    const id = bookingForService(store, from);
    const updated = await serviceFor(store).transition(id, adminId, {
      status: to,
      note: 'ثبت هماهنگی',
    } satisfies TransitionBookingDto);
    assert.equal(updated.status, to);
    assert.equal(store.state.events[0]?.previousStatus, from);
    assert.equal(store.state.events[0]?.newStatus, to);
    assert.equal(store.state.events[0]?.actorUserId, adminId);
    assert.equal(store.state.events[0]?.note, 'ثبت هماهنگی');
  }
});

test('invalid transitions and unassigned supplier contact are rejected', async () => {
  const store = new FakePrisma();
  const confirmed = bookingForService(store, 'CONFIRMED');
  await assert.rejects(
    serviceFor(store).transition(confirmed, adminId, { status: 'PENDING' }),
    /قابل تغییر نیست/,
  );
  const unassigned = bookingForService(store, 'PENDING', null);
  await assert.rejects(
    serviceFor(store).transition(unassigned, adminId, { status: 'SUPPLIER_CONTACTED' }),
    /تأمین‌کنندهٔ رزرو را مشخص کنید/,
  );
  assert.equal(store.state.events.length, 0);
});

test('confirmation is only accepted after supplier contact', async () => {
  const store = new FakePrisma();
  const pending = bookingForService(store, 'PENDING');
  await assert.rejects(
    serviceFor(store).transition(pending, adminId, { status: 'CONFIRMED' }),
    /قابل تغییر نیست/,
  );
  await serviceFor(store).transition(pending, adminId, { status: 'SUPPLIER_CONTACTED' });
  await serviceFor(store).transition(pending, adminId, { status: 'CONFIRMED' });
  assert.equal(store.state.bookings.get(pending)?.status, 'CONFIRMED');
});

test('supplier reference and private notes are audited but excluded from customer output', async () => {
  const store = new FakePrisma();
  const bookingId = bookingForService(store, 'SUPPLIER_CONTACTED');
  await serviceFor(store).addNote(bookingId, adminId, {
    note: 'با مسئول پذیرش تماس گرفته شد',
    supplierReference: 'HOTEL-REF-19',
  } satisfies AddBookingNoteDto);
  const events = store.state.events;
  assert.equal(events.length, 2);
  assert.equal(events[0]?.type, 'NOTE_ADDED');
  assert.equal(events[0]?.actorUserId, adminId);
  assert.equal(events[1]?.type, 'SUPPLIER_REFERENCE_UPDATED');
  assert.equal(events[1]?.supplierReference, 'HOTEL-REF-19');

  const response = await serviceFor(store).getCustomerBookings(customerId, {
    page: 1,
    pageSize: 20,
  });
  assert.equal(JSON.stringify(response).includes('با مسئول پذیرش تماس گرفته شد'), false);
  assert.equal(JSON.stringify(response).includes('HOTEL-REF-19'), false);
  assert.equal(JSON.stringify(response).includes('providerId'), false);
});

test('customer booking reads group supplier records by owned order item', async () => {
  const store = new FakePrisma();
  bookingForService(store, 'PENDING');
  bookingForService(store, 'CONFIRMED', supplierB);
  const other = bookingForService(store, 'CONFIRMED');
  store.state.bookings.get(other)!.userId = randomUUID();
  const mismatchedOwner = bookingForService(store, 'FAILED');
  const foreignOrderId = randomUUID();
  store.state.orders.set(foreignOrderId, makeOrder({ id: foreignOrderId, userId: randomUUID() }));
  store.state.bookings.get(mismatchedOwner)!.orderId = foreignOrderId;
  const rows = await serviceFor(store).getCustomerBookings(customerId, { page: 1, pageSize: 20 });
  assert.deepEqual(
    rows.data.map(({ id }) => id),
    [itemId],
  );
  assert.equal(rows.data[0]?.status, 'MIXED');
  assert.equal(rows.data[0]?.fulfillment.length, 2);
  assert.equal(rows.data[0]?.participantCount, 4);
  assert.equal(rows.data[0]?.productSnapshot?.tripPackage?.durationDays, 4);
  assert.equal(rows.data[0]?.productSnapshot?.tripPackage?.itinerary.length, 4);
});

test('booking confirmation does not alter pending order or payment status', async () => {
  const store = new FakePrisma();
  const bookingId = bookingForService(store, 'SUPPLIER_CONTACTED');
  await serviceFor(store).transition(bookingId, adminId, { status: 'CONFIRMED' });
  const order = store.state.orders.get(orderId)!;
  assert.equal(order.status, 'PENDING');
  assert.deepEqual(order.payments, [{ status: 'PENDING' }]);
});

test('audit write failure rolls back the booking status change', async () => {
  const store = new FakePrisma();
  const bookingId = bookingForService(store, 'PENDING');
  store.failEventWrite = true;
  await assert.rejects(
    serviceFor(store).transition(bookingId, adminId, { status: 'SUPPLIER_CONTACTED' }),
    /injected audit failure/,
  );
  assert.equal(store.state.bookings.get(bookingId)?.status, 'PENDING');
  assert.equal(store.state.events.length, 0);
});

test('unassigned booking can only be assigned to an active supplier before contact', async () => {
  const store = new FakePrisma();
  const bookingId = bookingForService(store, 'PENDING', null);
  const updated = await serviceFor(store).assignSupplier(bookingId, adminId, {
    supplierId: supplierB,
  });
  assert.equal(updated.supplier?.id, supplierB);
  assert.equal(store.state.events[0]?.type, 'SUPPLIER_ASSIGNED');
  assert.equal(store.state.events[0]?.actorUserId, adminId);
});
