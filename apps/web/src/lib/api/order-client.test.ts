import assert from 'node:assert/strict';
import test from 'node:test';
import { setAccessToken } from './auth-client.ts';
import {
  customerOrderBookingProgressLabel,
  customerCancellationRequestLabel,
  customerOrderStatusLabels,
  customerPaymentStatusLabel,
  getCustomerOrder,
  listCustomerOrders,
  requestCustomerOrderCancellation,
} from './order-client.ts';

const originalFetch = globalThis.fetch;

test('customer order list supports pagination and status filters', async () => {
  let requestUrl = '';
  globalThis.fetch = async (input) => {
    requestUrl = String(input);
    return new Response(
      JSON.stringify({
        data: [],
        pagination: { page: 2, pageSize: 10, total: 11, pageCount: 2 },
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  };
  setAccessToken('in-memory-access-token');
  try {
    const orders = await listCustomerOrders({ page: 2, pageSize: 10, status: 'PENDING' });
    const url = new URL(requestUrl);
    assert.equal(url.pathname, '/api/v1/checkout/orders/me');
    assert.equal(url.searchParams.get('page'), '2');
    assert.equal(url.searchParams.get('pageSize'), '10');
    assert.equal(url.searchParams.get('status'), 'PENDING');
    assert.equal(orders.pagination.total, 11);
  } finally {
    setAccessToken(null);
    globalThis.fetch = originalFetch;
  }
});

test('customer order details encode the reference and preserve exact snapshot amounts', async () => {
  let requestUrl = '';
  globalThis.fetch = async (input) => {
    requestUrl = String(input);
    return new Response(
      JSON.stringify({
        orderId: 'order-id',
        orderReference: 'ORDER-ID',
        status: 'PENDING',
        createdAt: '2030-01-01T00:00:00.000Z',
        totalAmount: '9007199254740995',
        currencyCode: 'TOM',
        paymentStatus: null,
        bookingProgress: 'MIXED',
        payments: [],
        cancellationRequests: [],
        items: [],
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  };
  setAccessToken('in-memory-access-token');
  try {
    const order = await getCustomerOrder('ORDER-ID');
    assert.equal(new URL(requestUrl).pathname, '/api/v1/checkout/orders/ORDER-ID');
    assert.equal(order.totalAmount, '9007199254740995');
    assert.equal(order.bookingProgress, 'MIXED');
  } finally {
    setAccessToken(null);
    globalThis.fetch = originalFetch;
  }
});

test('cancellation request client sends only the customer-provided reason', async () => {
  let requestUrl = '';
  let requestInit: RequestInit | undefined;
  globalThis.fetch = async (input, init) => {
    requestUrl = String(input);
    requestInit = init;
    return new Response(
      JSON.stringify({
        id: 'request-id',
        status: 'PENDING',
        reason: 'Travel plan changed',
        requestedAt: '2030-01-01T00:00:00.000Z',
        decidedAt: null,
      }),
      { status: 201, headers: { 'content-type': 'application/json' } },
    );
  };
  setAccessToken('in-memory-access-token');
  try {
    const request = await requestCustomerOrderCancellation('ORDER-ID', 'Travel plan changed');
    assert.equal(
      new URL(requestUrl).pathname,
      '/api/v1/checkout/orders/ORDER-ID/cancellation-requests',
    );
    assert.equal(requestInit?.method, 'POST');
    assert.deepEqual(JSON.parse(String(requestInit?.body)), { reason: 'Travel plan changed' });
    assert.equal(request.status, 'PENDING');
  } finally {
    setAccessToken(null);
    globalThis.fetch = originalFetch;
  }
});

test('customer order status labels keep order, payment, and booking states separate', () => {
  assert.equal(customerOrderStatusLabels.PENDING, 'در انتظار بررسی');
  assert.equal(customerPaymentStatusLabel(null), 'پرداختی ثبت نشده');
  assert.equal(customerPaymentStatusLabel('SUCCEEDED'), 'پرداخت موفق');
  assert.equal(customerOrderBookingProgressLabel('MIXED'), 'رزروها در وضعیت‌های متفاوت');
  assert.equal(customerOrderBookingProgressLabel('NONE'), 'رزروی ثبت نشده');
  assert.match(customerCancellationRequestLabel('APPROVED'), /بازپرداخت جداگانه است/);
});
