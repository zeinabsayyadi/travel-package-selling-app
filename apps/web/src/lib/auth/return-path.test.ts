import assert from 'node:assert/strict';
import { test } from 'node:test';
import { safeReturnPath } from './return-path.ts';

test('safeReturnPath preserves an internal destination and query', () => {
  assert.equal(safeReturnPath('/cart?from=product#items'), '/cart?from=product#items');
});

test('safeReturnPath rejects external, protocol-relative, and auth-loop destinations', () => {
  for (const candidate of [
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    '/login',
    '/register',
  ]) {
    assert.equal(safeReturnPath(candidate), '/account');
  }
});

test('safeReturnPath falls back for missing destinations', () => {
  assert.equal(safeReturnPath(undefined), '/account');
});
