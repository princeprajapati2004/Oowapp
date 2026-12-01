# Testing — What's Covered and What Isn't

**Last Updated:** 2026-12-01
**Implements:** `Docs/PHASE_1_AND_2.md` §1.1–1.4 (Phase 1 only)

---

## Honest coverage status

`npm run test:coverage` reports **~4% statement coverage of `src/lib/`** as of this pass. That is not a typo and not a target — it's what's actually true, and the number is reported here instead of a vague "70%+ coverage achieved" claim because it isn't achieved yet.

What the 4% represents: every **pure, DB-free function** in the modules below is tested close to 100%. The other ~96% of `src/lib` is `db.<model>.*` Prisma calls (services), React hooks, PDF/Excel generation, and framework-glue code — none of that is exercised by this unit suite, by design. Unit tests that mock Prisma line-by-line for ~90 service files were out of scope for this pass; the honest path to real coverage of that code is either (a) the integration suite (`tests/integration/`, runs against a real Postgres) or (b) a much larger follow-up investment matching `Docs/PHASE_1_AND_2.md`'s own 85-hour estimate for this phase.

## What's unit-tested (`tests/unit/`)

| File | What it covers |
|---|---|
| `services/billing.test.ts` | `src/lib/services/orders/billing.ts` — bill math, tax lines, merging |
| `services/refund-calculation.test.ts` | `src/lib/services/payment/refund-calculation.ts` — prorated refunds |
| `services/subscription.test.ts` | `src/lib/services/subscription/subscription.ts` — status/grace/expiry derivation |
| `services/pricing.test.ts` | `src/lib/services/pricing/pricing.ts` — price resolution, offers |
| `services/order-status.test.ts` | `src/lib/status/order-status.ts` — status flow, allowed actions |
| `services/business-types.test.ts` | `src/lib/config/business-types.ts` — business-type-driven copy/behavior |
| `utils/currency.test.ts`, `date.test.ts`, `bill-figures.test.ts`, `slugify.test.ts` | formatting/derivation utilities |
| `validation/auth.test.ts`, `checkout.test.ts`, `product.test.ts` | Zod schema acceptance/rejection |

These modules were chosen because they're pure (no `db` import at call time) and carry real business rules (refund proration, subscription grace periods, tax calculation) where a silent regression would be expensive. `src/lib/services/image-upload.ts`, every `*-report.ts` under `services/reports/`, and anything requiring `db.*` were left to the integration suite rather than mocked, since mocking Prisma per-model tends to test the mock, not the code.

## What's integration-tested (`tests/integration/`)

`npm run test:integration` spawns a **real, production-built** Next.js server (`next build --webpack` then `next start`, via `tests/integration/global-setup.ts`) against a real Postgres, and drives it with real `fetch()` calls — session cookies are minted directly with `signSession()` (same JWT the app itself verifies) rather than going through the OTP email flow, so no real email/SMS/payment gateway is ever contacted (those env vars are deliberately blanked for the spawned server). Covers unauthenticated/forged-session rejection, manual order creation with real bill-total math, order status transitions (including rejecting an invalid skip-ahead transition), cross-tenant isolation (shop A can't touch shop B's order), and subscription plan visibility (active/archived/inactive). See `tests/integration/admin-orders.test.ts` and `subscription-plans.test.ts` for the exact assertions.

**Why a full production build, not `next dev`:** the first implementation spawned `next dev` (Turbopack). Turbopack compiles each route lazily on its first request, and a test request landing inside that compile window got a transient 404 from Next's catch-all not-found page — confirmed by inspecting the actual response body (`Page not found` HTML, not the API's own `NotFoundError` JSON) while the underlying DB row was already correct. This reproduced in roughly 1 of 4–6 runs even with a warm-up request first. Switching to `next build && next start` (every route pre-compiled, no lazy compilation at all) removed the race entirely — 3 consecutive clean runs after the switch, versus intermittent failures before it. The cost is real: each `test:integration` run now pays for a full production build (~70–135s depending on cache warmth) before any test executes.

## What's E2E-tested (`tests/e2e/`)

Playwright, chromium only (not the doc's original chromium+firefox — kept to one browser to keep the suite's run time reasonable; add `firefox`/`webkit` projects in `playwright.config.ts` if cross-browser coverage becomes a requirement). `npm run test:e2e` builds and starts a real production server on its own port/test database (same reasoning as the integration suite). Covers: landing/login/super-admin-login pages render, an unauthenticated dashboard visit redirects to `/login`, a real Super Admin password login (success and wrong-password rejection), the customer menu page showing a seeded product, and an authenticated admin seeing a seeded order in the dashboard. 8 tests, verified passing twice in a row.

**Why Super Admin, not Business Admin, for the one real login E2E test:** Business Admin is the one role that's OTP-only (email + one-time code, no password — see `src/lib/middleware/auth.ts` and `Docs/SECURITY.md`'s auth table; Staff and Customer *do* have real passwords, Admin doesn't). This suite deliberately blanks `SMTP_HOST`/`NO_REPLY_EMAIL_PASSWORD` for the spawned test server so no real email can ever be sent. That makes it structurally impossible to drive a real OTP login through the browser here (the OTP is only ever known in-memory at send time, then bcrypt-hashed into the DB — unrecoverable, and the email carrying it would fail to send anyway). Super Admin still uses `email + password` (`src/app/api/super-admin/auth/login/route.ts`), so it's the one role an E2E test can log in as for real, with a test fixture's known plaintext password. Business-admin-authenticated flows (viewing the orders dashboard) are still covered — by injecting a session cookie signed the same way the app itself signs it (`context.addCookies()`), same approach the integration suite uses, rather than skipping admin-dashboard coverage entirely.

**Fixture creation runs via subprocess, not direct import:** `tests/e2e/*.spec.ts` files are transpiled by Playwright to CommonJS, which can't load `src/generated/prisma/client.ts` (it uses `import.meta`, which has no CommonJS equivalent — confirmed by the exact `SyntaxError: Cannot use 'import.meta' outside a module` this throws when tried directly). `tests/e2e/fixtures-cli.ts` runs the same `tests/fixtures.ts` helpers the integration suite uses, but via `npx tsx` (a genuine ESM runner, same tool this repo's own `scripts/*.ts` already use) as a subprocess; `tests/e2e/fixture-client.ts` is the thin, Prisma-free wrapper the spec files actually import, which shells out and JSON-decodes the result (base64-encoded across the process boundary — a raw JSON string gets its quotes stripped by `cmd.exe` on Windows before reaching the subprocess).

## Deliberate deviations from `Docs/PHASE_1_AND_2.md`

- **No hard coverage threshold enforced in `vitest.config.mts`.** The doc's example sets `lines: 70, functions: 70, ...` as a failing threshold. Given the real number is ~4%, shipping that config would make every CI run red immediately — the opposite of its intent. Thresholds should be turned on once there's a real plan to hit them, not before.
- **Playwright configured for chromium only**, not chromium+firefox, to keep install size and CI runtime down for a first pass.
