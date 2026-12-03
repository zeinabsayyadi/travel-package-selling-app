import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateLogin, validateRegistration } from './validation.ts';

test('login validation requires an identifier and password', () => {
  assert.ok(validateLogin({ identifier: ' ', password: 'secret' }));
  assert.ok(validateLogin({ identifier: 'person@example.test', password: '' }));
  assert.equal(validateLogin({ identifier: ' person@example.test ', password: 'secret' }), null);
});

test('registration validation checks name, contact, password length, and confirmation', () => {
  const valid = {
    fullName: 'Customer Name',
    email: 'person@example.test',
    phone: '',
    password: 'Long Password 42!',
    confirmation: 'Long Password 42!',
  };
  assert.ok(validateRegistration({ ...valid, fullName: 'A' }));
  assert.ok(validateRegistration({ ...valid, email: '', phone: '' }));
  assert.ok(validateRegistration({ ...valid, password: 'short' }));
  assert.ok(validateRegistration({ ...valid, confirmation: 'different' }));
  assert.equal(validateRegistration(valid), null);
});
