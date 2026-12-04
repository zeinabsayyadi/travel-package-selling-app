import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  customerPaymentFailureLabel,
  customerPaymentStatusLabels,
  safeZarinPalRedirectUrl,
} from './payment-client.ts';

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
