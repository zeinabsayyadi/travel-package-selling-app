# Travel Platform

Full-stack TypeScript monorepo for a Persian travel booking and tourism
marketplace. Phase 1 established the workspace and relational PostgreSQL
schema. Phase 2 added authentication and role-based authorization. Phase 3
adds destination, supplier, product, and trip-package catalogue APIs. Phase 4
provides a Persian RTL storefront for browsing destinations and published
products. Phase 5 adds customer accounts and a PostgreSQL-backed persistent
cart. Phase 6 adds transactional checkout, manually coordinated supplier
bookings, customer order history/details, and administrative order management.
Phase 6G adds permission-aware account/admin navigation, grouped customer
bookings, and a server-verified ZarinPal payment flow. Payment processing is
configured separately and remains disabled until its backend credentials and
callback URL are supplied.

## Requirements

- Node.js 24.18.0 (see `.nvmrc`)
- pnpm 12.23.0 (the pinned package manager)

With Corepack enabled, run `corepack pnpm install` to install dependencies.
Then copy `apps/api/.env.example` to `apps/api/.env`, set the database URLs, and
generate a private `JWT_ACCESS_SECRET` of at least 32 bytes before starting the
API. See
[docs/DATABASE.md](docs/DATABASE.md) for the PostgreSQL setup.
Use `corepack pnpm <command>` for the commands below.

## Run applications

```sh
corepack pnpm dev:web
corepack pnpm dev:api
```

The Next.js app runs on `http://localhost:3000`. The NestJS app runs on
`http://localhost:3001` by default; set `PORT` to override it.
Server-side catalogue requests use `API_BASE_URL`, and browser-side account and
cart requests use `NEXT_PUBLIC_API_BASE_URL`; copy `apps/web/.env.example` to
`apps/web/.env.local` if the API is hosted elsewhere. Set the exact storefront
origin in the API's `CORS_ORIGINS` allowlist.

## Quality and builds

```sh
corepack pnpm build
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm format
corepack pnpm format:check
```

Database commands:

```sh
corepack pnpm db:generate
corepack pnpm db:validate
corepack pnpm db:migrate
corepack pnpm db:seed
corepack pnpm db:status
corepack pnpm test:db
```

The standard seed has three modes: `db:seed` in development requires
`NODE_ENV=development`, `DEV_SEED_CONFIRM=yes`, a loopback PostgreSQL URL, and
three development passwords of at least 12 characters in `apps/api/.env`:
`DEV_ADMIN_PASSWORD`, `DEV_CUSTOMER_PASSWORD`, and
`DEV_SUPERADMIN_PASSWORD`. It creates clearly marked demo records and the
accounts `admin@example.test`, `superadmin@example.test`,
`customer1@example.test`, and `customer2@example.test`. The passwords are
never defaulted or printed. In production, the seed creates only the
authorization catalogue and a configured superadministrator; it does not
create demo users, destinations, suppliers, or products.

To deliberately rebuild a local development database from committed
migrations and seed data, confirm its exact database name:

```sh
NODE_ENV=development corepack pnpm db:reset:dev -- --confirm-reset=travel_platform
```

This command is destructive. It refuses non-loopback hosts, production-like
database names, CI, and a mismatched confirmation or connected database. It
also requires the development passwords above before it resets. Replace
`travel_platform` with the exact database name in your local `DATABASE_URL`;
never run it against data you need to preserve. To only seed an existing
development database without resetting it, use
`NODE_ENV=development DEV_SEED_CONFIRM=yes corepack pnpm db:seed`.
See [`docs/DATABASE.md`](docs/DATABASE.md) for all guard details and the image
attribution record.

To add the isolated Phase 4.1 storefront sample catalogue to a local development
database, run the existing seed first, then explicitly opt in:

```sh
NODE_ENV=development PHASE41_DEV_SEED_CONFIRM=yes corepack pnpm --filter @travel-platform/api db:seed:development
```

The Phase 4.1 seed requires both explicit environment values and a loopback
PostgreSQL host. It only changes records in its `phase41-*` namespace, refuses
collisions without its sample marker, and can be rerun safely. See
[`docs/FRONTEND_DESIGN.md`](docs/FRONTEND_DESIGN.md) for the sample records and
routes.

## Repository layout

```text
apps/
  api/       NestJS REST server
  web/       Next.js frontend
packages/
  shared/    Shared TypeScript package
docs/        Project documentation
```

See [docs/DEPENDENCIES.md](docs/DEPENDENCIES.md) for pinned versions and
compatibility notes, and [docs/DATABASE.md](docs/DATABASE.md) for the current
schema, money representation, migration workflow, and database limitations.
See [docs/AUTHENTICATION.md](docs/AUTHENTICATION.md) for authentication,
refresh sessions, authorization, security settings and API behavior.
See [docs/PAYMENTS.md](docs/PAYMENTS.md) for ZarinPal sandbox configuration,
callback handling, exact currency conversion, and payment testing.
See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md),
[docs/DOMAIN_MODEL.md](docs/DOMAIN_MODEL.md),
[docs/API_CATALOG.md](docs/API_CATALOG.md), and
[docs/ROADMAP.md](docs/ROADMAP.md) for the application boundaries, catalogue
model, current REST routes, and remaining phases.
See [docs/FRONTEND_DESIGN.md](docs/FRONTEND_DESIGN.md) for the storefront design
tokens, RTL conventions, API integration, and money/date presentation rules.
