import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setAccessToken } from './auth-client.ts';
import {
  addCartProduct,
  clearCart,
  createCheckoutOrder,
  getCart,
  removeCartItem,
  setCartItemQuantity,
} from './cart-client.ts';

const originalFetch = globalThis.fetch;

test('cart client uses authenticated cart routes and accepts an empty persistent cart', async () => {
  const requests: Array<{ url: string; method: string; body: string | undefined }> = [];
  globalThis.fetch = async (input, init) => {
    requests.push({
      url: String(input),
      method: init?.method ?? 'GET',
      body: typeof init?.body === 'string' ? init.body : undefined,
    });
    if (init?.method === 'DELETE')
      return new Response(JSON.stringify({ success: true }), { status: 200 });
    const emptyCart = {
      id: 'cart-id',
      items: [],
      itemCount: 0,
      subtotals: [],
      updatedAt: '2030-01-01T00:00:00.000Z',
    };
    return new Response(JSON.stringify(emptyCart), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  };
  setAccessToken('in-memory-access-token');
  try {
    assert.equal((await getCart()).itemCount, 0);
    await addCartProduct('product-id', 2);
    await setCartItemQuantity('item-id', 3);
    await removeCartItem('item-id');
    await clearCart();
    assert.deepEqual(
      requests.map(({ method, url }) => [method, new URL(url).pathname]),
      [
        ['GET', '/api/v1/cart'],
        ['POST', '/api/v1/cart/items'],
        ['PATCH', '/api/v1/cart/items/item-id'],
        ['DELETE', '/api/v1/cart/items/item-id'],
        ['DELETE', '/api/v1/cart/items'],
      ],
    );
    assert.deepEqual(JSON.parse(requests[1]!.body!), { productId: 'product-id', quantity: 2 });
    assert.deepEqual(JSON.parse(requests[2]!.body!), { quantity: 3 });
  } finally {
    setAccessToken(null);
    globalThis.fetch = originalFetch;
  }
});

test('checkout client sends only reviewed cart rows and preserves the idempotency key', async () => {
  let requestUrl = '';
  let requestInit: RequestInit | undefined;
  globalThis.fetch = async (input, init) => {
    requestUrl = String(input);
    requestInit = init;
    return new Response(
      JSON.stringify({
        orderId: 'order-id',
        orderReference: 'ORDER-ID',
        status: 'PENDING',
        totalAmount: '27021597764222985',
        currencyCode: 'TOM',
        createdAt: '2030-01-01T00:00:00.000Z',
        items: [],
      }),
      { status: 201, headers: { 'content-type': 'application/json' } },
    );
  };
  setAccessToken('in-memory-access-token');
  try {
    const order = await createCheckoutOrder(
      [{ cartItemId: 'cart-item-id', quantity: 3 }],
      'retry-key-123456',
    );
    assert.equal(new URL(requestUrl).pathname, '/api/v1/checkout');
    assert.equal(new Headers(requestInit?.headers).get('idempotency-key'), 'retry-key-123456');
    assert.deepEqual(JSON.parse(String(requestInit?.body)), {
      items: [{ cartItemId: 'cart-item-id', quantity: 3 }],
    });
    assert.equal(order.status, 'PENDING');
  } finally {
    setAccessToken(null);
    globalThis.fetch = originalFetch;
  }
});
