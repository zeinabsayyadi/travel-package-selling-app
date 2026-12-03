import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setAccessToken } from './auth-client.ts';
import {
  addCartProduct,
  clearCart,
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
