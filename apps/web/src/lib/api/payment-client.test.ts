import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  customerPaymentFailureLabel,
  customerPaymentStatusLabels,
  getZarinPalReadiness,
  safeZarinPalRedirectUrl,
} from './payment-client.ts';
import { setAccessToken } from './auth-client.ts';

test('payment labels distinguish success, pending, failure, and cancellation', () => {
  assert.equal(customerPaymentStatusLabels.SUCCEEDED, 'پرداخت تأیید شده');
  assert.equal(customerPaymentStatusLabels.PENDING, 'در انتظار تأیید پرداخت');
  assert.equal(customerPaymentFailureLabel('CUSTOMER_CANCELLED'), 'پرداخت توسط شما لغو شد.');
  assert.equal(customerPaymentFailureLabel(null), null);
});

test('gateway redirect validation accepts only exact HTTPS ZarinPal StartPay URLs', () => {
  assert.equal(
    safeZarinPalRedirectUrl('https://sandbox.zarinpal.com/pg/StartPay/AUTHORITY_123'),
    'https://sandbox.zarinpal.com/pg/StartPay/AUTHORITY_123',
  );
  assert.equal(
    safeZarinPalRedirectUrl('https://payment.zarinpal.com/pg/StartPay/AUTHORITY_123'),
    'https://payment.zarinpal.com/pg/StartPay/AUTHORITY_123',
  );
  assert.throws(() => safeZarinPalRedirectUrl('http://sandbox.zarinpal.com/pg/StartPay/A1'));
  assert.throws(() => safeZarinPalRedirectUrl('https://attacker.example/pg/StartPay/A1'));
  assert.throws(() =>
    safeZarinPalRedirectUrl('https://sandbox.zarinpal.com/pg/StartPay/A1?next=https://evil.test'),
  );
  assert.throws(() => safeZarinPalRedirectUrl('https://sandbox.zarinpal.com/pg/StartPay/../login'));
});

test('readiness client requests safe backend status with the authenticated session', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  let requestAuthorization = '';
  setAccessToken('test-access-token');
  globalThis.fetch = async (input, init) => {
    requestUrl = String(input);
    requestAuthorization = new Headers(init?.headers).get('authorization') ?? '';
    return Response.json({
      ready: false,
      enabled: false,
      sandbox: true,
      missingSettings: ['ZARINPAL_MERCHANT_ID'],
      callbackReachability: 'not_checked',
    });
  };
  try {
    assert.deepEqual(await getZarinPalReadiness(), {
      ready: false,
      enabled: false,
      sandbox: true,
      missingSettings: ['ZARINPAL_MERCHANT_ID'],
      callbackReachability: 'not_checked',
    });
  } finally {
    globalThis.fetch = originalFetch;
    setAccessToken(null);
  }

  assert.equal(requestUrl, 'http://localhost:3001/api/v1/payments/zarinpal/readiness');
  assert.equal(requestAuthorization, 'Bearer test-access-token');
});
