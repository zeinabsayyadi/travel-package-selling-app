# Dependency Versions

Versions below were checked against the npm registry on 2026-11-30. Direct
dependencies are pinned exactly; `pnpm-lock.yaml` records the resolved
transitive dependency graph.

## Runtime and package manager

| Tool    | Version | Reason                                                                                                                          |
| ------- | ------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Node.js | 24.18.0 | Installed runtime; Node 24 is an active LTS line and meets the Next.js (`>=20.9.0`) and NestJS (`>=20.11`) engine requirements. |
| pnpm    | 12.23.0 | Latest stable registry release checked at setup; pinned through `packageManager`.                                               |

## Frameworks and development tools

| Package                    | Version | Reason                                                                                          |
| -------------------------- | ------- | ----------------------------------------------------------------------------------------------- |
| `next`                     | 16.4.6  | Latest stable Next.js release checked at setup.                                                 |
| `react`                    | 19.3.1  | Latest stable React release checked at setup; satisfies Next.js's React 19 peer range.          |
| `react-dom`                | 19.3.1  | Matching React release.                                                                         |
| `lucide-react`             | 1.84.0  | Latest stable Lucide React release checked at setup; supports React 19.                         |
| `tailwindcss`              | 4.3.5   | Latest stable Tailwind CSS release checked at setup.                                            |
| `@tailwindcss/postcss`     | 4.3.5   | Matching Tailwind PostCSS integration.                                                          |
| `@nestjs/common`           | 12.6.3  | Latest stable NestJS core package release checked at setup.                                     |
| `@nestjs/core`             | 12.6.3  | Latest stable NestJS core package release checked at setup.                                     |
| `@nestjs/platform-express` | 12.6.3  | Matching NestJS HTTP platform adapter.                                                          |
| `@nestjs/config`          | 12.1.1  | Validated environment configuration for NestJS 12.                                           |
| `@nestjs/jwt`             | 12.0.5  | NestJS 12 JWT signing and verification.                                                       |
| `@nestjs/swagger`         | 12.1.3  | OpenAPI support with peer ranges for NestJS 12 and installed TypeScript 5.9.3.                 |
| `@nestjs/throttler`       | 6.8.0   | In-memory per-IP endpoint throttling; peer ranges include NestJS 12.                           |
| `argon2`                  | 0.45.2  | Argon2id password hashing; stable release supports Node 22+ and macOS ARM64 binaries.           |
| `class-validator`         | 0.15.1  | DTO validation decorators used by Nest's strict `ValidationPipe`.                            |
| `class-transformer`       | 0.5.1   | DTO transformation used with `class-validator`.                                              |
| `cookie`                  | 2.0.2   | Parse the opaque refresh cookie without storing or logging its raw value.                     |
| `helmet`                  | 8.3.0   | Security headers for the Express-based Nest API.                                             |
| `@nestjs/cli`              | 12.0.15 | Latest stable NestJS CLI release checked at setup.                                              |
| `reflect-metadata`         | 0.2.2   | Latest stable release checked at setup; used by NestJS decorators.                              |
| `rxjs`                     | 7.8.2   | Latest stable release checked at setup; required by NestJS.                                     |
| `prisma`                   | 7.10.1  | Latest stable Prisma ORM release checked at setup.                                              |
| `@prisma/client`           | 7.10.1  | Matching Prisma Client release.                                                                 |
| `@prisma/adapter-pg`       | 7.10.1  | Matching Prisma PostgreSQL driver adapter; required by Prisma 7.                                |
| `pg`                       | 8.23.1  | Latest stable Node PostgreSQL driver; resolved by `@prisma/adapter-pg`.                         |
| `typescript`               | 5.9.3   | Newest stable TypeScript 5.x release checked at setup.                                          |
| `eslint`                   | 10.16.0 | Latest stable ESLint release checked at setup.                                                  |
| `typescript-eslint`        | 8.74.0  | Latest stable release checked at setup; peer ranges support ESLint 10 and TypeScript below 6.1. |
| `@next/eslint-plugin-next` | 16.4.6  | Matching official Next.js lint plugin.                                                          |
| `prettier`                 | 3.10.1  | Latest stable Prettier release checked at setup.                                                |
| `@types/node`              | 24.19.4 | Latest stable Node 24 type definitions checked at setup.                                        |
| `@types/react`             | 19.3.3  | Latest stable React type definitions checked at setup.                                          |
| `@types/react-dom`         | 19.3.0  | Latest stable React DOM type definitions checked at setup.                                      |
| `@types/express`           | 5.0.6   | Latest stable Express type definitions checked at setup.                                        |

## Compatibility notes

- TypeScript 7.0.2 was the latest release overall, but this project explicitly
  requires TypeScript 5.x for compatibility across Next.js and NestJS. The
  newest stable 5.x release, 5.9.3, is used consistently in the workspace.
- ESLint 10.16.0 is used with the official standalone Next.js ESLint plugin.
  The aggregated `eslint-config-next` also brings React/import/accessibility
  plugins whose latest releases still declare peer support only through ESLint
  9, so it is intentionally omitted rather than downgrading ESLint to an
  unsupported release. Next.js-specific lint rules remain enabled.
- Next.js supports React `^19.0.0`; React and React DOM are both pinned to
  19.3.1.
- Prisma 8.0.0-rc.36 is currently a prerelease; the latest stable ORM release,
  7.10.1, is used instead.
- PostgreSQL 19.0 is the newest stable major release, but local development
  uses PostgreSQL 18.7, a supported mature branch, until Prisma 7 compatibility
  with PostgreSQL 19 is verified. PostgreSQL 18 is supported through November 2030.
- Authentication dependencies are pinned to stable releases and use NestJS 12
  peer-compatible versions. `@nestjs/throttler` uses its in-memory store; no
  Redis dependency was added.
- The Argon2 install script is explicitly allowed in `pnpm-workspace.yaml` to
  install its native binding. The unrelated `@scarf/scarf` analytics install
  script is explicitly denied.
- Payment processing and marketplace business APIs remain out of scope.
