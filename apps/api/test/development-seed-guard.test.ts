import assert from 'node:assert/strict';
import test from 'node:test';
import { assertDevelopmentSeedEnvironment } from '../prisma/development-seed-guard.js';

const localDevelopment = {
  NODE_ENV: 'development',
  PHASE41_DEV_SEED_CONFIRM: 'yes',
  DATABASE_URL: 'postgresql://dev:secret@127.0.0.1:5432/travel_platform?schema=public',
};

test('Phase 4.1 seed requires explicit development mode and confirmation', () => {
  assert.throws(
    () => assertDevelopmentSeedEnvironment({ ...localDevelopment, NODE_ENV: 'production' }),
    /only be seeded/,
  );
  assert.throws(
    () => assertDevelopmentSeedEnvironment({ ...localDevelopment, NODE_ENV: undefined }),
    /only be seeded/,
  );
  assert.throws(
    () =>
      assertDevelopmentSeedEnvironment({
        ...localDevelopment,
        PHASE41_DEV_SEED_CONFIRM: undefined,
      }),
    /CONFIRM=yes/,
  );
});

test('Phase 4.1 seed rejects non-local database targets and accepts loopback PostgreSQL', () => {
  assert.throws(
    () =>
      assertDevelopmentSeedEnvironment({
        ...localDevelopment,
        DATABASE_URL: 'postgresql://dev:secret@db.example.test:5432/travel_platform',
      }),
    /loopback database host/,
  );
  assert.equal(assertDevelopmentSeedEnvironment(localDevelopment).hostname, '127.0.0.1');
});
