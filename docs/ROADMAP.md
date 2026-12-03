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

## Remaining phases

- **Later — Commerce workflows:** checkout, orders, payment-provider
  integration, booking fulfillment, and customer order history.
- **Later — Supplier operations:** supplier self-service portal and related
  onboarding/workflow controls.

Phase ordering and scope require product-owner approval before implementation.
Phase 5 does not include checkout, order placement, payments, bookings, or
supplier integrations. Those remain later phases and require separate approval.
