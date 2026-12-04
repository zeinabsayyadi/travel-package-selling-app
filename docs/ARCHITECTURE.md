# Architecture

## Runtime shape

The repository is a pnpm TypeScript monorepo. `apps/api` is a NestJS modular
monolith backed by PostgreSQL through Prisma 7. `apps/web` is a Next.js
application and `packages/shared` holds cross-app types. Nest controllers
validate HTTP input and delegate domain rules and database work to injectable
services. Prisma modules are grouped by domain; there is no separate service
deployment or message bus.

The API global prefix is `/api/v1`. Swagger UI is available at `/api/docs` in
the API process. Global validation rejects unknown fields, and a response
interceptor encodes JavaScript `bigint` values as JSON decimal strings.

## API modules

- `auth`, `users`, and `authorization` implement customer account sessions,
  profile/password updates, roles, and current permission checks.
- `cart` owns the authenticated customer's persistent cart and derives current
  public prices from product records.
- `checkout` validates the authenticated customer's reviewed cart, creates
  immutable order-item snapshots and supported supplier bookings
  transactionally, and stores customer-scoped idempotency records. It does not
  process payments or confirm bookings.
- `bookings` provides customer-safe progress reads and permission-protected
  manual supplier coordination, with row-locked state transitions and an
  actor-attributed audit trail.
- `destinations` manages the public destination directory and administrative
  hierarchy and image metadata.
- `suppliers` manages supplier records for staff; there is no supplier portal.
- `products` serves the public catalogue and staff product lifecycle, type
  details, image metadata, package itineraries, and components.
- `database` owns Prisma connection lifecycle.

Authentication and access control use Nest guards and permission names stored
in the database. Public catalogue controllers are unauthenticated. Admin
controllers require a valid access token and a domain permission. Domain
services map Prisma records to explicit public or administrative response
shapes, so private supplier data does not leak through public endpoints.

## Persistence and operations

Prisma schema and committed SQL migrations under `apps/api/prisma` are the
database contract. Use additive migrations for schema changes and preserve
applied migration history. Local environment files and generated Prisma client
files are not source-of-truth artifacts. See [`DATABASE.md`](DATABASE.md) for
money, migration, seed, and database setup conventions.

Catalogue monetary values use `BIGINT` and explicit currency codes. `TOM`
amounts are whole Toman. HTTP JSON encodes all `bigint` fields as decimal
strings. External payment-provider conversion belongs at a future provider
adapter boundary.

## Current boundaries

The API supports catalog administration, public browsing, customer accounts,
persistent carts, transactional order creation, and manual booking
coordination. The Next.js storefront consumes these endpoints. Payment
processing, administrative order management, and supplier self-service remain
unimplemented. Customer order reads use the authenticated user scope and
immutable purchase snapshots; payment attempts and per-item bookings remain
separate status domains.
