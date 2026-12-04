import assert from 'node:assert/strict';
import test from 'node:test';
import { validateEnvironment } from '../src/config/environment.js';

const baseEnvironment = {
  NODE_ENV: 'test',
  JWT_ACCESS_SECRET: 'test-secret-with-at-least-thirty-two-bytes',
  JWT_ISSUER: 'test-issuer',
  JWT_AUDIENCE: 'test-audience',
};

test('payment integration defaults to disabled sandbox configuration without credentials', () => {
  const environment = validateEnvironment(baseEnvironment);
  assert.equal(environment.ZARINPAL_ENABLED, false);
  assert.equal(environment.ZARINPAL_SANDBOX, true);
  assert.equal(environment.ZARINPAL_MERCHANT_ID, null);
});

test('enabled ZarinPal requires a merchant and an absolute callback URL', () => {
  assert.throws(
    () => validateEnvironment({ ...baseEnvironment, ZARINPAL_ENABLED: 'true' }),
    /ZARINPAL_MERCHANT_ID and ZARINPAL_CALLBACK_URL are required/,
  );
  assert.throws(
    () =>
      validateEnvironment({
        ...baseEnvironment,
        ZARINPAL_ENABLED: 'true',
        ZARINPAL_MERCHANT_ID: 'merchant',
        ZARINPAL_CALLBACK_URL: '/payments/callback',
      }),
    /ZARINPAL_CALLBACK_URL must be a valid absolute URL/,
  );
});

test('production payment callbacks require HTTPS and invalid boolean values fail startup', () => {
  assert.throws(
    () =>
      validateEnvironment({
        ...baseEnvironment,
        NODE_ENV: 'production',
        CORS_ORIGINS: 'https://market.example.test',
        ZARINPAL_ENABLED: 'true',
        ZARINPAL_MERCHANT_ID: 'merchant',
        ZARINPAL_CALLBACK_URL: 'http://api.example.test/callback',
      }),
    /Production ZARINPAL_CALLBACK_URL must use HTTPS/,
  );
  assert.throws(
    () => validateEnvironment({ ...baseEnvironment, ZARINPAL_SANDBOX: 'yes' }),
    /ZARINPAL_SANDBOX must be true or false/,
  );
});
