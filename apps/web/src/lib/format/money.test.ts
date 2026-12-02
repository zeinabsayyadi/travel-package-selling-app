import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatMoney } from './money.ts';

test('formats whole Toman exactly beyond JavaScript safe integer range', () => {
  assert.equal(formatMoney('9007199254740993123', 'TOM'), '۹٬۰۰۷٬۱۹۹٬۲۵۴٬۷۴۰٬۹۹۳٬۱۲۳ تومان');
});

test('formats other currencies using their ISO minor-unit precision', () => {
  assert.equal(formatMoney('12345', 'USD'), '۱۲۳٫۴۵ USD');
  assert.equal(formatMoney('12345', 'JPY'), '۱۲٬۳۴۵ JPY');
});

test('does not coerce malformed amount strings', () => {
  assert.equal(formatMoney('12.5', 'TOM'), 'قیمت نامشخص');
  assert.equal(formatMoney('9007199254740993123x', 'TOM'), 'قیمت نامشخص');
});
