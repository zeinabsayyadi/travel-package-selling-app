import assert from 'node:assert/strict';
import test from 'node:test';
import { adminBookingStatusLabel, customerBookingStatusLabel } from './booking-client.ts';

test('customer status labels hide internal rejection and failure distinctions', () => {
  assert.equal(customerBookingStatusLabel('PENDING'), 'در انتظار بررسی');
  assert.equal(customerBookingStatusLabel('SUPPLIER_CONTACTED'), 'با تأمین‌کننده هماهنگ شده');
  assert.equal(customerBookingStatusLabel('UNAVAILABLE'), 'این رزرو در دسترس نیست');
  assert.equal(customerBookingStatusLabel('CANCELLED'), 'رزرو لغو شده');
});

test('admin status labels cover operational booking states', () => {
  assert.equal(adminBookingStatusLabel('REJECTED'), 'رد شده');
  assert.equal(adminBookingStatusLabel('FAILED'), 'ناموفق');
  assert.equal(adminBookingStatusLabel('CONFIRMED'), 'تأیید شده');
});
