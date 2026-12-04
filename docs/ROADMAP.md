# Roadmap

## Completed

- **Phase 1 — Database foundation:** workspace, PostgreSQL/Prisma schema,
  migrations, Toman convention, and repeatable demo seed.
- **Phase 2 — Backend core and identity:** NestJS foundation, authentication,
  refresh sessions, roles, permissions, and BigInt JSON representation.
- **Phase 3 — Catalogue APIs:** destinations, supplier administration,
  products and type details, images as URL metadata, trip-package itinerary and
  components, publishing/archive, public catalogue filters, and API tests.
- **Phase 4 — Frontend marketplace:** Persian RTL homepage, product catalogue,
  destination pages, product detail pages for all four product types, design
  system, and server-side integration with the Phase 3 public APIs.
- **Phase 4.1 — Storefront refinement and real-data validation:** collapsed
  mobile filters with URL-preserved state, refined desktop hero sizing,
  development-only catalogue samples, and API/SSR validation across all four
  product types. Browser viewport screenshots remain a manual check because
  this workspace has no browser automation.
- **Phase 5 — Customer accounts and persistent cart:** account registration,
  login/session restoration, profile and password management, customer-owned
  PostgreSQL carts, current-price validation, and storefront account/cart UI.
- **Phase 6A — Cart quantity and catalogue filters:** participant quantities
  for supported products, exact cart totals, and URL-synchronized product-type
  filtering.
- **Phase 6B — Transactional checkout:** customer-owned cart validation,
  database-authoritative pricing, immutable order-item snapshots, persisted
  idempotency, and order confirmation without payment or booking confirmation.
- **Phase 6C — Booking lifecycle and supplier coordination:** supplier-specific
  pending bookings from immutable order snapshots, partial fulfilment,
  customer-safe status display, and audited manual staff transitions.
- **Phase 6D — Customer order history and details:** authenticated paginated
  order history, immutable snapshot details, separate payment and booking
  progress, and customer-safe payment attempts.
- **Phase 6E — Administrative order management:** permission-protected
  operational search and details, explicit order-status transitions, private
  staff notes and audit events, and reviewed customer cancellation requests.
- **Phase 7A — Admin shell and overview:** responsive permission-aware
  navigation and a database-backed dashboard with separate currency totals.
- **Phase 6G — Customer journey and payment completion:** role-neutral account
  access with permission-aware admin navigation, product-specific purchase
  eligibility, grouped customer bookings with complete package itineraries,
  and server-verified ZarinPal v4 payments with exact Toman-to-Rial conversion.

## Remaining phases

- **Phase 7B–7G — Administration:** product/package, destination/supplier,
  order/booking, settings/banner, user/role workflows, and integration
  acceptance.

- **Later — Supplier operations:** supplier self-service portal and related
  onboarding/workflow controls.

Phase ordering and scope require product-owner approval before implementation.
Checkout creates unpaid pending orders. Supplier bookings are materialized only
after server-side payment verification; each customer-facing order item appears
as one booking group even when internal supplier fulfilment rows are separate.
Cancellation requests require an explicit staff decision; approval does not
cancel supplier bookings, change payment/order status, or issue refunds.
Refunds and external supplier integrations remain outside the completed
Phase 6 scope.
