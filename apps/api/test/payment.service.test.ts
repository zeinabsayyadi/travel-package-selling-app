import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import test from 'node:test';
import type { RuntimeEnvironment } from '../src/config/environment.js';
import type { PaymentStatus } from '../src/generated/prisma/enums.js';
import type { BookingService } from '../src/bookings/booking.service.js';
import type { PrismaService } from '../src/database/prisma.service.js';
import { PaymentService } from '../src/payments/payment.service.js';
import type { ZarinPalProvider } from '../src/payments/zarinpal.provider.js';

const userId = randomUUID();

interface TestOrder {
  id: string;
  userId: string;
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED';
  totalAmount: bigint;
  currencyCode: string;
}

interface TestPayment {
  id: string;
  orderId: string;
  amount: bigint;
  currencyCode: string;
  status: PaymentStatus;
  provider: string;
  providerRef: string | null;
  providerAuthority: string | null;
  providerAmount: bigint | null;
  providerCurrencyCode: string | null;
  failureCode: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface TestState {
  order: TestOrder;
  payments: Map<string, TestPayment>;
  orderEvents: Array<{ previousStatus: string | null; newStatus: string | null }>;
}

class FakePrisma {
  readonly state: TestState;
  private queue = Promise.resolve();

  constructor(order: Partial<TestOrder> = {}) {
    this.state = {
      order: {
        id: randomUUID(),
        userId,
        status: 'PENDING',
        totalAmount: 15_000n,
        currencyCode: 'TOM',
        ...order,
      },
      payments: new Map(),
      orderEvents: [],
    };
  }

  async $transaction<T>(
    operation: ((transaction: unknown) => Promise<T>) | Array<Promise<unknown>>,
  ): Promise<T> {
    if (Array.isArray(operation)) return (await Promise.all(operation)) as T;
    const previous = this.queue;
    let release!: () => void;
    this.queue = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      return await operation(this.transaction());
    } finally {
      release();
    }
  }

  readonly payment = {
    findFirst: async ({ where }: { where: Record<string, unknown> }) => this.findPayment(where),
    findUniqueOrThrow: async ({ where }: { where: { id: string } }) => {
      const payment = this.state.payments.get(where.id);
      if (!payment) throw new Error('Payment not found.');
      return this.paymentRecord(payment);
    },
    create: async ({ data }: { data: Omit<TestPayment, 'id' | 'createdAt' | 'updatedAt'> }) =>
      this.createPayment(data),
    update: async ({ where, data }: { where: { id: string }; data: Partial<TestPayment> }) =>
      this.updatePayment(where.id, data),
    updateMany: async ({
      where,
      data,
    }: {
      where: { id: string; status: PaymentStatus; providerAuthority: null };
      data: Partial<TestPayment>;
    }) => {
      const payment = this.state.payments.get(where.id);
      if (
        !payment ||
        payment.status !== where.status ||
        payment.providerAuthority !== where.providerAuthority
      ) {
        return { count: 0 };
      }
      this.updatePayment(where.id, data);
      return { count: 1 };
    },
  };

  private transaction() {
    return {
      $queryRaw: async (query: { values: unknown[] }) => {
        const id = String(query.values[0]);
        return id === this.state.order.id || this.state.payments.has(id) ? [{ id }] : [];
      },
      order: {
        findUniqueOrThrow: async ({ where }: { where: { id: string } }) => {
          if (this.state.order.id !== where.id) throw new Error('Order not found.');
          return { ...this.state.order };
        },
        update: async ({ data }: { data: Partial<TestOrder> }) => {
          Object.assign(this.state.order, data);
          return { ...this.state.order };
        },
      },
      payment: {
        findFirst: async ({ where }: { where: Record<string, unknown> }) => this.findPayment(where),
        findUniqueOrThrow: async ({ where }: { where: { id: string } }) => {
          const payment = this.state.payments.get(where.id);
          if (!payment) throw new Error('Payment not found.');
          return this.paymentRecord(payment);
        },
        create: async ({ data }: { data: Omit<TestPayment, 'id' | 'createdAt' | 'updatedAt'> }) =>
          this.createPayment(data),
        update: async ({ where, data }: { where: { id: string }; data: Partial<TestPayment> }) =>
          this.updatePayment(where.id, data),
      },
      orderEvent: {
        create: async ({ data }: { data: { previousStatus?: string; newStatus?: string } }) => {
          this.state.orderEvents.push({
            previousStatus: data.previousStatus ?? null,
            newStatus: data.newStatus ?? null,
          });
        },
      },
    };
  }

  private findPayment(where: Record<string, unknown>) {
    if (typeof where.id === 'string') {
      const payment = this.state.payments.get(where.id);
      if (!payment || !this.matches(payment, where)) return null;
      const orderFilter = where.order as { is?: { userId?: string } } | undefined;
      if (orderFilter?.is?.userId && orderFilter.is.userId !== this.state.order.userId) return null;
      return this.paymentRecord(payment);
    }
    return (
      [...this.state.payments.values()].find((payment) => this.matches(payment, where)) ?? null
    );
  }

  private matches(payment: TestPayment, where: Record<string, unknown>): boolean {
    return Object.entries(where).every(([key, value]) => {
      if (key === 'order') return true;
      return payment[key as keyof TestPayment] === value;
    });
  }

  private createPayment(data: Omit<TestPayment, 'id' | 'createdAt' | 'updatedAt'>): { id: string } {
    const now = new Date();
    const payment: TestPayment = {
      id: randomUUID(),
      ...data,
      providerRef: data.providerRef ?? null,
      providerAuthority: data.providerAuthority ?? null,
      providerAmount: data.providerAmount ?? null,
      providerCurrencyCode: data.providerCurrencyCode ?? null,
      failureCode: data.failureCode ?? null,
      createdAt: now,
      updatedAt: now,
    };
    this.state.payments.set(payment.id, payment);
    return { id: payment.id };
  }

  private updatePayment(id: string, data: Partial<TestPayment>): TestPayment {
    const payment = this.state.payments.get(id);
    if (!payment) throw new Error('Payment not found.');
    Object.assign(payment, data, { updatedAt: new Date() });
    return payment;
  }

  private paymentRecord(payment: TestPayment) {
    return { ...payment, order: { ...this.state.order } };
  }
}

function harness(
  options: {
    order?: Partial<TestOrder>;
    requestFails?: boolean;
    verification?: { code: number; referenceId: string | null; amount: string | null };
    verificationFails?: boolean;
    readiness?: {
      ZARINPAL_ENABLED?: boolean;
      ZARINPAL_SANDBOX?: boolean;
      ZARINPAL_MERCHANT_ID?: string | null;
      ZARINPAL_CALLBACK_URL?: string | null;
    };
  } = {},
) {
  const database = new FakePrisma(options.order);
  const requests: Array<{ amountInRial: bigint; callbackUrl: string }> = [];
  let requestCalls = 0;
  let verificationCalls = 0;
  let bookingCalls = 0;
  const provider = {
    async requestPayment(input: { amountInRial: bigint; callbackUrl: string }) {
      requests.push(input);
      requestCalls += 1;
      if (options.requestFails && requestCalls === 1) {
        throw new ServiceUnavailableException('gateway unavailable');
      }
      return {
        authority: `AUTHORITY-${requestCalls}`,
        redirectUrl: `https://sandbox.zarinpal.com/pg/StartPay/AUTHORITY-${requestCalls}`,
      };
    },
    redirectUrl(authority: string) {
      return `https://sandbox.zarinpal.com/pg/StartPay/${authority}`;
    },
    async verifyPayment(_authority: string, amountInRial: bigint) {
      verificationCalls += 1;
      if (options.verificationFails) {
        throw new ServiceUnavailableException('gateway unavailable');
      }
      return (
        options.verification ?? {
          code: 100,
          referenceId: 'ZP-REF-123',
          amount: amountInRial.toString(10),
        }
      );
    },
  } as unknown as ZarinPalProvider;
  const bookings = {
    async ensureBookingsForOrder() {
      bookingCalls += 1;
    },
  } as unknown as BookingService;
  const values = {
    ZARINPAL_ENABLED: true,
    ZARINPAL_SANDBOX: true,
    ZARINPAL_MERCHANT_ID: 'merchant-secret-for-tests',
    ZARINPAL_CALLBACK_URL: 'https://api.example.test/api/v1/payments/zarinpal/callback',
    CORS_ORIGINS: ['https://market.example.test'],
    ...options.readiness,
  };
  const config = {
    get(key: keyof typeof values) {
      return values[key];
    },
  } as unknown as ConfigService<RuntimeEnvironment, true>;
  return {
    database,
    requests,
    provider,
    service: new PaymentService(database as unknown as PrismaService, provider, bookings, config),
    get requestCalls() {
      return requestCalls;
    },
    get verificationCalls() {
      return verificationCalls;
    },
    get bookingCalls() {
      return bookingCalls;
    },
  };
}

test('ZarinPal readiness reports missing setting names without exposing credentials', () => {
  const app = harness({
    readiness: {
      ZARINPAL_ENABLED: false,
      ZARINPAL_MERCHANT_ID: null,
      ZARINPAL_CALLBACK_URL: null,
    },
  });
  const readiness = app.service.getZarinPalReadiness();

  assert.deepEqual(readiness, {
    ready: false,
    enabled: false,
    sandbox: true,
    missingSettings: ['ZARINPAL_MERCHANT_ID', 'ZARINPAL_CALLBACK_URL'],
    callbackReachability: 'not_checked',
  });
  assert.doesNotMatch(JSON.stringify(readiness), /merchant-secret-for-tests/);
});

test('ZarinPal readiness reports configured sandbox mode without credential values', () => {
  const readiness = harness().service.getZarinPalReadiness();

  assert.deepEqual(readiness, {
    ready: true,
    enabled: true,
    sandbox: true,
    missingSettings: [],
    callbackReachability: 'not_checked',
  });
  assert.doesNotMatch(JSON.stringify(readiness), /merchant-secret-for-tests/);
});

test('payment initiation stores exact Toman and Rial amounts and reuses a pending gateway request', async () => {
  const app = harness({ order: { totalAmount: 15_000n } });
  const first = await app.service.initiateOrderPayment(userId, app.database.state.order.id);
  const second = await app.service.initiateOrderPayment(userId, app.database.state.order.id);
  const payment = [...app.database.state.payments.values()][0]!;

  assert.equal(first.amount, '15000');
  assert.equal(first.currencyCode, 'TOM');
  assert.equal(first.redirectUrl, second.redirectUrl);
  assert.equal(payment.amount, 15_000n);
  assert.equal(payment.providerAmount, 150_000n);
  assert.equal(payment.providerCurrencyCode, 'IRR');
  assert.equal(app.requestCalls, 1);
  assert.ok(new URL(app.requests[0]!.callbackUrl).searchParams.has('paymentId'));
});

test('gateway request failure marks only the attempt failed and permits an explicit retry', async () => {
  const app = harness({ requestFails: true });
  const orderId = app.database.state.order.id;
  await assert.rejects(app.service.initiateOrderPayment(userId, orderId), /gateway unavailable/);
  const failed = [...app.database.state.payments.values()][0]!;
  assert.equal(failed.status, 'FAILED');
  assert.equal(failed.failureCode, 'REQUEST_FAILED');
  assert.equal(app.bookingCalls, 0);

  await app.service.initiateOrderPayment(userId, orderId);
  assert.equal(app.database.state.payments.size, 2);
  assert.equal(app.requestCalls, 2);
});

test('successful verification confirms the order and materializes bookings exactly once', async () => {
  const app = harness();
  const initiated = await app.service.initiateOrderPayment(userId, app.database.state.order.id);
  const callback = {
    paymentId: initiated.paymentId,
    authority: 'AUTHORITY-1',
    status: 'OK',
  };

  assert.deepEqual(await app.service.handleCallback(callback), {
    status: 'success',
    paymentId: initiated.paymentId,
  });
  assert.deepEqual(await app.service.handleCallback(callback), {
    status: 'success',
    paymentId: initiated.paymentId,
  });
  assert.equal([...app.database.state.payments.values()][0]?.status, 'SUCCEEDED');
  assert.equal(app.database.state.order.status, 'CONFIRMED');
  assert.equal(app.database.state.orderEvents.length, 1);
  assert.equal(app.verificationCalls, 1);
  assert.equal(app.bookingCalls, 1);
});

test('ZarinPal already-verified response settles a pending record without duplicate fulfilment', async () => {
  const app = harness({
    verification: { code: 101, referenceId: 'ZP-REF-101', amount: null },
  });
  const initiated = await app.service.initiateOrderPayment(userId, app.database.state.order.id);
  const result = await app.service.handleCallback({
    paymentId: initiated.paymentId,
    authority: 'AUTHORITY-1',
    status: 'OK',
  });

  assert.equal(result.status, 'success');
  assert.equal([...app.database.state.payments.values()][0]?.providerRef, 'ZP-REF-101');
  assert.equal(app.bookingCalls, 1);
});

test('failed verification leaves the order pending and creates no bookings', async () => {
  const app = harness({
    verification: { code: 400, referenceId: null, amount: null },
  });
  const initiated = await app.service.initiateOrderPayment(userId, app.database.state.order.id);
  const result = await app.service.handleCallback({
    paymentId: initiated.paymentId,
    authority: 'AUTHORITY-1',
    status: 'OK',
  });

  assert.equal(result.status, 'failed');
  assert.equal([...app.database.state.payments.values()][0]?.failureCode, 'VERIFICATION_FAILED');
  assert.equal(app.database.state.order.status, 'PENDING');
  assert.equal(app.bookingCalls, 0);
});

test('customer cancellation is persisted without gateway verification or fulfilment', async () => {
  const app = harness();
  const initiated = await app.service.initiateOrderPayment(userId, app.database.state.order.id);
  const result = await app.service.handleCallback({
    paymentId: initiated.paymentId,
    authority: 'AUTHORITY-1',
    status: 'NOK',
  });

  assert.equal(result.status, 'cancelled');
  assert.equal([...app.database.state.payments.values()][0]?.failureCode, 'CUSTOMER_CANCELLED');
  assert.equal(app.verificationCalls, 0);
  assert.equal(app.bookingCalls, 0);
});

test('unknown or mismatched callback authority cannot alter a payment', async () => {
  const app = harness();
  const initiated = await app.service.initiateOrderPayment(userId, app.database.state.order.id);
  const result = await app.service.handleCallback({
    paymentId: initiated.paymentId,
    authority: 'OTHER-AUTHORITY',
    status: 'OK',
  });

  assert.deepEqual(result, { status: 'invalid', paymentId: null });
  assert.equal([...app.database.state.payments.values()][0]?.status, 'PENDING');
  assert.equal(app.verificationCalls, 0);
  assert.equal(app.bookingCalls, 0);
});

test('malformed callback status does not alter a payment', async () => {
  const app = harness();
  const initiated = await app.service.initiateOrderPayment(userId, app.database.state.order.id);
  const result = await app.service.handleCallback({
    paymentId: initiated.paymentId,
    authority: 'AUTHORITY-1',
    status: 'SUCCESS',
  });

  assert.deepEqual(result, { status: 'invalid', paymentId: null });
  assert.equal([...app.database.state.payments.values()][0]?.status, 'PENDING');
  assert.equal(app.verificationCalls, 0);
  assert.equal(app.bookingCalls, 0);
});

test('a stored Toman/Rial amount mismatch prevents gateway verification', async () => {
  const app = harness();
  const initiated = await app.service.initiateOrderPayment(userId, app.database.state.order.id);
  [...app.database.state.payments.values()][0]!.providerAmount = 150_001n;
  const result = await app.service.handleCallback({
    paymentId: initiated.paymentId,
    authority: 'AUTHORITY-1',
    status: 'OK',
  });

  assert.equal(result.status, 'failed');
  assert.equal([...app.database.state.payments.values()][0]?.failureCode, 'AMOUNT_MISMATCH');
  assert.equal(app.verificationCalls, 0);
  assert.equal(app.bookingCalls, 0);
});

test('a payment amount that no longer matches its order is not verified', async () => {
  const app = harness();
  const initiated = await app.service.initiateOrderPayment(userId, app.database.state.order.id);
  app.database.state.order.totalAmount += 1n;
  const result = await app.service.handleCallback({
    paymentId: initiated.paymentId,
    authority: 'AUTHORITY-1',
    status: 'OK',
  });

  assert.equal(result.status, 'failed');
  assert.equal([...app.database.state.payments.values()][0]?.failureCode, 'AMOUNT_MISMATCH');
  assert.equal(app.verificationCalls, 0);
  assert.equal(app.bookingCalls, 0);
});

test('temporary verification failure remains pending and can be verified later', async () => {
  const options = { verificationFails: true };
  const app = harness(options);
  const initiated = await app.service.initiateOrderPayment(userId, app.database.state.order.id);
  const callback = {
    paymentId: initiated.paymentId,
    authority: 'AUTHORITY-1',
    status: 'OK',
  };
  assert.equal((await app.service.handleCallback(callback)).status, 'verification_pending');
  assert.equal([...app.database.state.payments.values()][0]?.status, 'PENDING');
  assert.equal(app.bookingCalls, 0);

  options.verificationFails = false;
  assert.equal(
    (await app.service.retryCustomerVerification(userId, initiated.paymentId)).status,
    'success',
  );
  assert.equal(app.bookingCalls, 1);
});

test('verification amount mismatch fails without confirming the order or creating bookings', async () => {
  const app = harness({
    verification: { code: 100, referenceId: 'ZP-REF-123', amount: '149999' },
  });
  const initiated = await app.service.initiateOrderPayment(userId, app.database.state.order.id);
  const result = await app.service.handleCallback({
    paymentId: initiated.paymentId,
    authority: 'AUTHORITY-1',
    status: 'OK',
  });

  assert.equal(result.status, 'failed');
  assert.equal([...app.database.state.payments.values()][0]?.failureCode, 'VERIFICATION_FAILED');
  assert.equal(app.database.state.order.status, 'PENDING');
  assert.equal(app.bookingCalls, 0);
});

test('concurrent valid callbacks settle once and create one fulfilment set', async () => {
  const app = harness();
  const initiated = await app.service.initiateOrderPayment(userId, app.database.state.order.id);
  const callback = {
    paymentId: initiated.paymentId,
    authority: 'AUTHORITY-1',
    status: 'OK',
  };
  const results = await Promise.all([
    app.service.handleCallback(callback),
    app.service.handleCallback(callback),
  ]);

  assert.deepEqual(
    results.map(({ status }) => status),
    ['success', 'success'],
  );
  assert.equal(app.database.state.payments.size, 1);
  assert.equal(app.database.state.orderEvents.length, 1);
  assert.equal(app.bookingCalls, 1);
});

test('payment status lookup is scoped to the owning account', async () => {
  const app = harness();
  const initiated = await app.service.initiateOrderPayment(userId, app.database.state.order.id);
  await assert.rejects(
    app.service.getCustomerPayment(randomUUID(), initiated.paymentId),
    /پرداخت پیدا نشد/,
  );
});
