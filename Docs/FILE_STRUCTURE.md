# Oowapp — File & Folder Structure Reference

**Last Updated:** 2026-12-01
**Scope of this restructuring:** `src/lib/` (database, middleware, config, status, and the ~95-file `services/` layer), plus moving root-level architecture docs into `Docs/`.
**Companion doc:** `Docs/INFRASTRUCTURE.md` (full architecture analysis) · `Docs/Prompt_1.md` (the task this restructuring implements).

---

## 1. Why the scope is `src/lib/`, not the whole repo

Before moving anything, the existing structure was inspected end-to-end (`Docs/INFRASTRUCTURE.md`, 757 `.ts`/`.tsx` files). Two areas were **already** well-organized by domain and were left untouched:

- **`src/app/`** — Next.js App Router. Route location is dictated by the framework (folder path = URL path), and it was already grouped by role: `admin/`, `super-admin/`, `staff/`, `order/[slug]/`, `api/admin/*`, `api/customer/*`, etc. Moving these into a forced `frontend/`/`backend/` split would break routing and contradicts the task's own instruction *"Do not move files into folders that violate Next.js conventions."*
- **`src/components/`** — already split by domain (`admin/`, `customer/`, `super-admin/`, `display/`, `landing/`, `printing/`, `shared/`, `ui/`). ~230 components already live under a sensible grouping; re-sorting them was judged low-value, high-risk (every component is one `use client` boundary away from a Server Component, and misclassifying one breaks the build in a way that's easy to miss by inspection).

**`src/lib/`** was the area `Docs/INFRASTRUCTURE.md` itself flagged as disorganized (see its "Identified Issues & Recommendations → Code Organization" section): 29 unrelated files sitting flat at `src/lib/`, and ~70 business-logic services sitting flat at `src/lib/services/` with no grouping beyond filename prefixes. That is what this pass fixes.

Framework-required files were **not** touched: `src/proxy.ts` (Next.js 16 renamed `middleware.ts` → `proxy.ts`; must stay at the same level as `src/app/`), `src/instrumentation.ts` (same constraint), `src/generated/prisma/` (Prisma's configured `output` path in `prisma/schema.prisma`), and `src/lib/utils.ts` (the `cn()` helper — `components.json` hardcodes `"utils": "@/lib/utils"` as the shadcn/ui alias; renaming or moving it would break every future `npx shadcn add`).

---

## 2. Final directory tree (`src/lib/`)

```
src/lib/
├── database/                  # Prisma connection + provider selection
│   ├── db.ts
│   └── db-provider.ts
│
├── middleware/                 # Auth, session, authorization, request guards
│   ├── auth.ts                 # JWT creation/verification
│   ├── session.ts              # Admin/super-admin session + requireAdminSession()
│   ├── customer-auth.ts
│   ├── customer-session.ts
│   ├── staff-auth.ts
│   ├── staff-session.ts
│   ├── staff-permissions.ts    # Role-based permission checks
│   ├── agent-auth.ts           # Print agent authentication
│   ├── shop-actor.ts           # Shop authorization context
│   ├── rate-limit.ts
│   └── api-utils.ts            # NotFoundError/ConflictError/etc + API helpers
│
├── config/                     # Static catalogs & app-wide config constants
│   ├── business-types.ts
│   ├── currencies.ts
│   ├── display-types.ts
│   ├── feature-flags.ts
│   ├── plans-features-catalog.ts
│   └── reports-catalog.ts
│
├── status/                     # Cross-cutting status enums (not tied to one service)
│   ├── order-status.ts
│   ├── return-status.ts
│   ├── loss-damage-status.ts
│   └── printer-status.ts
│
├── services/                   # Business logic, grouped by business domain
│   ├── orders/                 # order-items, order-payment-status, order-search,
│   │                           #   bill-number, billing, customer-order-session, table-session
│   ├── display/                # display, prep-time
│   ├── catalog/                # product, category, item-settings, menu-import
│   ├── purchasing/             # purchase, purchase-number, expense, party, party-pricing
│   ├── pricing/                # pricing, pricing-resolver, tax, coupon, cashback-campaign
│   ├── payment/                # razorpay, wallet, refund-calculation
│   ├── subscription/           # subscription + 11 subscription-* files (billing, checkout,
│   │                           #   autopay, coupon, limits, reminders, tax, terms,
│   │                           #   transaction-admin, usage, admin)
│   ├── print/                  # auto-print, print-agent, print-job, print-payload, printer
│   ├── returns/                # return-eligibility, return-request, return-reservation, return-search
│   ├── notifications/          # notification, push, email, email-otp, email-templates, whatsapp
│   ├── analytics/               # analytics, business-analytics, platform-analytics, profit
│   ├── business/               # business-management, feature-permission, plan, shop, audit-log
│   ├── loyalty/                 # referral, rewards, review
│   ├── inventory/              # stock, loss-damage
│   ├── reports/                # sales/profit/stock/cashbook/... report builders (pre-existing, untouched)
│   └── image-upload.ts         # Cloudinary upload — kept at services root (used by catalog,
│                                #   returns-evidence, and loss-damage flows alike; no single owner)
│
├── printing/                   # Printer protocol/hardware layer — UNCHANGED
│   ├── print-service.ts        # Orchestration (calls services/print/* for job bookkeeping)
│   ├── escpos.ts, receipt-lines.ts, capability.ts, agent-client.ts, bridge-token-store.ts
│   └── adapters/                # bluetooth.ts, usb.ts, wifi.ts, bridge.ts, rawbt.ts, system-print.ts
│
├── utils/                      # Pure, stateless helper functions
│   ├── currency.ts, date.ts, date-range.ts, relative-time.ts, local-store.ts, slugify.ts,
│   │   safe-url.ts, bill-figures.ts, cash-bank-bucket.ts, upi.ts, chime.ts, sample-bill-data.ts
│   ├── report-columns.ts, report-export.ts, report-pdf.ts, invoice-pdf.ts, subscription-invoice-pdf.ts
│   └── order-history-storage.ts, link-guest-orders.ts, referral-attribution.ts   # moved here (client-side
│                                                                                  #   localStorage/URL utilities)
│
├── validation/                 # Zod schemas — UNCHANGED (already 1 file per domain, flat is fine here)
├── types/                      # Shared TS types — UNCHANGED (only 4 files)
├── hooks/                      # Client-side React hooks — UNCHANGED
├── server/                     # Server-only utilities (order-events.ts, SSE) — UNCHANGED
│
├── api-client.ts               # Frontend fetch wrapper — stays at lib root (cross-cutting, used
│                                #   by every client component; not a backend/service concern)
├── utils.ts                    # shadcn/ui `cn()` — MUST stay here, components.json hardcodes this path
└── serialize.ts                # Generic data serialization helper
```

`src/lib/services/reports/` already existed as its own domain folder before this pass and was left as-is.

---

## 3. Root-level documentation

```
README.md, CLAUDE.md, AGENTS.md        # stay at repo root (GitHub/tool conventions; AGENTS.md
                                         #   is regenerated by `next dev`, see its own header comment)
Docs/
├── INFRASTRUCTURE.md                   # Full architecture analysis (updated to match this structure)
├── FILE_STRUCTURE.md                   # This file
├── Prompt_1.md                         # The restructuring task definition
├── DEPLOYMENT.md                       # moved from repo root
├── SAAS_ARCHITECTURE.md                # moved from repo root
└── SUBSCRIPTION_POS_ARCHITECTURE.md    # moved from repo root
```

---

## 4. Folder responsibilities at a glance

| Folder | Responsibility | Analogous to prompt's suggested area |
|---|---|---|
| `src/app/` | Pages + API route handlers (Next.js App Router) | Frontend pages + backend route layer (framework-pinned) |
| `src/components/` | React components, by domain | Frontend |
| `src/lib/database/` | Prisma client + DB provider selection | Database |
| `src/lib/middleware/` | Auth, sessions, authorization, rate limiting, API error types | Middleware |
| `src/lib/services/*` | Business logic, one subfolder per domain | Backend |
| `src/lib/printing/` | Printer protocol/hardware integration | Integrations |
| `src/lib/config/`, `src/lib/status/` | Static catalogs, enums, flags | Shared |
| `src/lib/validation/` | Zod input schemas | Shared (API boundary) |
| `src/lib/types/`, `src/lib/utils/` | Shared types & pure helpers | Shared |
| `src/lib/hooks/` | Client-side React hooks | Frontend |
| `prisma/` | Schema + migrations | Database |
| `scripts/` | One-off/maintenance scripts (seeding, backfills) | Scripts |
| `print-agent/`, `bridge/` | Standalone Node processes outside the Next.js build | Integrations (external processes) |
| `Docs/` | All project documentation | Docs |

---

## 5. Naming conventions

- **kebab-case** for every filename (already the convention repo-wide; preserved).
- Service files are named after the entity/action they manage (`order-items.ts`, `subscription-checkout.ts`), not the folder they live in — the domain folder provides the grouping, the filename stays specific.
- Framework-mandated filenames are never renamed: `page.tsx`, `layout.tsx`, `route.ts`, `proxy.ts` (this version's `middleware.ts` equivalent), `instrumentation.ts`.
- `*-status.ts` → `src/lib/status/`. `*-catalog.ts` / feature flags / type enums → `src/lib/config/`. Both are config-shaped constants, not behavior.

---

## 6. Where to put new files

- **New business logic** → `src/lib/services/<existing-or-new-domain>/`. If it doesn't fit an existing domain folder (`orders`, `catalog`, `pricing`, `subscription`, `print`, `returns`, `notifications`, `analytics`, `business`, `loyalty`, `inventory`, `purchasing`, `display`, `reports`), create a new one rather than dropping it at `services/` root — `image-upload.ts` is the one deliberate exception, because it's genuinely cross-domain.
- **New auth/session/authorization logic** → `src/lib/middleware/`.
- **New API route** → `src/app/api/<role>/<resource>/route.ts`, following the existing admin/customer/staff/super-admin split. The route handler should stay thin and delegate to a `src/lib/services/*` function.
- **New Zod schema** → `src/lib/validation/<domain>.ts`, named to match the service it validates for.
- **New printer adapter** (new hardware protocol) → `src/lib/printing/adapters/`.
- **New pure utility function** (no DB/auth dependency) → `src/lib/utils/`.
- **New shared TypeScript type** → `src/lib/types/`.
- **New React hook** → `src/lib/hooks/`.
- **New status enum shared across services** → `src/lib/status/`.
- **New project documentation** → `Docs/`.

---

## 7. Verification performed

- `npx tsc --noEmit` — **passes**, zero errors.
- `npx eslint .` — 46 errors / 18 warnings, **identical before and after** the restructuring (verified by stashing the restructuring and re-running); all are pre-existing React-hooks/compiler findings in `src/components/*` and `src/types/*`, unrelated to this restructuring, left undisturbed per "preserve 100% existing functionality."
- `npx prisma validate` — schema valid, untouched.
- `npm run build` (`next build --webpack`) — **compiles successfully**, all 190 routes generated.
- Repo-wide grep confirms zero remaining references to any old `@/lib/...` import path (1244 import specifiers across 420 files were rewritten by a quote-boundary-exact codemod, so no partial/accidental matches).
