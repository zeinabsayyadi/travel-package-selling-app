# Authentication and authorization

## Account identity and registration

Customers register with an email address, an Iranian mobile number, or both.
Email is trimmed and lowercased. Iranian mobile numbers are normalized to
`+98` E.164 form, including Persian and Arabic-Indic digits. The database
unique constraints remain authoritative when concurrent registrations race.
Registration always assigns `CUSTOMER` on the server; request DTOs reject
unknown fields, including roles and permissions.

Contact details are **not verified**. No verification status is returned or
implied. Email/SMS verification can be added later. Passwords must be 12–128
characters and are stored as Argon2id hashes. Password hashes are omitted from
queries used for authentication responses and are never included in JWTs.

## Tokens and sessions

- Access tokens are HS256 JWTs with a 10-minute default lifetime, configured
  issuer and audience, and only `sub`, `jti`, and standard JWT time/issuer/
  audience claims. The allowed lifetime range is 60–900 seconds.
- Refresh tokens are opaque 256-bit random values. The browser receives them
  only in an `HttpOnly`, `SameSite=Lax` cookie scoped to `/api/v1/auth`; the
  cookie is `Secure` in production. The API response body never contains a
  refresh token.
- PostgreSQL stores only a SHA-256 hash of each refresh token. Rotation marks the
  old row as rotated and creates its replacement in one transaction. Reuse of
  a rotated token revokes every still-active row in that token family. Logout
  revokes the family; logout-all revokes the user's active refresh sessions.
- Access tokens are stateless and remain valid until expiry, including after
  logout or logout-all. Their maximum configured lifetime is 15 minutes. Every
  authenticated request rechecks that the user is active and loads current
  roles/permissions from PostgreSQL, so disabling an account or changing its
  grants takes effect on the next request.

## Authorization

Authentication validates identity. `AccessTokenGuard` loads the active user and
current RBAC grants; `AccessControlGuard`, `RequireRoles`, and
`RequirePermissions` enforce backend policies. Role checks accept any declared
role; permission checks require every declared permission. Controllers should
use explicit response DTOs and permission metadata for future protected
operations.

The seed creates `CUSTOMER` and `ADMIN` roles. Customers receive only
`products.read`; administrators receive the initial permission catalogue.
Administrative orders use separate `orders.read`,
`orders.status.manage`, `orders.notes.manage`, `orders.cancellations.read`, and
`orders.cancellations.decide`, and `dashboard.read` permissions. An
administrator's own effective permission keys are included in their safe
profile so the client can hide unavailable navigation; this does not authorize
requests, which remain protected by backend guards. No administrator user or
default password is seeded. Public registration has no input for role or
permission assignment. New permission keys are added by the authorization
seed; additive permission migrations provision the same grants for existing
deployments.

## Rate limits and browser settings

The API applies a global in-memory limit of 120 requests per minute per client
IP, with tighter per-IP limits on registration/login (5 per minute) and refresh
(10 per minute). This requires no Redis. The in-memory store is per process; a
multi-instance deployment needs a shared rate-limit store before relying on
aggregate limits.

`CORS_ORIGINS` is a comma-separated allowlist of exact origins; wildcard
origins are rejected. Auth state-changing routes also require an exact allowed
`Origin` header, including routes that rely on the refresh cookie. This is the
application's CSRF origin check; browser clients must send their configured
storefront origin. Production origins must use HTTPS. `TRUST_PROXY_HOPS`
defaults to zero and should be set to the exact trusted proxy hop count when
running behind a known reverse proxy. Helmet security headers are enabled;
HSTS is enabled only in production.

## Configuration and endpoints

Copy `.env.example` to `.env`. Generate `JWT_ACCESS_SECRET` with a private
random value of at least 32 bytes (for example, `openssl rand -base64 48`).
Never commit or log it. Issuer and audience are explicit configuration values.

The API is prefixed `/api/v1`; OpenAPI documentation is available at
`/api/docs`.

| Method | Path                      | Access         | Behavior                                                                             |
| ------ | ------------------------- | -------------- | ------------------------------------------------------------------------------------ |
| POST   | `/api/v1/auth/register`   | Public         | Create customer and return access token; set refresh cookie.                         |
| POST   | `/api/v1/auth/login`      | Public         | Generic credential errors; return access token and set refresh cookie.               |
| POST   | `/api/v1/auth/refresh`    | Refresh cookie | Rotate session and return a new access token.                                        |
| POST   | `/api/v1/auth/logout`     | Refresh cookie | Revoke refresh-token family and clear cookie.                                        |
| GET    | `/api/v1/auth/me`         | Bearer token   | Return the safe current-user profile, roles, and effective permission keys.          |
| PATCH  | `/api/v1/auth/me`         | Bearer token   | Update name, email, and/or phone; at least one contact remains required.             |
| PATCH  | `/api/v1/auth/password`   | Bearer token   | Verify and replace password; revokes refresh sessions and clears the current cookie. |
| POST   | `/api/v1/auth/logout-all` | Bearer token   | Revoke all refresh sessions and clear cookie.                                        |

Invalid login identifiers and passwords use the same `401` response. Duplicate
registration returns a generic `409` without identifying which contact field
conflicted. A valid registration response does not imply contact verification.

The web app keeps the short-lived access token in module memory. It is not
written to local or session storage. Refresh uses the HttpOnly cookie and a
single-flight request in one tab; browsers with Web Locks also serialize
refresh rotation across tabs. Browsers without Web Locks can still race if two
tabs refresh simultaneously. The storefront and API should remain same-site
for the configured `SameSite=Lax` refresh cookie to be sent.
