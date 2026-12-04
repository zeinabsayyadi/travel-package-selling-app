import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assertDevelopmentMarketplaceSeed,
  assertDevelopmentResetTarget,
  assertProductionSuperAdmin,
  isLoopbackPostgresAddress,
} from '../prisma/development-database-guard.js';

const developmentEnvironment = {
  NODE_ENV: 'development',
  DATABASE_URL: 'postgresql://dev:secret@127.0.0.1:5432/travel_platform?schema=public',
  DEV_SEED_CONFIRM: 'yes',
  DEV_ADMIN_PASSWORD: 'DevAdminPassword!2026',
  DEV_CUSTOMER_PASSWORD: 'DevCustomerPassword!2026',
  DEV_SUPERADMIN_PASSWORD: 'DevSuperAdmin!2026',
};

test('database server address validation accepts PostgreSQL loopback masks only', () => {
  assert.equal(isLoopbackPostgresAddress('127.0.0.1/32'), true);
  assert.equal(isLoopbackPostgresAddress('::1/128'), true);
  assert.equal(isLoopbackPostgresAddress('::ffff:127.0.0.1/128'), true);
  assert.equal(isLoopbackPostgresAddress('172.18.0.2/16'), false);
  assert.equal(isLoopbackPostgresAddress(null), false);
});

test('development seed requires development mode, confirmation, account passwords, and loopback DB', () => {
  assert.equal(
    assertDevelopmentMarketplaceSeed(developmentEnvironment).databaseName,
    'travel_platform',
  );
  assert.throws(
    () => assertDevelopmentMarketplaceSeed({ ...developmentEnvironment, NODE_ENV: 'production' }),
    /only runs when NODE_ENV=development/,
  );
  assert.throws(
    () =>
      assertDevelopmentMarketplaceSeed({ ...developmentEnvironment, DEV_SEED_CONFIRM: undefined }),
    /DEV_SEED_CONFIRM=yes/,
  );
  assert.throws(
    () =>
      assertDevelopmentMarketplaceSeed({
        ...developmentEnvironment,
        DEV_SUPERADMIN_PASSWORD: 'short',
      }),
    /at least 12 characters/,
  );
  assert.throws(
    () =>
      assertDevelopmentMarketplaceSeed({
        ...developmentEnvironment,
        DEV_ADMIN_PASSWORD: undefined,
      }),
    /DEV_ADMIN_PASSWORD must contain at least 12 characters/,
  );
  assert.throws(
    () =>
      assertDevelopmentMarketplaceSeed({
        ...developmentEnvironment,
        DEV_CUSTOMER_PASSWORD: undefined,
      }),
    /DEV_CUSTOMER_PASSWORD must contain at least 12 characters/,
  );
  assert.throws(
    () =>
      assertDevelopmentMarketplaceSeed({
        ...developmentEnvironment,
        DATABASE_URL: 'postgresql://dev:secret@db.example.test:5432/travel_platform',
      }),
    /loopback host/,
  );
});

test('reset requires an exact local database confirmation and rejects unsafe environments', () => {
  assert.equal(
    assertDevelopmentResetTarget(developmentEnvironment, ['--confirm-reset=travel_platform'])
      .databaseName,
    'travel_platform',
  );
  assert.throws(
    () => assertDevelopmentResetTarget(developmentEnvironment, []),
    /Pass --confirm-reset=travel_platform/,
  );
  assert.throws(
    () =>
      assertDevelopmentResetTarget(developmentEnvironment, [
        '--confirm-reset=travel_platform_shadow',
      ]),
    /exact local database target/,
  );
  assert.throws(
    () =>
      assertDevelopmentResetTarget({ ...developmentEnvironment, NODE_ENV: 'production' }, [
        '--confirm-reset=travel_platform',
      ]),
    /only allowed when NODE_ENV=development/,
  );
  assert.throws(
    () =>
      assertDevelopmentResetTarget({ ...developmentEnvironment, APP_ENV: 'production' }, [
        '--confirm-reset=travel_platform',
      ]),
    /production environment/,
  );
  assert.throws(
    () =>
      assertDevelopmentResetTarget(
        {
          ...developmentEnvironment,
          DATABASE_URL: 'postgresql://dev:secret@localhost:5432/travel_platform_prod',
        },
        ['--confirm-reset=travel_platform_prod'],
      ),
    /production-looking database name/,
  );
  assert.throws(
    () =>
      assertDevelopmentResetTarget({ ...developmentEnvironment, CI: 'true' }, [
        '--confirm-reset=travel_platform',
      ]),
    /disabled in CI/,
  );
});

test('production administrator provisioning requires a strong configured secret', () => {
  assert.deepEqual(
    assertProductionSuperAdmin({
      NODE_ENV: 'production',
      PRODUCTION_SUPERADMIN_EMAIL: 'admin@example.test',
      PRODUCTION_SUPERADMIN_PASSWORD: 'Str0ng!ProdSecret-2026-NotDefault',
    }),
    {
      email: 'admin@example.test',
      password: 'Str0ng!ProdSecret-2026-NotDefault',
    },
  );
  assert.throws(
    () =>
      assertProductionSuperAdmin({
        NODE_ENV: 'production',
        PRODUCTION_SUPERADMIN_EMAIL: 'admin@example.test',
        PRODUCTION_SUPERADMIN_PASSWORD: 'admin',
      }),
    /strong, non-default secret/,
  );
});
