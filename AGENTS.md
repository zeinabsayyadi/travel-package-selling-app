# Project instructions

- This is a pnpm TypeScript monorepo. Keep the backend a NestJS modular
  monolith, use Prisma for PostgreSQL access, and follow the current docs and
  migrations as the source of truth.
- Load `backend-database-engineering` for API/database work and
  `frontend-design-rtl` for web interface work.
- Store marketplace-facing amounts as integer Toman (`TOM`): one stored unit is
  one whole Toman. Store other currencies in their standard minor unit with an
  explicit currency code. Never use floating point for money.
- Nest API responses serialize `bigint` values as decimal JSON strings. Do not
  convert them to JavaScript `Number`. Keep payment-provider conversion at the
  provider integration boundary.
- Treat applied migrations and database records as durable. Review migrations
  and preserve data; never reset or drop an existing database to make a check
  pass. Keep credentials in ignored environment files and never log or commit
  them.
- Stay within the phase the user requested. Do not begin a later project phase
  without explicit approval.
