import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setAccessToken } from './auth-client.ts';
import { getAdminDashboardOverview } from './admin-dashboard-client.ts';

const originalFetch = globalThis.fetch;

test('dashboard client reads the protected overview without converting large monetary strings', async () => {
  let requestedUrl = '';
  globalThis.fetch = async (input) => {
    requestedUrl = String(input);
    return new Response(
      JSON.stringify({
        stats: {
          customerCount: 1,
          totalProducts: 0,
          publishedProducts: 0,
          draftProducts: 0,
          archivedProducts: 0,
          totalOrders: 0,
          pendingPaymentOrders: 0,
          paidOrders: 0,
          pendingBookingConfirmations: 0,
        },
        revenueByCurrency: [{ currencyCode: 'TOM', amount: '9007199254740993123' }],
        recentOrders: [],
        recentCustomers: [],
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  };
  setAccessToken('test-token');
  try {
    const result = await getAdminDashboardOverview();
    assert.match(requestedUrl, /\/admin\/dashboard\/overview$/);
    assert.equal(result.revenueByCurrency[0]?.amount, '9007199254740993123');
  } finally {
    setAccessToken(null);
    globalThis.fetch = originalFetch;
  }
});
