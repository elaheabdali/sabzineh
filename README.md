# Sabzineh — سبزینه

[![CI](https://github.com/elaheabdali/sabzineh/actions/workflows/ci.yml/badge.svg)](https://github.com/elaheabdali/sabzineh/actions/workflows/ci.yml)

**A multi-vendor marketplace for organic and local food, with a weekly subscription box.**
One Next.js App Router application serves three roles — customer, vendor and admin — separated by route groups and server-side RBAC guards. Bilingual (Persian RTL / English LTR) end to end.

**Live demo:** https://sabzineh-web.netlify.app

![Sabzineh — fresh from the farm](https://sabzineh-web.netlify.app/og.jpg)

## Demo accounts

| Role     | Email                | Password |
| -------- | -------------------- | -------- |
| Customer | customer@sabzineh.ir | demo1234 |
| Vendor   | vendor@sabzineh.ir   | demo1234 |
| Admin    | admin@sabzineh.ir    | demo1234 |

## What it does

**Customers** — nested-category mega menu, URL-synced faceted filtering (vendor, price, attributes, rating) with counts, typo-tolerant search (Postgres `pg_trgm` ranking), cart → checkout → payment (Zarinpal sandbox), weekly subscription boxes with wallet-funded auto-renewal, wallet top-up, orders, reviews, support tickets, notifications, and an AI shopping assistant.

**Vendors** — product CRUD with image upload + cropping (Vercel Blob), AI-generated product descriptions (OpenAI-compatible API with a template fallback), order fulfilment flow, subscription plans (publish gating, mid-period plan changes with pro-rated wallet settlement), commission payouts, and a 14-day sales chart.

**Admins** — product moderation (bulk publish/archive), vendor approvals, banner & campaign management, plan management, category tree drag-and-drop, reports with CSV export, support-ticket queue, and a full audit log.

## Measured quality

- **Lighthouse (live home page): Performance 97** — Accessibility 96, Best Practices 92, SEO 92
- **276 unit tests** (Vitest) and a **Playwright E2E suite on Chromium + Firefox**, including an axe accessibility suite — all green in CI
- CI runs typecheck, lint, unit tests, production build and E2E on every push

## Engineering notes

- **Server-side money:** the client never decides a total. Orders re-price on the server; payment sits behind a `PaymentPort` (Mock / Zarinpal sandbox) with idempotency keys scoped to the order owner, and a failed gateway call compensates the order instead of leaving orphaned debits.
- **Two data adapters, one interface:** every store (catalog, orders, billing, tickets…) is implemented twice — Prisma/Postgres for production and an in-memory seed adapter for tests and local dev — selected by the presence of `DATABASE_URL`.
- **Search ranking:** `pg_trgm` GIN indexes with `word_similarity()` ranking (whole-string similarity under-scores long Persian titles), mirrored by a pure TypeScript scorer in the memory adapter.
- **Rate limiting:** sliding-window limits on login, registration, payment initiation and the AI surfaces (429 past the limit), with the e2e harness opting out explicitly via env.
- **Security headers:** a strict CSP — which famously blocked the site's own product photos until the Blob host was allow-listed; the fix is documented in the commit history (PR #15).

## Stack

| Layer     | Choice                                                                 |
| --------- | ---------------------------------------------------------------------- |
| Framework | Next.js 16 (App Router, Turbopack), React 19, TypeScript (strict)      |
| Styling   | Tailwind CSS v4 (CSS-first `@theme`), custom "Iranian garden" design system |
| State     | Zustand (cart, persisted), TanStack Query                              |
| Data      | Prisma + PostgreSQL (Neon), migrations + seed                          |
| Forms     | React Hook Form + Zod                                                  |
| i18n      | next-intl, FA (RTL) / EN                                               |
| Payments  | Zarinpal sandbox behind a payment-port interface                       |
| Storage   | Vercel Blob (OIDC auth)                                                |
| Tests     | Vitest + React Testing Library, Playwright, axe-core                   |
| Monorepo  | pnpm workspaces + Turborepo (`apps/web`, `packages/ui`, `packages/types`, `packages/config`) |

## Run it locally

```bash
pnpm install
pnpm dev          # memory-adapter mode: no database needed, seeds 120 products
```

For the full Postgres mode, set `DATABASE_URL` (see `.env.example`), then:

```bash
pnpm --filter web exec prisma migrate deploy
pnpm --filter web exec prisma db seed
```

## Project structure

```
apps/web        Next.js app (routes by role: (shop), (vendor), (admin), (account))
packages/ui     Shared components (MegaMenu, DataTable, Uploader…)
packages/types  Shared DTOs and Zod schemas
packages/config Tailwind theme / design tokens
```
