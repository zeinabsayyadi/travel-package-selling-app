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

## Build note

The installed Next.js 16 CLI supports `next build --webpack`. In this
environment, the default Turbopack build can fail when its CSS worker is denied
local port binding by the sandbox. The webpack build was verified as the
production-build fallback; use the default build where the environment permits
Turbopack's worker process.
