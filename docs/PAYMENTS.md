# ZarinPal payments

The API uses ZarinPal's v4 Payment Request and Payment Verification endpoints.
The [official connection guide](https://www.zarinpal.com/docs/paymentGateway/connectToGateway.html)
and [sandbox guide](https://www.zarinpal.com/docs/paymentGateway/sandBox.html)
are the source for the provider protocol. The merchant identifier stays in
the NestJS environment; it is never sent to the browser.
The [official Node SDK request implementation](https://github.com/ZarinPal/ZarinPal-node-SDK/blob/30813f30d33c9e61df78d3be01bab9db1b4c6c64/src/resources/Payments.ts),
[verification implementation](https://github.com/ZarinPal/ZarinPal-node-SDK/blob/30813f30d33c9e61df78d3be01bab9db1b4c6c64/src/resources/Verifications.ts),
and [base URL configuration](https://github.com/ZarinPal/ZarinPal-node-SDK/blob/30813f30d33c9e61df78d3be01bab9db1b4c6c64/src/Zarinpal.ts)
also confirm the v4 paths, environment hosts, StartPay path, and optional
`IRR`/`IRT` currency field. This integration explicitly selects `IRR` and
converts stored Toman to Rial at the provider boundary; it does not add the
official SDK as a runtime dependency.

## Sandbox configuration

Copy the placeholders from `apps/api/.env.example` into the ignored
`apps/api/.env`, then set the merchant ID issued for the ZarinPal sandbox:

```dotenv
ZARINPAL_ENABLED=true
ZARINPAL_SANDBOX=true
ZARINPAL_MERCHANT_ID=replace-with-sandbox-merchant-id
ZARINPAL_CALLBACK_URL=https://your-public-api.example/api/v1/payments/zarinpal/callback
```

The callback must be reachable by ZarinPal. For local testing, expose the API
through a temporary HTTPS tunnel and configure that exact callback URL in both
the application and the provider account. Do not put the merchant ID in a
`NEXT_PUBLIC_*` variable. Payment endpoints return an explicit unavailable
error while `ZARINPAL_ENABLED=false`; the application does not simulate a
successful gateway response.

The API loads `apps/api/.env` explicitly in both the development entry point
and compiled application. Shell-provided environment variables take precedence
over values loaded from that file, so check the environment of the process that
starts the API if the readiness response differs from the file.

The authenticated diagnostic `GET /api/v1/payments/zarinpal/readiness` returns
`ready`, `enabled`, `sandbox`, missing setting names, and
`callbackReachability: "not_checked"`. It never returns the merchant ID or the
callback URL. `ready` confirms required values are present; it does not prove
ZarinPal can reach the callback.

For a temporary Cloudflare Quick Tunnel, start the API and then run:

```sh
cloudflared tunnel --url http://localhost:3001
```

Copy the HTTPS `trycloudflare.com` hostname printed by the command and set
`ZARINPAL_CALLBACK_URL` to
`https://<tunnel-host>/api/v1/payments/zarinpal/callback` in
`apps/api/.env`. Configure that same callback URL in the ZarinPal sandbox
account, then restart the API. Keep the tunnel running for the whole payment
flow; a newly generated hostname requires updating both configurations.
Alternatively, run `ngrok http 3001` and use its HTTPS forwarding URL in the
same way.

## Amount and state rules

The platform stores customer-facing prices and payment amounts as integer
Toman (`TOM`). The request explicitly sets ZarinPal's currency to `IRR`; the
adapter computes `amountInRial = amountInToman * 10` with `BigInt` and emits
the exact integer JSON token. The amount sent to verification is also Rial,
as required by ZarinPal's protocol. Both values and the provider currency code
(`IRR`) are recorded; the platform amount remains Toman. Other currencies are
not accepted by this gateway.

The provider redirect uses ZarinPal's documented `payment.zarinpal.com`
StartPay host in production and `sandbox.zarinpal.com` in sandbox. Customer
redirect validation allows only these HTTPS hosts and the exact StartPay path.

The payment lifecycle is:

1. Checkout creates a `PENDING` order and clears only the successfully checked
   out cart; it does not create bookings.
2. The authenticated customer requests payment for their own pending Toman
   order. A pending attempt is reused on retries.
3. The backend records a pending payment and Rial amount before asking ZarinPal
   for an authority, then stores that authority before returning the provider
   redirect URL.
4. The public callback binds the provider authority to the stored payment and
   calls the server-side verification endpoint using the stored amount.
5. Only verification response code `100` (new verification) or `101` (already
   verified) can settle a payment. A database row lock, payment status check,
   unique provider references, and the existing `(orderItemId, supplierKey)`
   booking constraint make callbacks and fulfilment idempotent.
6. In one database transaction, a verified pending payment becomes
   `SUCCEEDED`, its pending order advances to `CONFIRMED`, and eligible supplier
   bookings are created. A failed, cancelled, malformed, or unverified callback
   does not create bookings. Temporary provider/network failures leave payment
   state pending so the owner can request verification again.

A redirect or callback query string is not proof of payment. Customer result
pages display success only after reading the authenticated payment status from
the API. Supplier coordination remains pending even after payment is verified.

## API and customer pages

- `POST /api/v1/payments/orders/:orderId/zarinpal` starts or resumes payment
  for the authenticated account's own order.
- `GET /api/v1/payments/zarinpal/callback` is the configured provider callback.
- `POST /api/v1/payments/:paymentId/verify` retries server-side verification
  for an owned pending payment.
- `GET /api/v1/payments/me` and `GET /api/v1/payments/:paymentId` expose
  customer-safe payment history/status without authority or merchant data.
- `GET /api/v1/payments/zarinpal/readiness` reports safe backend configuration
  status to authenticated customers and staff.
- Customer pages are `/account/payments` and `/account/payments/result`.

## Tests

The provider HTTP adapter is mocked in automated tests; no fake-success path is
included in application code:

```sh
corepack pnpm --filter @travel-platform/api test:payments
corepack pnpm --filter @travel-platform/web test
```

Without valid sandbox credentials and a reachable callback URL, automated
tests still exercise request, verification, failure, cancellation, retry, and
concurrency behavior, but a real sandbox transaction cannot be claimed.

## Switching to production

Obtain production credentials from ZarinPal and configure them only in the
backend deployment secret store. Set `ZARINPAL_SANDBOX=false`, keep
`ZARINPAL_ENABLED=true`, and set `ZARINPAL_CALLBACK_URL` to the public HTTPS
callback. The application rejects a non-HTTPS production callback URL. Keep
separate merchant IDs and callback configuration for sandbox, staging, and
production. Never commit credentials or copy sandbox secrets into frontend
configuration.
