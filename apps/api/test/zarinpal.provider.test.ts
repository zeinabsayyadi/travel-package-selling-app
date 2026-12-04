import assert from 'node:assert/strict';
import test from 'node:test';
import { BadGatewayException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { RuntimeEnvironment } from '../src/config/environment.js';
import { ZarinPalHttpClient, ZarinPalProvider } from '../src/payments/zarinpal.provider.js';

function config(sandbox = true) {
  const values = {
    ZARINPAL_MERCHANT_ID: 'merchant-id-for-tests',
    ZARINPAL_SANDBOX: sandbox,
  };
  return {
    get(key: keyof typeof values) {
      return values[key];
    },
  } as unknown as ConfigService<RuntimeEnvironment, true>;
}

test('ZarinPal requests use sandbox v4 endpoints and preserve exact integer Rials', async () => {
  const requests: Array<{ url: string; payload: Record<string, unknown> }> = [];
  const http = {
    async post(url: string, payload: Record<string, unknown>) {
      requests.push({ url, payload });
      return { data: { code: 100, authority: 'A0000000000000000000000000000012345' } };
    },
  } as unknown as ZarinPalHttpClient;
  const provider = new ZarinPalProvider(config(), http);
  const result = await provider.requestPayment({
    amountInRial: 9_007_199_254_740_993n,
    orderId: '00000000-0000-4000-8000-000000000001',
    orderReference: 'ORDER-TEST',
    callbackUrl: 'https://api.example.test/api/v1/payments/zarinpal/callback',
  });

  assert.equal(requests[0]?.url, 'https://sandbox.zarinpal.com/pg/v4/payment/request.json');
  assert.equal(requests[0]?.payload.amount, 9_007_199_254_740_993n);
  assert.equal(requests[0]?.payload.currency, 'IRR');
  assert.equal(
    result.redirectUrl,
    'https://sandbox.zarinpal.com/pg/StartPay/A0000000000000000000000000000012345',
  );
});

test('ZarinPal verification distinguishes new and already verified responses', async () => {
  let response: unknown = { data: { code: 100, ref_id: 12345, amount: 1000 } };
  const http = {
    async post() {
      return response;
    },
  } as unknown as ZarinPalHttpClient;
  const provider = new ZarinPalProvider(config(false), http);

  assert.deepEqual(await provider.verifyPayment('AUTHORITY-1', 1000n), {
    code: 100,
    referenceId: '12345',
    amount: '1000',
  });
  response = { data: { code: 101, ref_id: 12345 } };
  assert.deepEqual(await provider.verifyPayment('AUTHORITY-1', 1000n), {
    code: 101,
    referenceId: '12345',
    amount: null,
  });
  assert.equal(
    provider.redirectUrl('AUTHORITY-1'),
    'https://payment.zarinpal.com/pg/StartPay/AUTHORITY-1',
  );
});

test('malformed provider success responses are rejected', async () => {
  const http = {
    async post() {
      return { data: { code: 100 } };
    },
  } as unknown as ZarinPalHttpClient;
  const provider = new ZarinPalProvider(config(), http);

  await assert.rejects(
    provider.requestPayment({
      amountInRial: 1000n,
      orderId: '00000000-0000-4000-8000-000000000001',
      orderReference: 'ORDER-TEST',
      callbackUrl: 'https://api.example.test/callback',
    }),
    BadGatewayException,
  );
  await assert.rejects(provider.verifyPayment('AUTHORITY-1', 1000n), BadGatewayException);
});

test('HTTP client serializes large payment amounts as exact JSON integer literals', async () => {
  const originalFetch = globalThis.fetch;
  let sentBody = '';
  globalThis.fetch = async (_input, init) => {
    sentBody = String(init?.body);
    return new Response(JSON.stringify({ data: { code: 100, authority: 'A1' } }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  };
  try {
    const http = new ZarinPalHttpClient();
    await http.post('https://sandbox.zarinpal.com/pg/v4/payment/request.json', {
      merchant_id: 'merchant-id-for-tests',
      amount: 9_007_199_254_740_993n,
      currency: 'IRR',
      callback_url: 'https://api.example.test/callback',
      description: 'test',
      metadata: { order_id: '00000000-0000-4000-8000-000000000001' },
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
  assert.match(sentBody, /"amount":9007199254740993(?:,|})/);
});
