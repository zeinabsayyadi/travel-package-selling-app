import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getProducts } from './client.ts';

const originalFetch = globalThis.fetch;

test('calls the public products endpoint with the documented exact query names', async () => {
  let requestedUrl = '';
  globalThis.fetch = async (input) => {
    requestedUrl = String(input);
    return new Response(
      JSON.stringify({
        data: [
          {
            id: 'product-id',
            type: 'ACTIVITY',
            title: 'تجربهٔ محلی',
            slug: 'local-experience',
            description: null,
            priceAmount: '9007199254740993123',
            currencyCode: 'TOM',
            isFeatured: false,
            createdAt: '2026-12-01T10:00:00.000Z',
            images: [],
            destinations: [],
            flight: null,
            accommodation: null,
            activity: {
              activityType: 'بازدید محلی',
              durationMinutes: null,
              meetingLocation: null,
              includedServices: [],
              excludedServices: [],
            },
            tripPackage: null,
          },
        ],
        pagination: { page: 2, pageSize: 12, total: 25, pageCount: 3 },
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  };

  try {
    const result = await getProducts({
      page: 2,
      pageSize: 12,
      search: 'یزد و کویر',
      minPrice: '9007199254740993123',
      currencyCode: 'TOM',
      sortBy: 'price',
      sortOrder: 'asc',
    });
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.data.data[0]?.priceAmount, '9007199254740993123');
    const url = new URL(requestedUrl);
    assert.equal(url.pathname, '/api/v1/products');
    assert.equal(url.searchParams.get('search'), 'یزد و کویر');
    assert.equal(url.searchParams.get('minPrice'), '9007199254740993123');
    assert.equal(url.searchParams.get('currencyCode'), 'TOM');
    assert.equal(url.searchParams.get('sortBy'), 'price');
    assert.equal(url.searchParams.get('sortOrder'), 'asc');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('returns API and network errors as typed results', async () => {
  try {
    globalThis.fetch = async () => new Response('', { status: 503 });
    const unavailable = await getProducts();
    assert.equal(unavailable.ok, false);
    if (!unavailable.ok) assert.equal(unavailable.status, 503);

    globalThis.fetch = async () => {
      throw new Error('network down');
    };
    const network = await getProducts();
    assert.equal(network.ok, false);
    if (!network.ok) assert.equal(network.status, null);

    globalThis.fetch = async () =>
      new Response(JSON.stringify({ malformed: true }), { status: 200 });
    const malformed = await getProducts();
    assert.equal(malformed.ok, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
