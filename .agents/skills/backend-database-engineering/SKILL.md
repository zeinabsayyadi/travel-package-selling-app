---
name: backend-database-engineering
description: Build and maintain this project's NestJS and PostgreSQL/Prisma backend foundations, schemas, migrations, seeds, and verification.
---

# Backend and database engineering

Use this skill for backend and database work in this repository. Read the relevant docs first, especially `docs/DATABASE.md`, `docs/DEPENDENCIES.md`, and `README.md`; the current implementation is the source of truth when docs disagree.

## Project context

- TypeScript workspace with a NestJS REST API in `apps/api`, Prisma 7, PostgreSQL, and a shared package.
- Keep the API a modular monolith. Use Nest modules and dependency injection, with database access in injectable services rather than route or bootstrap logic.
- Prisma's generated client lives in `apps/api/src/generated/prisma`; do not hand-edit generated files.
- Prisma config and local environment loading live in `apps/api/prisma.config.ts`. Keep credentials out of source, logs, and reports.
- The marketplace needs Persian-first catalog and booking domain support, while storing timestamps in timezone-aware database columns and keeping presentation conversions out of the database.

## Implementation guidance

- Preserve strict TypeScript and existing pinned workspace dependencies. Check official Prisma, NestJS, PostgreSQL, and package documentation before introducing APIs or dependencies whose compatibility may have changed.
- Model entities relationally. Use explicit foreign keys, unique constraints, indexes, lifecycle enums where useful, and deliberate delete behavior. Prefer archival for referenced catalog data.
- Represent money with integer minor/domain units in `BIGINT` columns and explicit currency codes. Handle JavaScript `bigint` serialization deliberately; never convert monetary values through floating point.
- Keep supplier cost and customer price separate. Historical order items need immutable product, price, currency, and component snapshots; payments and fulfillment state are separate concepts.
- Validate external input at DTO boundaries. Keep configuration typed and fail clearly when required environment variables are missing.
- Make seed operations repeatable through stable unique keys and upserts. Seed only clearly labeled non-production demo records; never create default credentials.
- Treat migration history as durable data. Review generated SQL before applying it, use the configured shadow database for development migrations, and never reset, drop, or rewrite an existing database or applied migration to force a check through.
- Prefer focused tests for constraints, money handling, snapshots, and service behavior. Report exactly which checks ran and their outcomes.
