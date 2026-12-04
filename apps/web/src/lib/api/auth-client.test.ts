import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  authenticatedFetch,
  hasAccessToken,
  refreshCustomerSession,
  setAccessToken,
} from './auth-client.ts';

const originalFetch = globalThis.fetch;

test('session restore coalesces concurrent refreshes and uses the HttpOnly cookie transport', async () => {
  let calls = 0;
  globalThis.fetch = async (_input, init) => {
    calls += 1;
    await new Promise((resolve) => setTimeout(resolve, 5));
    assert.equal(init?.credentials, 'include');
    return new Response(
      JSON.stringify({
        accessToken: 'short-lived-access-token',
        tokenType: 'Bearer',
        expiresIn: 600,
        user: {
          id: 'customer',
          fullName: 'Customer',
          email: null,
          phone: null,
          roles: ['CUSTOMER'],
          permissions: ['products.read'],
        },
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  };
  setAccessToken(null);
  try {
    const [first, second] = await Promise.all([refreshCustomerSession(), refreshCustomerSession()]);
    assert.equal(calls, 1);
    assert.equal(first?.accessToken, 'short-lived-access-token');
    assert.equal(second?.user.id, 'customer');
    assert.equal(hasAccessToken(), true);
  } finally {
    setAccessToken(null);
    globalThis.fetch = originalFetch;
  }
});

test('failed refresh after an expired access token rejects and clears module-memory token', async () => {
  setAccessToken('expired-access-token');
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return calls === 1 ? new Response('', { status: 401 }) : new Response('', { status: 401 });
  };
  try {
    await assert.rejects(() => authenticatedFetch('/cart'), /نشست شما پایان یافته است/);
    assert.equal(hasAccessToken(), false);
  } finally {
    setAccessToken(null);
    globalThis.fetch = originalFetch;
  }
});
