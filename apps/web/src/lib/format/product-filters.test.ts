import assert from 'node:assert/strict';
import test from 'node:test';
import { countActiveProductFilters } from './product-filters.ts';

test('active filter count groups each price and duration range as one filter', () => {
  assert.equal(countActiveProductFilters({}), 0);
  assert.equal(
    countActiveProductFilters({
      minPrice: '200',
      maxPrice: '800',
      minDurationDays: 2,
      maxDurationDays: 5,
    }),
    2,
  );
  assert.equal(
    countActiveProductFilters({ search: ' یزد ', type: 'FLIGHT', destinationId: 'city-id' }),
    3,
  );
});
