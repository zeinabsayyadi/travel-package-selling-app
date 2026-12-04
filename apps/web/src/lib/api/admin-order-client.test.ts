import assert from 'node:assert/strict';
import test from 'node:test';
import { setAccessToken } from './auth-client.ts';
import {
  changeAdminOrderStatus,
  decideAdminCancellationRequest,
  getAdminCancellationRequests,
  getAdminOrders,
} from './admin-order-client.ts';

const originalFetch = globalThis.fetch;

test('admin order requests encode operational filters and preserve exact monetary strings', async () => {
  let requestUrl = '';
  globalThis.fetch = async (input) => {
    requestUrl = String(input);
    return new Response(
      JSON.stringify({
        data: [{ totalAmount: '9007199254740995' }],
        pagination: { page: 2, pageSize: 10, total: 11, pageCount: 2 },
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  };
  setAccessToken('in-memory-access-token');
  try {
    const result = await getAdminOrders({
      page: 2,
      pageSize: 10,
      search: ' Customer ',
      status: 'PENDING',
      paymentStatus: 'SUCCEEDED',
      createdFrom: '2026-12-01T00:00:00.000Z',
      sortBy: 'totalAmount',
      sortOrder: 'asc',
    });
    const url = new URL(requestUrl);
    assert.equal(url.pathname, '/api/v1/admin/orders');
    assert.equal(url.searchParams.get('search'), 'Customer');
    assert.equal(url.searchParams.get('status'), 'PENDING');
    assert.equal(url.searchParams.get('paymentStatus'), 'SUCCEEDED');
    assert.equal(url.searchParams.get('createdFrom'), '2026-12-01T00:00:00.000Z');
    assert.equal(url.searchParams.get('sortBy'), 'totalAmount');
    assert.equal(result.data[0]?.totalAmount, '9007199254740995');
  } finally {
    setAccessToken(null);
    globalThis.fetch = originalFetch;
  }
});

test('admin actions submit only explicit status and cancellation decision data', async () => {
  const requests: Array<{ url: string; init?: RequestInit }> = [];
  globalThis.fetch = async (input, init) => {
    requests.push({ url: String(input), init });
    return new Response(JSON.stringify({ status: 'PENDING' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  };
  setAccessToken('in-memory-access-token');
  try {
    await changeAdminOrderStatus('order-id', 'CONFIRMED', ' Reviewed ');
    await getAdminCancellationRequests({ page: 2, search: ' Customer ', status: 'PENDING' });
    await decideAdminCancellationRequest(
      'request-id',
      'REJECTED',
      ' Supplier availability not confirmed ',
    );

    assert.equal(new URL(requests[0]!.url).pathname, '/api/v1/admin/orders/order-id/status');
    assert.deepEqual(JSON.parse(String(requests[0]!.init?.body)), {
      status: 'CONFIRMED',
      note: 'Reviewed',
    });
    const queueUrl = new URL(requests[1]!.url);
    assert.equal(queueUrl.pathname, '/api/v1/admin/orders/cancellations');
    assert.equal(queueUrl.searchParams.get('search'), 'Customer');
    assert.equal(queueUrl.searchParams.get('page'), '2');
    assert.deepEqual(JSON.parse(String(requests[2]!.init?.body)), {
      status: 'REJECTED',
      decisionReason: ' Supplier availability not confirmed ',
    });
  } finally {
    setAccessToken(null);
    globalThis.fetch = originalFetch;
  }
});
