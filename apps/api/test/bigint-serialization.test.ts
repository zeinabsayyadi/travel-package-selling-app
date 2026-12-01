import assert from 'node:assert/strict';
import { test } from 'node:test';
import { serializeBigInts } from '../src/common/bigint-serialization.interceptor.js';

test('serializes large and nested BigInt amounts as exact decimal strings', () => {
  const amount = 9_007_199_254_740_993_123_456_789n;
  const serialized = serializeBigInts({
    amount,
    nested: [{ amount: -amount }],
  });

  assert.equal(
    JSON.stringify(serialized),
    '{"amount":"9007199254740993123456789","nested":[{"amount":"-9007199254740993123456789"}]}',
  );
});

test('leaves dates intact for the framework JSON date representation', () => {
  const date = new Date('2026-12-01T00:00:00.000Z');

  assert.strictEqual((serializeBigInts({ date }) as { date: Date }).date, date);
});
