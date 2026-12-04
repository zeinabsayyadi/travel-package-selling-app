import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import type { Prisma } from '../src/generated/prisma/client.js';
import type { CartProduct } from '../src/cart/cart-product.js';
import type { BookingService } from '../src/bookings/booking.service.js';
import { CheckoutService, type CheckoutOrder } from '../src/checkout/checkout.service.js';
import type { CreateCheckoutDto } from '../src/checkout/dto/create-checkout.dto.js';
import type { PrismaService } from '../src/database/prisma.service.js';

const userId = randomUUID();
const cartItemId = randomUUID();
const largePrice = 9_007_199_254_740_995n;
const currency = 'TOM';

interface CartEntry {
  id: string;
  quantity: number;
  product: CartProduct | null;
}

interface StoredCart {
  id: string;
  items: CartEntry[];
}

interface FakeState {
  carts: Map<string, StoredCart>;
  requests: Map<string, { requestHash: string; order: CheckoutOrder }>;
  orders: CheckoutOrder[];
  orderItemWrites: Array<{
    productSnapshot: Prisma.InputJsonValue;
    supplierCostAmount: bigint | null;
    supplierCostCurrencyCode: string | null;
  }>;
}

const productBase: CartProduct = {
  id: randomUUID(),
  title: 'بستهٔ آزمایشی',
  slug: 'checkout-test-package',
  description: 'توضیحات',
  type: 'TRIP_PACKAGE',
  status: 'PUBLISHED',
  archivedAt: null,
  sellingPriceAmount: largePrice,
  sellingCurrencyCode: currency,
  supplierCostAmount: 12345n,
  supplierCostCurrency: 'USD',
  provider: {
    id: randomUUID(),
    displayName: 'تأمین‌کنندهٔ آزمایشی',
    status: 'ACTIVE',
    archivedAt: null,
  },
  images: [{ imageUrl: 'https://images.example.test/package.jpg', altText: 'تصویر سفر' }],
  destinations: [{ destination: { id: randomUUID(), name: 'یزد', slug: 'yazd' } }],
  travelPackage: {
    status: 'PUBLISHED',
    durationDays: 2,
    includedServices: ['اقامت'],
    excludedServices: [],
    destinations: [{ destination: { id: randomUUID(), name: 'یزد', slug: 'yazd' } }],
    itinerary: [{ dayNumber: 1, title: 'روز اول', description: null }],
    components: [],
  },
  flight: null,
  accommodation: null,
  activity: null,
};

function checkoutInput(id = cartItemId, quantity = 3): CreateCheckoutDto {
  return { items: [{ cartItemId: id, quantity }] };
}

function item(product: CartProduct | null = productBase, quantity = 3, id = cartItemId): CartEntry {
  return { id, quantity, product };
}

function makeOrder(
  totalAmount: bigint,
  orderItems: Array<{
    productType: string;
    productTitleSnapshot: string;
    quantity: number;
    unitPriceAmount: bigint;
    currencyCode: string;
    lineTotalAmount: bigint;
  }>,
): CheckoutOrder {
  return {
    id: randomUUID(),
    status: 'PENDING',
    totalAmount,
    currencyCode: currency,
    createdAt: new Date(),
    items: orderItems.map((orderItem) => ({
      id: randomUUID(),
      ...orderItem,
      bookings: [],
    })) as CheckoutOrder['items'],
  };
}

class FakePrisma {
  state: FakeState = { carts: new Map(), requests: new Map(), orders: [], orderItemWrites: [] };
  failAt: 'request-create' | 'cart-clear' | null = null;
  private queue = Promise.resolve();

  constructor(entries: CartEntry[] = [], ownerId = userId) {
    if (entries.length) this.state.carts.set(ownerId, { id: randomUUID(), items: entries });
  }

  readonly checkoutRequest = {
    findUnique: async ({
      where,
    }: {
      where: { userId_idempotencyKey: { userId: string; idempotencyKey: string } };
    }) => {
      return (
        this.state.requests.get(
          `${where.userId_idempotencyKey.userId}:${where.userId_idempotencyKey.idempotencyKey}`,
        ) ?? null
      );
    },
  };

  async $transaction<T>(
    operation: (transaction: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    const previous = this.queue;
    let release!: () => void;
    this.queue = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;
    const state = this.cloneState();
    const transaction = this.transactionFor(state);
    try {
      const result = await operation(transaction as unknown as Prisma.TransactionClient);
      this.state = state;
      return result;
    } finally {
      release();
    }
  }

  private cloneState(): FakeState {
    return {
      carts: new Map(
        [...this.state.carts.entries()].map(([key, value]) => [key, structuredClone(value)]),
      ),
      requests: new Map(this.state.requests),
      orders: [...this.state.orders],
      orderItemWrites: structuredClone(this.state.orderItemWrites),
    };
  }

  private transactionFor(state: FakeState) {
    return {
      cart: {
        upsert: async ({ where }: { where: { userId: string } }): Promise<{ id: string }> => {
          let cart = state.carts.get(where.userId);
          if (!cart) {
            cart = { id: randomUUID(), items: [] };
            state.carts.set(where.userId, cart);
          }
          return { id: cart.id };
        },
      },
      $queryRaw: async () => [],
      checkoutRequest: {
        findUnique: async ({
          where,
        }: {
          where: { userId_idempotencyKey: { userId: string; idempotencyKey: string } };
        }) =>
          state.requests.get(
            `${where.userId_idempotencyKey.userId}:${where.userId_idempotencyKey.idempotencyKey}`,
          ) ?? null,
        create: async ({
          data,
        }: {
          data: {
            user: { connect: { id: string } };
            order: { connect: { id: string } };
            idempotencyKey: string;
            requestHash: string;
          };
        }) => {
          if (this.failAt === 'request-create') throw new Error('injected request insert failure');
          const order = state.orders.find(({ id }) => id === data.order.connect.id);
          if (!order) throw new Error('order missing');
          state.requests.set(`${data.user.connect.id}:${data.idempotencyKey}`, {
            requestHash: data.requestHash,
            order,
          });
          return {};
        },
      },
      cartItem: {
        findMany: async ({ where }: { where: { cartId: string } }) =>
          [...state.carts.values()].find(({ id }) => id === where.cartId)?.items ?? [],
        deleteMany: async ({ where }: { where: { cartId: string } }) => {
          if (this.failAt === 'cart-clear') throw new Error('injected cart clear failure');
          const cart = [...state.carts.values()].find(({ id }) => id === where.cartId);
          const count = cart?.items.length ?? 0;
          if (cart) cart.items = [];
          return { count };
        },
      },
      order: {
        findUniqueOrThrow: async ({ where }: { where: { id: string } }) => {
          const order = state.orders.find(({ id }) => id === where.id);
          if (!order) throw new Error('order missing');
          return order;
        },
        create: async ({ data }: { data: unknown }) => {
          const input = data as {
            status: string;
            totalAmount: bigint;
            currencyCode: string;
            items: {
              create: Array<{
                productType: string;
                productTitleSnapshot: string;
                productSnapshot: Prisma.InputJsonValue;
                quantity: number;
                unitPriceAmount: bigint;
                supplierCostAmount: bigint | null;
                supplierCostCurrencyCode: string | null;
                currencyCode: string;
                lineTotalAmount: bigint;
              }>;
            };
          };
          state.orderItemWrites.push(...input.items.create);
          const order = makeOrder(input.totalAmount, input.items.create);
          order.status = input.status as CheckoutOrder['status'];
          order.currencyCode = input.currencyCode;
          state.orders.push(order);
          return order;
        },
      },
    };
  }
}

function serviceFor(fake: FakePrisma): CheckoutService {
  const bookingStatus = {
    toCustomerStatus(status: string) {
      if (status === 'REJECTED' || status === 'FAILED') return 'UNAVAILABLE';
      if (status === 'COMPLETED') return 'CONFIRMED';
      return status;
    },
  } as unknown as BookingService;
  return new CheckoutService(fake as unknown as PrismaService, bookingStatus);
}

async function rejectCheckout(
  service: CheckoutService,
  input: CreateCheckoutDto,
  key = 'checkout-test-key',
  asUser = userId,
): Promise<unknown> {
  try {
    await service.createOrder(asUser, key, input);
  } catch (error) {
    return error;
  }
  assert.fail('Expected checkout to reject.');
}

test('checkout creates a pending order using exact current prices and clears only its own cart', async () => {
  const fake = new FakePrisma([item()]);
  const confirmation = await serviceFor(fake).createOrder(
    userId,
    'checkout-test-key',
    checkoutInput(),
  );
  assert.equal(confirmation.status, 'PENDING');
  assert.equal(confirmation.totalAmount, (largePrice * 3n).toString());
  assert.equal(confirmation.currencyCode, currency);
  assert.equal(confirmation.items[0]?.quantity, 3);
  assert.equal(confirmation.items[0]?.unitPriceAmount, largePrice.toString());
  assert.equal(confirmation.items[0]?.lineTotalAmount, (largePrice * 3n).toString());
  assert.equal(confirmation.orderReference, confirmation.orderId.toUpperCase());
  assert.deepEqual(fake.state.carts.get(userId)?.items, []);
  assert.equal(fake.state.orders.length, 1);
  assert.deepEqual(fake.state.orders[0]?.items[0]?.bookings, []);
  const savedItem = fake.state.orderItemWrites[0]!;
  const snapshot = JSON.parse(JSON.stringify(savedItem.productSnapshot)) as Record<string, unknown>;
  assert.equal(snapshot.title, productBase.title);
  assert.equal(snapshot.slug, productBase.slug);
  assert.deepEqual(snapshot.provider, {
    id: productBase.provider.id,
    displayName: productBase.provider.displayName,
  });
  assert.equal(savedItem.supplierCostAmount, 12345n);
  assert.equal(savedItem.supplierCostCurrencyCode, 'USD');
  assert.equal(JSON.stringify(snapshot).includes('supplierCost'), false);
  assert.equal(JSON.stringify(confirmation).includes('supplierCost'), false);
});

test('checkout snapshots valid accommodation and activity products', async () => {
  const purchasableProducts: CartProduct[] = [
    {
      ...productBase,
      type: 'ACCOMMODATION',
      travelPackage: null,
      accommodation: {
        propertyName: 'اقامتگاه آزمایشی',
        lodgingType: 'HOTEL',
        starRating: 4,
        guestCapacity: 6,
        checkInTime: null,
        checkOutTime: null,
        amenities: ['استخر'],
      },
    },
    {
      ...productBase,
      type: 'ACTIVITY',
      travelPackage: null,
      activity: {
        activityType: 'تور طبیعت‌گردی',
        durationMinutes: 180,
        meetingLocation: 'میدان شهر',
        includedServices: ['راهنما'],
        excludedServices: [],
      },
    },
  ];

  for (const product of purchasableProducts) {
    const fake = new FakePrisma([item(product)]);
    await serviceFor(fake).createOrder(userId, `checkout-${product.type}-key`, checkoutInput());
    const snapshot = JSON.parse(
      JSON.stringify(fake.state.orderItemWrites[0]?.productSnapshot),
    ) as Record<string, { propertyName?: string; activityType?: string } | null>;
    assert.ok(
      product.type === 'ACCOMMODATION' ? snapshot.accommodation : snapshot.activity,
      product.type,
    );
  }
});

test('checkout rejects an empty cart and leaves it unchanged', async () => {
  const fake = new FakePrisma();
  const error = await rejectCheckout(serviceFor(fake), checkoutInput());
  assert.match(String(error), /سبد خرید خالی/);
  assert.equal(fake.state.orders.length, 0);
});

test('checkout rejects unavailable or deleted products without clearing the cart', async () => {
  const unpublished = { ...productBase, status: 'DRAFT' as const };
  const unavailableDb = new FakePrisma([item(unpublished)]);
  assert.match(
    String(await rejectCheckout(serviceFor(unavailableDb), checkoutInput())),
    /منتشرشده یا در دسترس نیست/,
  );
  assert.equal(unavailableDb.state.carts.get(userId)?.items.length, 1);

  const deletedDb = new FakePrisma([item(null)]);
  assert.match(String(await rejectCheckout(serviceFor(deletedDb), checkoutInput())), /وجود ندارد/);
  assert.equal(deletedDb.state.carts.get(userId)?.items.length, 1);
});

test('checkout validates participant quantity and the customer-reviewed cart state', async () => {
  const invalidQuantityDb = new FakePrisma([item(productBase, 100)]);
  assert.match(
    String(await rejectCheckout(serviceFor(invalidQuantityDb), checkoutInput(cartItemId, 100))),
    /بین ۱ تا ۹۹/,
  );
  assert.equal(invalidQuantityDb.state.carts.get(userId)?.items.length, 1);

  const changedCartDb = new FakePrisma([item(productBase, 2)]);
  assert.match(
    String(await rejectCheckout(serviceFor(changedCartDb), checkoutInput(cartItemId, 3))),
    /سبد خرید پس از بازبینی تغییر کرده/,
  );
});

test('checkout uses current database price after cart insertion', async () => {
  const repriced = { ...productBase, sellingPriceAmount: largePrice + 12n };
  const fake = new FakePrisma([item(repriced)]);
  const confirmation = await serviceFor(fake).createOrder(
    userId,
    'repriced-key-123',
    checkoutInput(),
  );
  assert.equal(confirmation.totalAmount, ((largePrice + 12n) * 3n).toString());
});

test('checkout rejects line totals outside PostgreSQL BIGINT range without changing the cart', async () => {
  const tooExpensive = { ...productBase, sellingPriceAmount: 4_000_000_000_000_000_000n };
  const fake = new FakePrisma([item(tooExpensive)]);
  const error = await rejectCheckout(serviceFor(fake), checkoutInput());
  assert.match(String(error), /محدودهٔ قابل ذخیره‌سازی/);
  assert.equal(fake.state.orders.length, 0);
  assert.equal(fake.state.carts.get(userId)?.items.length, 1);
});

test('checkout rejects mixed currencies without combining their amounts', async () => {
  const flight = {
    ...productBase,
    id: randomUUID(),
    type: 'FLIGHT' as const,
    sellingPriceAmount: 2500n,
    sellingCurrencyCode: 'USD',
    travelPackage: null,
    flight: {
      airline: 'Test Airline',
      flightNumber: null,
      originCode: 'THR',
      destinationCode: 'AZD',
      departureAt: new Date(Date.now() + 60_000),
      arrivalAt: new Date(Date.now() + 3_600_000),
      durationMinutes: 59,
      cabinClass: null,
      baggageInformation: null,
    },
    destinations: [{ destination: { id: randomUUID(), name: 'یزد', slug: 'yazd' } }],
  } satisfies CartProduct;
  const secondId = randomUUID();
  const fake = new FakePrisma([item(), item(flight, 1, secondId)]);
  const error = await rejectCheckout(serviceFor(fake), {
    items: [
      { cartItemId, quantity: 3 },
      { cartItemId: secondId, quantity: 1 },
    ],
  });
  assert.match(String(error), /ارزهای متفاوت/);
  assert.equal(fake.state.orders.length, 0);
  assert.equal(fake.state.carts.get(userId)?.items.length, 2);
});

test('checkout rolls back order and idempotency data if cart clearing fails', async () => {
  const fake = new FakePrisma([item()]);
  fake.failAt = 'cart-clear';
  await assert.rejects(
    serviceFor(fake).createOrder(userId, 'rollback-key-123', checkoutInput()),
    /injected cart clear failure/,
  );
  assert.equal(fake.state.orders.length, 0);
  assert.equal(fake.state.requests.size, 0);
  assert.equal(fake.state.carts.get(userId)?.items.length, 1);
});

test('checkout returns the original order for a matching key and rejects changed requests', async () => {
  const fake = new FakePrisma([item()]);
  const service = serviceFor(fake);
  const first = await service.createOrder(userId, 'same-key-123456', checkoutInput());
  const retry = await service.createOrder(userId, 'same-key-123456', checkoutInput());
  assert.equal(retry.orderId, first.orderId);
  assert.equal(fake.state.orders.length, 1);
  assert.match(
    String(await rejectCheckout(service, checkoutInput(cartItemId, 2), 'same-key-123456')),
    /کلید ثبت سفارش قبلاً/,
  );
});

test('concurrent retries with one idempotency key create only one order', async () => {
  const fake = new FakePrisma([item()]);
  const service = serviceFor(fake);
  const [first, second] = await Promise.all([
    service.createOrder(userId, 'concurrent-key-123', checkoutInput()),
    service.createOrder(userId, 'concurrent-key-123', checkoutInput()),
  ]);
  assert.equal(first.orderId, second.orderId);
  assert.equal(fake.state.orders.length, 1);
  assert.equal(fake.state.requests.size, 1);
});

test('customer order list is scoped to the authenticated user and returns safe summaries', async () => {
  const expectedOrder = { ...makeOrder(largePrice, []), payments: [], cancellationRequests: [] };
  let where: unknown;
  const database = {
    order: {
      findMany: async (input: { where: unknown }) => {
        where = input.where;
        return [expectedOrder];
      },
      count: async (input: { where: unknown }) => {
        assert.deepEqual(input.where, { userId });
        return 1;
      },
    },
    $transaction: async (queries: Promise<unknown>[]) => Promise.all(queries),
  } as unknown as PrismaService;
  const service = new CheckoutService(database, {} as BookingService);

  const result = await service.listCustomerOrders(userId, { page: 1, pageSize: 20 });
  assert.deepEqual(where, { userId });
  assert.equal(result.data[0]?.orderId, expectedOrder.id);
  assert.equal(result.data[0]?.totalAmount, largePrice.toString());
  assert.deepEqual(result.data[0]?.items, []);
  assert.equal(result.pagination.total, 1);
});

test('a different customer cannot submit another customer’s cart item', async () => {
  const otherUserId = randomUUID();
  const fake = new FakePrisma([item()]);
  const error = await rejectCheckout(
    serviceFor(fake),
    checkoutInput(),
    'other-customer-key',
    otherUserId,
  );
  assert.match(String(error), /سبد خرید خالی/);
  assert.equal(fake.state.carts.get(userId)?.items.length, 1);
  assert.equal(fake.state.orders.length, 0);
});

test('duplicate cart item identifiers are rejected before checkout', async () => {
  const fake = new FakePrisma([item()]);
  const error = await rejectCheckout(serviceFor(fake), {
    items: [
      { cartItemId, quantity: 3 },
      { cartItemId, quantity: 3 },
    ],
  });
  assert.match(String(error), /فقط یک‌بار/);
  assert.equal(fake.state.carts.get(userId)?.items.length, 1);
});
