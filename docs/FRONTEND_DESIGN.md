# Frontend design system

## Visual language

The storefront uses warm ivory surfaces, forest green for navigation and
primary actions, and muted terracotta for emphasis. Cards and filters use fine
neutral borders and mostly square corners. Destination artwork carries the
visual interest while content remains readable and price hierarchy stays
clear. Empty catalogue states are expected: the UI only displays products and
destinations returned by the public API.

## Tokens and layout

Design tokens live in `apps/web/src/app/globals.css` as CSS custom properties:

- Paper `#FAF8F3`, surface `#FFFEFA`, warm surface `#F2EFE7`.
- Forest `#174C43` and deep forest `#103A34`.
- Terracotta `#C97850`.
- Text `#252B29`, muted text `#727A76`, border `#E8E5DE`.
- Content container max width is 1220px. Spacing follows a compact 4/8/12/16px
  rhythm with larger 24/32/48/64/80px section steps.

The handcrafted layout responds at 1050px and 720px. Product and destination
grids become two columns on tablets and mobile; the header becomes a keyboard
operable menu button on narrow screens. Logical CSS properties are used for
inline placement and padding.

## Typography and RTL

The document language and direction are `fa` and `rtl`. The fallback font stack
is Vazirmatn, Noto Sans Arabic, Tahoma, then Arial/system sans-serif. No local
Persian font asset was present and the storefront does not fetch fonts from a
CDN. A local Vazirmatn font can be added under `apps/web/src/app/fonts/` later
and registered with `next/font/local`.

Use Persian-facing copy and `Intl.NumberFormat('fa-IR')`. Wrap airport codes,
flight numbers, times, and prices in `<bdi>` or explicit `dir="ltr"` where that
improves mixed-script reading. Do not reverse directional icons that represent
physical direction. Components use semantic headings, labels, links, buttons,
focus indicators, and reduced-motion preferences.

## Routes

- `/` — featured destinations and published products, plus search and product
  category navigation.
- `/products` — API-backed search, destination/type/price/duration filters,
  allowlisted sorting, and pagination synchronized to query parameters.
- `/destinations/[slug]` — destination information and paginated published
  products for that destination.
- `/products/[slug]` — shared product summary and type-specific package, flight,
  accommodation, or activity details.

On mobile, catalogue filters start collapsed behind an accessible button. The
button shows the number of active filter groups, and a summary keeps applied
values visible while collapsed. Applying uses the existing GET form, so query
parameters, pagination links, and browser back/forward navigation remain URL
based. The expanded filter list has a bounded viewport height and its own
vertical scrolling area. Desktop keeps the full filter panel open.

## API integration and environment

The server-side typed API client lives in `apps/web/src/lib/api/client.ts`.
Configure `API_BASE_URL` in `apps/web/.env.local`; the example value is
`http://localhost:3001/api/v1`. It is not a `NEXT_PUBLIC_` variable and is not
sent to browsers. Requests revalidate after 60 seconds. Network failures,
non-success status codes, and malformed list/detail responses become explicit
Persian error states. The app consumes the public Phase 3 endpoints documented
in [`API_CATALOG.md`](API_CATALOG.md).

## Money and dates

`formatMoney` accepts the API's decimal string and a currency code. Toman is
formatted as whole Toman without conversion. Other currencies are formatted
according to the ISO currency fraction digits supplied by `Intl`, preserving
their stored minor-unit amount. The original amount is parsed as `BigInt`; no
floating-point arithmetic is used.

## Customer account and cart

Customer routes use the same RTL tokens and Persian field styles as the
storefront. The short-lived access token stays in module memory; refresh relies
on the API's HttpOnly cookie. Account routes preserve safe internal `next`
paths, and the cart renders only server-derived current prices. Currency groups
are shown separately. Unavailable cart records remain visible until the
customer removes them. The storefront does not offer a cart action for
accommodation and activity products because their required booking selections
are not modeled yet.

`formatJalaliDate` and `formatJalaliDateTime` use the built-in `Intl` Persian
calendar and `Asia/Tehran` timezone. API timestamps remain unchanged and only
their presentation is localized.

## Images and known API limits

Images use the API's URL and alt-text metadata when present. Since suppliers
may configure arbitrary public image hosts and no host allowlist exists, the
storefront renders these remote URLs unoptimized through Next Image. A local
mountain illustration is used when an image is missing or fails to load, so
the site does not depend on image hosts for layout or basic use. No image
service or upload endpoint is used.

The API does not provide reviews, ratings, availability, remaining seats,
weather, live inventory, or translated labels. The storefront does not display
those claims. Product and destination content language depends on the records
stored by administrators; this frontend does not invent a translation layer.

## Phase 4.1 development catalogue

Use the existing development seed first, then opt in to the separate sample
seed from the repository root:

```sh
corepack pnpm --filter @travel-platform/api db:seed
NODE_ENV=development PHASE41_DEV_SEED_CONFIRM=yes corepack pnpm --filter @travel-platform/api db:seed:development
```

The separate entry point requires `NODE_ENV=development`, the explicit
`PHASE41_DEV_SEED_CONFIRM=yes` flag, PostgreSQL, and a loopback database host.
It does not change `prisma db seed` or production configuration. It only writes
the reserved `phase41-*` provider, destination, product, package, and component
records; collisions without the sample marker stop the run. The seed stores
Toman amounts as Prisma `BigInt` integers under `TOM` (one unit is one whole
Toman), with no supplier-cost data.

It creates three published trip packages, three flights, three accommodations,
four activities, and one draft activity. The 13 published products provide a
second catalogue page. The packages have relational itineraries, included and
separately priced components. Some products have image metadata; others
exercise the image fallback. Sample slugs and detail routes are:

- `/products/phase41-yazd-classic` and `/products/phase41-kashan-weekend`
- `/products/phase41-yazd-desert-sunset`
- `/products/phase41-tehran-yazd`, `/products/phase41-yazd-tehran`, and
  `/products/phase41-yazd-mashhad`
- `/products/phase41-yazd-house`, `/products/phase41-kashan-garden-stay`, and
  `/products/phase41-yazd-courtyard-room`
- `/products/phase41-yazd-old-town-walk`, `/products/phase41-kashan-finn-garden`,
  `/products/phase41-yazd-stargazing`, and `/products/phase41-kashan-cooking`
- `/products/phase41-draft-desert-walk` returns the public not-found state
- `/products?type=TRIP_PACKAGE`, `/products?type=FLIGHT`,
  `/products?type=ACCOMMODATION`, and `/products?type=ACTIVITY`

The seeded photos use a public Unsplash image URL; image-host availability is
outside the local application. The existing remote-image fallback remains the
expected behavior when an image cannot load.

The route smoke test verifies server-rendered content and filter query state.
No browser automation or screenshot runner is installed in this workspace, so
the 375×812, 412×915, 768×1024, 1280×800, and 1440×900 viewport and expanded
filter interaction checks still require manual browser review.

## Build note

The installed Next.js 16 CLI supports `next build --webpack`. In this
environment, the default Turbopack build can fail when its CSS worker is denied
local port binding by the sandbox. The webpack build was verified as the
production-build fallback; use the default build where the environment permits
Turbopack's worker process.
