import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatJalaliDate, formatJalaliDateTime } from './date.ts';

test('formats API timestamps in the Jalali calendar and Tehran timezone', () => {
  assert.match(formatJalaliDate('2024-03-19T22:00:00.000Z') ?? '', /۱۴۰۳/);
  assert.match(formatJalaliDateTime('2024-03-19T22:00:00.000Z') ?? '', /۱۴۰۳/);
});

test('returns no date for missing or invalid values', () => {
  assert.equal(formatJalaliDate(null), null);
  assert.equal(formatJalaliDate('not-a-date'), null);
  assert.equal(formatJalaliDateTime(undefined), null);
});
