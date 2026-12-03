import assert from 'node:assert/strict';
import test from 'node:test';
import { countActiveProductFilters, replaceProductTypeParam } from './product-filters.ts';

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

test('product type URL replacement replaces the old type and preserves other filters', () => {
  const href = replaceProductTypeParam(
    '?type=TRIP_PACKAGE&type=FLIGHT&search=یزد&destinationId=city&page=3',
    'ACTIVITY',
  );
  const url = new URL(href, 'http://localhost');
  assert.equal(url.searchParams.get('type'), 'ACTIVITY');
  assert.equal(url.searchParams.getAll('type').length, 1);
  assert.equal(url.searchParams.get('search'), 'یزد');
  assert.equal(url.searchParams.get('destinationId'), 'city');
  assert.equal(url.searchParams.has('page'), false);

  const allTypesHref = replaceProductTypeParam('?type=FLIGHT&search=یزد', '');
  const allTypesUrl = new URL(allTypesHref, 'http://localhost');
  assert.equal(allTypesUrl.searchParams.has('type'), false);
  assert.equal(allTypesUrl.searchParams.get('search'), 'یزد');
});
