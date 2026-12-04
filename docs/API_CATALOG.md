# API catalogue

All routes below are prefixed with `/api/v1`. Admin routes require a bearer
access token plus the listed permission. Public routes need no login. Request
DTOs reject unknown fields. IDs are UUIDs; monetary integer values are decimal
strings in JSON and use explicit currency codes. For Toman, use `TOM`, where one
integer is one whole Toman. See [`DATABASE.md`](DATABASE.md).

Paginated list responses use `{ data, pagination }`, where `pagination`
contains `page`, `pageSize`, `total`, and `pageCount`. Pagination defaults to
page 1 and page size 20; maximum page size is 100. Validation errors are HTTP
400, unauthenticated admin requests are 401, missing permission is 403, missing
resources are 404, and state/uniqueness conflicts are 409.

## Public destinations

| Method and path                    | Description                                 | Query                                                           |
| ---------------------------------- | ------------------------------------------- | --------------------------------------------------------------- |
| `GET /destinations`                | Browse active destinations                  | `page`, `pageSize`, `search`, `type`, `countryCode`, `parentId` |
| `GET /destinations/featured`       | Browse featured active destinations         | `page`, `pageSize`, `search`, `type`, `countryCode`, `parentId` |
| `GET /destinations/:slug`          | Destination details and image metadata      | —                                                               |
| `GET /destinations/:slug/products` | Published products at an active destination | Product filters below                                           |

## Public products

| Method and path          | Description                                    | Query                                                                                                                                                      |
| ------------------------ | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /products`          | Browse published products                      | `page`, `pageSize`, `search`, `type`, `destinationId`, `minPrice`, `maxPrice`, `currencyCode`, `minDurationDays`, `maxDurationDays`, `sortBy`, `sortOrder` |
| `GET /products/featured` | Browse featured published products             | Same filters                                                                                                                                               |
| `GET /products/:slug`    | Product detail and public package/type details | —                                                                                                                                                          |

`sortBy` accepts `createdAt`, `title`, or `price`; `sortOrder` accepts `asc` or
`desc`. Price sort requires `currencyCode`. Price bounds are exact integer
strings; `minDurationDays` and `maxDurationDays` apply to trip packages. Public
responses omit provider identity, supplier costs, administrative notes, and
private contacts.

## Customer accounts and cart

Authentication responses contain the short-lived access token and safe user
profile. The refresh token is only an HttpOnly cookie. State-changing auth
requests require an exact configured `Origin`; see
[`AUTHENTICATION.md`](AUTHENTICATION.md).

| Method | Path                                                     | Access                | Description                                                        |
| ------ | -------------------------------------------------------- | --------------------- | ------------------------------------------------------------------ |
| POST   | `/auth/register`                                         | Public                | Register a customer, assign `CUSTOMER`, and open a session.        |
| POST   | `/auth/login`                                            | Public                | Authenticate with email or phone and password.                     |
| POST   | `/auth/refresh`                                          | Refresh cookie        | Rotate refresh session.                                            |
| POST   | `/auth/logout`                                           | Refresh cookie        | Revoke current refresh-token family.                               |
| GET    | `/auth/me`                                               | Bearer token          | Read safe profile, roles, and the caller's effective permissions.  |
| PATCH  | `/auth/me`                                               | Bearer token          | Update name and contact details.                                   |
| PATCH  | `/auth/password`                                         | Bearer token          | Change password and revoke refresh sessions.                       |
| POST   | `/auth/logout-all`                                       | Bearer token          | Revoke all refresh sessions.                                       |
| GET    | `/cart`                                                  | Customer bearer token | Read the caller's persistent cart and current prices.              |
| POST   | `/cart/items`                                            | Customer bearer token | Add a supported product; accepts product ID and quantity only.     |
| PATCH  | `/cart/items/:itemId`                                    | Customer bearer token | Set quantity from 1 to 99.                                         |
| DELETE | `/cart/items/:itemId`                                    | Customer bearer token | Remove an owned cart item.                                         |
| DELETE | `/cart/items`                                            | Customer bearer token | Clear the caller's cart.                                           |
| POST   | `/checkout`                                              | Customer bearer token | Create one pending order from the caller's reviewed cart.          |
| GET    | `/checkout/orders/me`                                    | Customer bearer token | List the caller's paginated order confirmations.                   |
| GET    | `/checkout/orders/:orderReference`                       | Customer bearer token | Read the caller's order details and fulfillment progress.          |
| POST   | `/checkout/orders/:orderReference/cancellation-requests` | Customer bearer token | Request cancellation of an eligible owned order.                   |
| GET    | `/bookings/me`                                           | Customer bearer token | List safe booking progress for the caller's orders.                |
| POST   | `/payments/orders/:orderId/zarinpal`                     | Customer bearer token | Create or resume a ZarinPal payment for an owned pending order.    |
| GET    | `/payments/zarinpal/callback`                            | Public callback       | Match the authority and verify payment server-side.                |
| POST   | `/payments/:paymentId/verify`                            | Customer bearer token | Retry verification for an owned pending payment.                   |
| GET    | `/payments/me`                                           | Customer bearer token | List customer-safe payment history.                                |
| GET    | `/payments/:paymentId`                                   | Customer bearer token | Read customer-safe status without authority or merchant data.      |
| GET    | `/payments/zarinpal/readiness`                           | Customer bearer token | Read readiness and missing setting names, never credential values. |

`POST /checkout` requires an `Idempotency-Key` header (8–128 visible ASCII
characters) and a body shaped as
`{ "items": [{ "cartItemId": "<uuid>", "quantity": 2 }] }`. The body identifies
only the reviewed cart rows and quantities; all product details, availability,
prices, currencies, and totals are re-read from the database. The submitted
cart rows must still match the current cart. The endpoint accepts eligible
published packages, future flights, accommodations, and activities with valid
type-specific details, rejects mixed-currency carts, and creates an order with
`PENDING` status; supplier bookings are deferred until payment is verified.
The response includes the order UUID/reference, exact decimal-string total,
and customer-safe items; supplier costs, supplier names, and internal notes
are omitted.

The idempotency key is scoped to the authenticated customer and stored with a
hash of the cart-row/quantity selection. A same-key retry returns the original
order; using the key for a different selection returns HTTP 409. Order creation,
the idempotency record, and clearing the customer's cart commit atomically.
Cart mutations and checkout serialize on the customer's cart row. Failed
checkout leaves the cart unchanged.

`GET /checkout/orders/me` accepts `page`, `pageSize`, and optional `status`
(`PENDING`, `CONFIRMED`, `CANCELLED`, or `COMPLETED`). It returns the
authenticated customer's orders sorted newest first. `GET
/checkout/orders/:orderReference` accepts the order UUID/public reference. Both
routes use the authenticated user ID, and the details route returns 404 for
unknown or other-customer orders.

Order details return historical product snapshots rather than current
catalogue fields, exact decimal-string item/order/payment amounts with explicit
currencies, per-item booking groups, and payment attempts without provider
identifiers. The top-level order status, latest payment status, and booking
progress are separate. Mixed booking outcomes are reported as mixed, and every
item shows its own supplier-booking progress. Supplier identities, costs,
private payment references, internal notes, and administrative audit data are
omitted.

The list and detail response contracts share this shape (the list wraps orders
in `data` and adds `pagination`):

```json
{
  "orderId": "uuid",
  "orderReference": "UPPERCASE-UUID",
  "status": "PENDING",
  "createdAt": "ISO-8601 timestamp",
  "totalAmount": "18014398509481990",
  "currencyCode": "TOM",
  "paymentStatus": "PENDING",
  "bookingProgress": "MIXED",
  "cancellationRequests": [],
  "payments": [
    {
      "id": "uuid",
      "status": "PENDING",
      "amount": "18014398509481990",
      "currencyCode": "TOM",
      "createdAt": "ISO-8601 timestamp"
    }
  ],
  "items": [
    {
      "id": "uuid",
      "type": "TRIP_PACKAGE",
      "title": "Purchased title snapshot",
      "quantity": 2,
      "unitPriceAmount": "9007199254740995",
      "currencyCode": "TOM",
      "lineTotalAmount": "18014398509481990",
      "productSnapshot": {},
      "bookings": [
        {
          "id": "uuid",
          "groupNumber": 1,
          "status": "CONFIRMED",
          "participantCount": 2,
          "serviceLabels": ["Accommodation"]
        }
      ]
    }
  ]
}
```

`productSnapshot` contains the historical public product fields, including
images, destinations, and applicable package/flight details; supplier details
and component/provider costs are not returned. Monetary values are decimal
strings and are never represented as JSON numbers.

Customers may submit one cancellation request for their own order while its
status is `PENDING` or `CONFIRMED`. The request body contains a required reason.
Only one pending request may exist per order; another request may be submitted
after rejection, but not after approval. Customer order details show request
status and the customer's submitted reason, but never staff decision reasons or
audit metadata. Approval/rejection is a separate staff action and does not
automatically cancel the order or supplier bookings or issue a refund.

`GET /bookings/me` returns paginated results containing only the authenticated
customer's supported booking statuses, product title, participant count, and
order reference. Rejected and failed supplier reservations are shown as unavailable. Supplier identities,
contacts, internal notes, supplier references, costs, and audit details are
never included.

## Booking lifecycle and supplier coordination

Booking rows are created after verified payment from immutable order-item
snapshots. A trip package creates one booking per distinct supplier in the
package snapshot (including supplier-specific components); a flight creates
one booking for its provider. Each row has its own status, so one supplier may
confirm while another rejects. Customer views group these rows into one booking
per purchased order item, including the complete package itinerary.
`POST /admin/bookings/orders/:orderId/process` is an idempotent retry for paid,
confirmed orders that have a checkout record. Older immutable snapshots may
not contain supplier identity; these are materialized as unassigned bookings
for staff to assign, while an existing legacy booking is never duplicated.

Permissions: `bookings.read` for the staff queue and `bookings.manage` for
processing and coordination mutations.

| Method | Path                                      | Access            | Description                                                                                 |
| ------ | ----------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------- |
| GET    | `/admin/bookings`                         | `bookings.read`   | Paginated queue with customer, supplier contacts, order/payment status, and audit events.   |
| POST   | `/admin/bookings/orders/:orderId/process` | `bookings.manage` | Materialize missing supported bookings from the immutable order snapshots.                  |
| PATCH  | `/admin/bookings/:id/status`              | `bookings.manage` | Apply a validated status transition; records actor, timestamp, and optional note/reference. |
| POST   | `/admin/bookings/:id/notes`               | `bookings.manage` | Add a private internal note and optional supplier reference.                                |
| PATCH  | `/admin/bookings/:id/supplier`            | `bookings.manage` | Assign an active supplier to an unassigned pending booking.                                 |

Allowed transitions are `PENDING → SUPPLIER_CONTACTED`, `REJECTED`,
`CANCELLED`, or `FAILED`; `SUPPLIER_CONTACTED → CONFIRMED`, `REJECTED`,
`CANCELLED`, or `FAILED`; `CONFIRMED → CANCELLED`; and `FAILED → PENDING` for
an explicit retry. Supplier confirmation is an explicit `bookings.manage`
action and is only accepted after `SUPPLIER_CONTACTED`. Each change is
serialized on the booking row and recorded in `BookingEvent`.

Booking processing requires a successful payment and a confirmed order.
Payment records and order status are not changed by supplier coordination;
staff can see payment state separately. The ZarinPal adapter and customer
payment routes are described in [`PAYMENTS.md`](PAYMENTS.md); external supplier
integration does not exist.

## Administrative order management

The administrative order list supports database-level pagination, search by
order UUID/reference or customer name/email/phone, order and payment status
filters, inclusive creation-time bounds, and sorting by creation time or raw
integer total amount. Amount sorting is not economically comparable across
currencies. List results expose customer names but not contact details, supplier
costs, or margins. Detail responses include customer contacts, immutable
purchase snapshots, booking/supplier status, safe payment-attempt fields, and
order audit status events; supplier contacts/costs, payment-provider data,
booking notes/references, and internal order-note text are excluded.

| Method | Path                                     | Access                        | Description                                                                   |
| ------ | ---------------------------------------- | ----------------------------- | ----------------------------------------------------------------------------- |
| GET    | `/admin/orders`                          | `orders.read`                 | Search/filter and paginate order summaries.                                   |
| GET    | `/admin/orders/:id`                      | `orders.read`                 | Read customer, immutable items, payments, booking progress, and status audit. |
| PATCH  | `/admin/orders/:id/status`               | `orders.status.manage`        | Apply an allowed order-status transition and record its actor/time.           |
| GET    | `/admin/orders/:id/notes`                | `orders.notes.manage`         | Read private staff notes.                                                     |
| POST   | `/admin/orders/:id/notes`                | `orders.notes.manage`         | Add a private staff note.                                                     |
| GET    | `/admin/orders/cancellations`            | `orders.cancellations.read`   | Review paginated cancellation requests and decisions.                         |
| PATCH  | `/admin/orders/cancellations/:requestId` | `orders.cancellations.decide` | Approve or reject a pending request with a required reason.                   |

Order transitions are `PENDING → CONFIRMED` or `CANCELLED`, and
`CONFIRMED → CANCELLED` or `COMPLETED`; `CANCELLED` and `COMPLETED` are
terminal. A transition to `CANCELLED` requires an approved customer
cancellation request. `COMPLETED` requires every order item to have at least
one booking and all of its bookings to be `CONFIRMED` or `COMPLETED`. Every
transition records the prior/new status, actor, timestamp, and optional
operational note in `OrderEvent`. Order changes never modify payment or booking
statuses.

Order notes are stored as `NOTE_ADDED` audit events but are only selected by
the notes endpoints. Cancellation decisions record their status, decision
reason, administrator, and timestamp. Approval does not cancel supplier
reservations, change order/payment state, or issue refunds. Payment status can
only change through verified payment records; refund processing is not
implemented.

## Admin dashboard

`dashboard.read` is required in addition to the `ADMIN` role. The overview
uses bounded recent-record queries and aggregate database counts. Latest
payment attempts determine pending/paid order counts; successful order totals
are grouped by currency and returned as exact decimal strings. The
dashboard does not combine currency totals or expose supplier costs, payment
provider references, or customer contact details.

| Method | Path                        | Access           | Description                                                       |
| ------ | --------------------------- | ---------------- | ----------------------------------------------------------------- |
| GET    | `/admin/dashboard/overview` | `dashboard.read` | Counts, per-currency successful order totals, and recent records. |

The cart currently accepts published trip packages with a valid duration and
flights with a future departure and later arrival. Accommodation and activity
items are rejected because the current model cannot persist their required
dates, room/guest selections, schedule, or capacity. Prices come from the
current product record; stale items remain visible as unavailable with no
price and are excluded from grouped currency subtotals. Mixed currencies are
never added together. Cart and auth mutation responses reject unknown fields.

## Admin destinations

Permission names: `destinations.read` for reads and `destinations.manage` for
mutations.

| Method and path                                  | Description                                                       |
| ------------------------------------------------ | ----------------------------------------------------------------- |
| `POST /admin/destinations`                       | Create destination                                                |
| `GET /admin/destinations`                        | Paginated staff list; supports search/type/active/archive filters |
| `GET /admin/destinations/:id`                    | Staff detail                                                      |
| `PATCH /admin/destinations/:id`                  | Update destination fields and hierarchy                           |
| `PATCH /admin/destinations/:id/status`           | `ACTIVATE`, `DEACTIVATE`, or `ARCHIVE`                            |
| `POST /admin/destinations/:id/images`            | Add external image metadata                                       |
| `PATCH /admin/destinations/:id/images/reorder`   | Set image order                                                   |
| `PATCH /admin/destinations/:id/images/:imageId`  | Update image metadata                                             |
| `DELETE /admin/destinations/:id/images/:imageId` | Delete image metadata                                             |

## Admin suppliers

Permission names: `suppliers.read` for reads and `suppliers.manage` for
mutations. Contact and administrative fields are private staff data.

| Method and path                     | Description                                              |
| ----------------------------------- | -------------------------------------------------------- |
| `POST /admin/suppliers`             | Create pending supplier                                  |
| `GET /admin/suppliers`              | Paginated supplier list                                  |
| `GET /admin/suppliers/:id`          | Supplier detail including private staff fields           |
| `PATCH /admin/suppliers/:id`        | Update supplier and contact fields                       |
| `PATCH /admin/suppliers/:id/status` | `ACTIVATE`, `SUSPEND`, `ARCHIVE`, or `RETURN_TO_PENDING` |

## Admin products and package content

`products.read` grants staff reads; `products.manage` grants draft, content,
image, itinerary, and component changes; `products.publish` grants publish and
unpublish; `products.archive` grants archive.

| Method and path                                                     | Description                                                                |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `POST /admin/products`                                              | Create a draft product with type details                                   |
| `GET /admin/products`                                               | Paginated staff list, including drafts; supports `status` and `providerId` |
| `GET /admin/products/:id`                                           | Staff detail including supplier cost fields                                |
| `PATCH /admin/products/:id`                                         | Update shared product content and price; type is immutable                 |
| `POST /admin/products/:id/publish`                                  | Validate and publish (HTTP 200)                                            |
| `POST /admin/products/:id/unpublish`                                | Return to draft (HTTP 200)                                                 |
| `POST /admin/products/:id/archive`                                  | Soft archive (HTTP 200)                                                    |
| `POST /admin/products/:id/images`                                   | Add external image metadata                                                |
| `PATCH /admin/products/:id/images/reorder`                          | Set image order                                                            |
| `PATCH /admin/products/:id/images/:imageId`                         | Update image metadata                                                      |
| `DELETE /admin/products/:id/images/:imageId`                        | Delete image metadata                                                      |
| `GET /admin/products/:productId/package/components`                 | List package components                                                    |
| `POST /admin/products/:productId/package/components`                | Add package component                                                      |
| `PATCH /admin/products/:productId/package/components/reorder`       | Set component order                                                        |
| `PATCH /admin/products/:productId/package/components/:componentId`  | Update component                                                           |
| `DELETE /admin/products/:productId/package/components/:componentId` | Remove component                                                           |
| `GET /admin/products/:productId/package/itinerary`                  | List itinerary days                                                        |
| `POST /admin/products/:productId/package/itinerary`                 | Add next itinerary day                                                     |
| `PATCH /admin/products/:productId/package/itinerary/reorder`        | Set day order                                                              |
| `PATCH /admin/products/:productId/package/itinerary/:dayId`         | Update day                                                                 |
| `DELETE /admin/products/:productId/package/itinerary/:dayId`        | Delete day; components assigned to it become unassigned                    |

Product and destination image routes manage metadata only; no binary upload
route exists. See the Swagger document for request DTO field-level schemas and
the authentication routes in [`AUTHENTICATION.md`](AUTHENTICATION.md).
