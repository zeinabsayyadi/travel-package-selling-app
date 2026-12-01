---
name: frontend-design-rtl
description: Design and implement this travel marketplace's responsive Next.js interfaces with intentional Persian typography, RTL behavior, and reusable visual patterns.
---

# Frontend design and RTL

Use this skill for frontend work in `apps/web`. Read the existing app and `README.md` first; follow established project decisions and avoid broad rewrites.

## Project context

- Next.js App Router, React, TypeScript, and Tailwind CSS in a pnpm workspace.
- The product is a Persian-first travel marketplace for Iranian customers, with future English and Turkish localization in mind.
- Default to warm ivory, forest green or dark teal, muted terracotta accents, neutral grays, strong destination imagery, and clear booking and price hierarchy.
- Design for a welcoming, practical marketplace rather than an exclusive luxury agency or generic admin dashboard.

## Implementation guidance

- Use semantic, accessible React components and responsive layouts. Keep shared patterns reusable without hiding page-specific composition behind excessive abstractions.
- Set document language and direction correctly. Use logical CSS properties (`margin-inline`, `padding-inline`, `inset-inline`, etc.) so RTL and future LTR layouts work without brittle left/right overrides.
- Choose Persian-capable typography and preserve readable line height, spacing, and alignment for Persian text. Check mixed Persian/Latin text, numbers, prices, and icons for bidi issues.
- Format Persian-facing dates with Jalali presentation and numbers/currency with locale-aware formatters in the presentation layer; retain standard timestamps and canonical values in APIs.
- Maintain clear focus states, keyboard access, contrast, labels, and meaningful image alternatives. Avoid color-only status cues.
- Use the existing Next.js and Tailwind versions and project conventions. Verify current official documentation before relying on version-sensitive framework behavior or adding dependencies.
