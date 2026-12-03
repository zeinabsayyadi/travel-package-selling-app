import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cartEligibility } from './cart-eligibility.ts';
import type { Product } from '@/types/catalog';

function product(type: Product['type'], extras: Partial<Product> = {}): Product {
  return {
    id: 'product',
    type,
    title: 'Test',
    slug: 'test',
    description: null,
    priceAmount: '1',
    currencyCode: 'TOM',
    isFeatured: false,
    createdAt: new Date().toISOString(),
    images: [],
    destinations: [],
    flight: null,
    accommodation: null,
    activity: null,
    tripPackage: null,
    ...extras,
  };
}

test('cart eligibility permits packages and only future, ordered flights', () => {
  const now = new Date('2030-01-01T00:00:00.000Z');
  assert.deepEqual(
    cartEligibility(
      product('TRIP_PACKAGE', {
        tripPackage: {
          durationDays: 2,
          includedServices: [],
          excludedServices: [],
          itinerary: [],
          unassignedComponents: [],
        },
      }),
      now,
    ),
    { supported: true },
  );
  assert.deepEqual(
    cartEligibility(
      product('FLIGHT', {
        flight: {
          airline: 'A',
          flightNumber: null,
          originCode: 'THR',
          destinationCode: 'KIH',
          departureAt: '2030-01-02T00:00:00.000Z',
          arrivalAt: '2030-01-02T01:00:00.000Z',
          durationMinutes: 60,
          cabinClass: null,
          baggageInformation: null,
        },
      }),
      now,
    ),
    { supported: true },
  );
  assert.equal(
    cartEligibility(
      product('FLIGHT', {
        flight: {
          airline: 'A',
          flightNumber: null,
          originCode: 'THR',
          destinationCode: 'KIH',
          departureAt: '2029-12-31T00:00:00.000Z',
          arrivalAt: '2030-01-02T01:00:00.000Z',
          durationMinutes: 60,
          cabinClass: null,
          baggageInformation: null,
        },
      }),
      now,
    ).supported,
    false,
  );
});

test('cart eligibility explains product types lacking required booking selections', () => {
  const accommodation = cartEligibility(product('ACCOMMODATION'));
  const activity = cartEligibility(product('ACTIVITY'));
  assert.equal(accommodation.supported, false);
  assert.equal(activity.supported, false);
  if (!accommodation.supported) assert.match(accommodation.reason, /تاریخ اقامت/);
  if (!activity.supported) assert.match(activity.reason, /زمان‌بندی/);
});
