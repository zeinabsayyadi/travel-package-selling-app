# Database Foundation

## Stack and environment

- PostgreSQL 18.7 is the local development database.
- Prisma ORM, Client, and the PostgreSQL driver adapter are pinned to 7.10.1.
- Node.js 24.18.0 and the workspace TypeScript compiler build the seed script;
  no additional TypeScript runner is required.
- `apps/api/.env` is local-only and ignored by Git. Copy
  `apps/api/.env.example` to `apps/api/.env` and set `DATABASE_URL` before
  running Prisma commands. Configure the JWT and CORS settings before starting
  the API as described in [`AUTHENTICATION.md`](AUTHENTICATION.md). Never
  commit credentials.

## Local PostgreSQL

On macOS with Homebrew:

```sh
brew services start postgresql@18
createuser --login --pwprompt travel_platform
createdb --owner=travel_platform travel_platform
```

Set the generated local password in `apps/api/.env`:

```dotenv
DATABASE_URL="postgresql://travel_platform:YOUR_LOCAL_PASSWORD@localhost:5432/travel_platform?schema=public"
SHADOW_DATABASE_URL="postgresql://travel_platform:YOUR_LOCAL_PASSWORD@localhost:5432/travel_platform_shadow?schema=public"
```

Create the dedicated migration shadow database with the same local role:

```sh
createdb --owner=travel_platform travel_platform_shadow
```

Prisma Migrate uses this separate database to detect schema drift during
development. Do not point it at the application database; `migrate dev` resets
the shadow database.

Use the connection string supplied by your database provider when using a
managed or existing PostgreSQL server. Keep it in the ignored `.env` file or
the deployment environment, not source control.

## Relational scope

- `Provider` represents an external supplier. A supplier can publish products
  and provide separately costed package components; suppliers have no portal in
  this phase.
- `User`, `Role`, `Permission`, `UserRole`, and `RolePermission` establish the
  customer/staff identity and RBAC data model. Phase 2 implements customer
  registration, authentication, refresh sessions, and current-grant checks;
  see [`AUTHENTICATION.md`](AUTHENTICATION.md).
- `Product` holds shared catalog fields. `FlightDetails`,
  `AccommodationDetails`, and `ActivityDetails` keep type-specific fields out
  of one nullable product table. `TravelPackage` preserves the original
  package model and can link to a product. `PackageComponent` and
  `ItineraryDay` store package structure relationally.
- Destinations associate with packages through `PackageDestination`, which
  preserves display order.
- `Cart` and `CartItem` persist customer selections. `Order` and `OrderItem`
  store purchases separately; order items keep a product and component snapshot
  so later catalog changes do not rewrite history. Sale and supplier-cost
  amounts have separate currency codes. A database trigger rejects changes or
  deletes to a purchased item's snapshot and monetary fields. `CheckoutRequest`
  stores a customer-scoped idempotency key and request hash linked uniquely to
  the created order, preventing duplicate orders on retried checkout requests.
  `OrderEvent` records order-status and cancellation-request audit events, and
  stores private staff notes. `CancellationRequest` records customer reasons,
  staff decisions, actors, and timestamps; a partial unique index allows at
  most one pending request per order, and check constraints keep decision
  metadata consistent with its status.
- `Booking` retains optional traveler/package links for legacy rows and links
  supported checkout bookings to their customer, order item, and supplier. A
  package can create separate supplier bookings for its package provider and
  component suppliers, allowing partial fulfilment per supplier. The single
  booking lifecycle includes `PENDING`, `SUPPLIER_CONTACTED`, `CONFIRMED`,
  `REJECTED`, `CANCELLED`, `FAILED`, and legacy `COMPLETED`; `BookingEvent`
  records each status change, internal note, supplier reference, and actor.
  Payment and order statuses remain independent. `Payment` stores payment
  attempts and provider references; no payment processing is implemented.
- `SiteSetting` and `Banner` provide data structures for site configuration
  and homepage promotion.
- Related catalog records use restrictive deletion where history matters and
  archive/status fields for lifecycle changes. Child join/detail rows cascade
  only with their owning parent.

## Money and dates

All monetary database fields use PostgreSQL `BIGINT`, and each amount has an
explicit currency code. For the marketplace's internal business currency,
`TOM` is the project code for Toman and one stored integer equals one whole
Toman. API responses encode these integer amounts as base-10 JSON strings; they
are not multiplied or divided during serialization. This avoids JavaScript
`Number` precision loss. The global Nest interceptor serializes every `bigint`
this way, including values larger than `Number.MAX_SAFE_INTEGER`.

For other currencies, amounts use that currency's smallest standard unit and
retain the corresponding explicit code (for example, cents with `USD`). No
payment-provider conversion is performed in the database or serializer. A
future payment adapter must convert from the internal amount and currency at
its integration boundary and store provider amounts separately if needed.

The legacy schema used `Decimal(14,2)` with `IRR` for Toman-facing prices. The
first integer migration preserves those two decimal places as hundredths of a
Rial (`amount * 100`). The follow-up currency migration converts legacy IRR
values to whole Toman (`amount / 1,000`) and changes the code to `TOM`. It fails
instead of rounding if a legacy amount cannot be represented as a whole
Toman. On the existing development database, the only package amount was
`0.00 IRR` and there were no bookings, so the verified conversion is
`0 TOM` with no value change. The seed now uses `TOM` directly.

No currency formatting utility or currency conversion code exists yet. The
API serializer preserves stored integers exactly; presentation formatting and
provider-specific conversions remain separate responsibilities.

Timestamps use `TIMESTAMPTZ`. Store canonical dates/times in PostgreSQL and
perform Tehran-time and Jalali display conversion in the application or
presentation layer.

## Commands

Run these commands from the workspace root:

```sh
corepack pnpm db:generate
corepack pnpm db:validate
corepack pnpm db:migrate
corepack pnpm db:seed
corepack pnpm db:status
corepack pnpm db:studio
corepack pnpm test:db
```

`test:db` runs Node's built-in test runner against the configured development
database. It verifies integer money round-tripping, a database check
constraint, snapshot protection, BigInt JSON encoding, authorization guards,
and authentication flows. Its auth integration test creates a uniquely named
temporary user and removes it afterward; the snapshot test uses a rolled-back
transaction.

`db:migrate` creates and applies development migrations from an interactive
terminal. Review generated SQL before applying it. Commit migration files under
`apps/api/prisma/migrations/`; use `db:deploy` to apply committed migrations in
non-development environments. Do not reset the application database to
resolve migration problems. `db:seed` is repeatable and upserts clearly marked
draft demo records and the authorization role/permission catalogue. It does
not create users, travelers, bookings, or orders.

The API connects to PostgreSQL during startup and disconnects on shutdown. It
fails explicitly if `DATABASE_URL` is missing or the database is unavailable.
Authentication settings are validated at startup; see
[`AUTHENTICATION.md`](AUTHENTICATION.md).

## Phase 3 scope and boundaries

Destination, supplier, product, product-image, trip-package, itinerary, and
package-component catalogue APIs are implemented. The public catalogue only
returns published products attached to active destinations and active
suppliers. Administrative supplier contacts, notes, and package supplier costs
remain behind staff permissions. Images are external URL metadata; the API does
not accept file uploads.

The cart, transactional checkout, customer order history/details, booking
status display, manual supplier coordination, and administrative order
management are implemented for supported trip packages and flights. Checkout
creates pending orders, immutable item snapshots, and pending supplier bookings
atomically. Payment processing and supplier portal remain future work.
`Traveler` and the legacy booking fields remain nullable for compatibility
with existing records.

Phase 3 adds one additive migration. Apply committed migrations with
`corepack pnpm db:deploy`; development workflows must not reset the application
database. See [`API_CATALOG.md`](API_CATALOG.md) for routes and
[`DOMAIN_MODEL.md`](DOMAIN_MODEL.md) for lifecycle and relationship rules.
