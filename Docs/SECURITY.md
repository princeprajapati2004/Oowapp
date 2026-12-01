# Security

**Implements:** `Docs/PHASE_1_AND_2.md` §2.1
**Last Updated:** 2026-12-01

This describes what's actually implemented in this codebase today, verified by reading the real auth routes, `next.config.ts`, and `src/proxy.ts` — not a generic template. Where something isn't implemented, it's marked as a gap rather than checked off.

---

## Authentication & Authorization

### Current Implementation

Four separate session types, each its own JWT secret and cookie, each signed with `jose` (HS256) via `src/lib/middleware/auth.ts` / `customer-auth.ts` / `staff-auth.ts`:

| Role | Credential | Cookie | Duration | Secret env var |
|---|---|---|---|---|
| Business Admin | Email + one-time code (no password) | `session` | 30 days | `JWT_SECRET` |
| Super Admin | Email + password (bcrypt) | `sa_session` | 30 days | `SA_JWT_SECRET` |
| Staff | Shop slug + email + password (bcrypt) | `staff_session` | 7 days | `STAFF_JWT_SECRET` |
| Customer | Shop slug + phone + password (bcrypt) | `customer_session` | — | `CUSTOMER_JWT_SECRET` |

All four cookies are set `httpOnly: true`, `sameSite: "lax"`, `secure` in production. **`lax`, not `strict`, is deliberate**: customers arrive via externally-shared links (WhatsApp order links, QR codes) that are top-level GET navigations — `strict` would drop the session on exactly that path. `lax` still blocks the cross-site POST/state-changing CSRF pattern it exists to stop.

Passwords (Super Admin, Staff, Customer) are hashed with `bcryptjs` (cost factor 10). Business Admin has no password field in active use — `Admin.passwordHash` is a legacy nullable column nothing reads anymore (see its schema comment).

### Route Protection

- **Pages**: `src/proxy.ts` (this Next.js version's `middleware.ts` equivalent) redirects unauthenticated visits to `/admin/*` → `/login` and `/super-admin/*` → `/super-admin/login`, checked against the matcher `["/admin/:path*", "/super-admin/:path*", "/order/:path*"]`.
- **API routes**: each route independently calls `requireAdminSession()` / `requireShopActor()` / `requireSuperAdminSession()` / `requireStaffSession()` — there is no blanket API gate in `proxy.ts`, by design (per `session.ts`'s own comment: reads must never require an active subscription by default, only writes that represent new paid activity opt in via `requireActiveSubscription: true`).
- **Cross-tenant isolation**: every shop-scoped query filters by `shopId` from the verified session, never a client-supplied value — verified directly by `tests/integration/admin-orders.test.ts`'s cross-tenant test (shop A's session gets a 404, not the data, when it tries to touch shop B's order).
- **RBAC**: staff actions are gated per-role via `assertStaffActionAllowed()` (`src/lib/middleware/staff-permissions.ts`) against a `Record<StaffRole, Set<Action>>` table — an owner's own admin session always passes regardless of role.

### Rate Limiting

`src/lib/middleware/rate-limit.ts` — in-memory sliding window, applied per-route with route-specific limits (e.g. 10 req/min per IP on every login endpoint, plus a *second*, phone-scoped limit on customer login specifically, so an IP-rotating botnet can't credential-stuff one account). Used on 21 route files today, all of them: every auth endpoint, every public-write endpoint (coupon/cashback validation, orders, agent registration), and the display/table-session polling endpoints.

**Known limitation, stated plainly in the source**: the store is `Map`-backed and per-process. On a single-instance deployment (this app's actual production setup) that's a real, enforced limit. If this ever runs as multiple instances/serverless functions behind a load balancer, each instance gets its own independent window — the *effective* limit becomes (configured limit) × (instance count). Fix, if that happens: move the store to Redis/Upstash.

### Recommended Improvements (not yet done)

- [ ] Two-Factor Authentication for Super Admin (the one role with the most platform-wide power and a password that could be phished/reused).
- [ ] IP allowlisting for Super Admin.
- [ ] A distributed rate-limit store, if/when this moves off a single instance.

---

## API Security

### CORS

**No CORS headers are configured anywhere** — not in `next.config.ts`, not per-route. This is the Next.js default: no `Access-Control-Allow-Origin` header means a browser blocks a cross-origin page from reading the response. This is already the secure default for an app with no legitimate third-party-origin API consumers (the print-agent and bridge processes talk to specific endpoints over direct HTTP, not browser `fetch`, so they aren't subject to CORS at all). No action needed unless a genuine cross-origin integration shows up.

### Security Headers (`next.config.ts`, verified present)

```
X-Content-Type-Options: nosniff
X-Frame-Options: SAMEORIGIN
Referrer-Policy: strict-origin-when-cross-origin
Strict-Transport-Security: max-age=63072000; includeSubDomains
```

**Gap:** no `Content-Security-Policy`. Not added here — a real CSP needs to be built against this specific app's actual script/style/image sources (Cloudinary images, the PWA service worker, any inline scripts Next itself injects) or it just breaks the app; that's a dedicated piece of work, not a one-line copy-paste.

### Webhook Security

`POST /api/webhooks/razorpay` verifies `x-razorpay-signature` against the **raw request body bytes** (not the parsed/re-serialized JSON — re-serializing can change byte-for-byte formatting and silently break signature verification, so the route explicitly reads the body as text first). Missing signature → `400` before any processing. Processing is idempotent (safe to replay) — see the route's own comment: always return `200` once the signature is valid, since Razorpay retries on any non-2xx.

### Cron Security

`GET /api/cron/subscription-reminders` requires `Authorization: Bearer $CRON_SECRET`, constant-time compared (resists timing attacks), and throws if `CRON_SECRET` isn't configured at all rather than silently allowing unauthenticated access.

### OWASP Top 10 — actual status in this codebase

| Risk | Status |
|---|---|
| Broken Access Control | Per-route session checks + shopId-scoped queries (see Authentication section). Verified by an automated cross-tenant test. |
| Injection | Prisma ORM parameterizes everything; no raw SQL string interpolation found in the codebase. |
| Cryptographic Failures | Passwords bcrypt-hashed; sessions are signed (not encrypted) JWTs — they carry no secret data, only ids, so that's fine. HTTPS enforced via HSTS header, not application-level. |
| Insecure Design | N/A at this granularity — see the architecture docs (`Docs/INFRASTRUCTURE.md`, `Docs/SUBSCRIPTION_POS_ARCHITECTURE.md`). |
| Security Misconfiguration | No CSP (see above). Otherwise headers set, cookies scoped correctly. |
| Vulnerable Components | **40 known vulnerabilities in dependencies today** (1 low / 16 moderate / 20 high / 3 critical, `npm audit`, as of 2026-12-01) — see Dependency Management below. This is the single biggest real gap in this list. |
| Authentication Failures | Rate-limited, bcrypt-hashed, session-based. No 2FA anywhere. |
| Data Integrity Failures | Webhook signature verification (above); no SRI on any CDN script because none is loaded from a CDN. |
| Logging & Monitoring Failures | `AuditLog` model records actions server-side. No external error/monitoring aggregation — see "Structured Logging" work in this same Phase 2 pass (Sentry scaffolded, inert until a real DSN is configured). |
| Server-Side Request Forgery | No user-supplied URL is ever fetched server-side that I found — Cloudinary/Razorpay URLs are all config-driven, not user input. |

---

## Data Protection

### PII actually stored

`Customer`: name, phone, bcrypt password hash, wallet balance. `Order`: customer name/phone, delivery address (all optional — guest checkout doesn't require them). `StaffMember`/`Admin`/`SuperAdmin`: email, bcrypt password hash (Staff/SuperAdmin) or none (Admin, OTP-only).

### Storage

- **In transit**: HTTPS enforced via HSTS; no application code trusts `http://`.
- **At rest**: whatever the hosting Postgres instance's own disk encryption provides — **not verified by this document**, because it depends on infrastructure this repo doesn't control or describe. Don't cite this doc as proof of at-rest encryption without checking the actual hosting provider's configuration.
- **Passwords**: bcrypt, never plaintext, never logged (no `console.log` of a password/OTP found in the auth routes).

### Access Control

Every shop-scoped read/write is scoped by the authenticated session's `shopId` — see "Cross-tenant isolation" above. `AuditLog` records `actorType`/`actorId`/`action`/`metadata` for state-changing operations (order creation, payment, cancellation, etc. — see `writeAuditLog()` call sites across `src/app/api/`).

### GDPR / data-subject rights — **gap, not implemented**

No self-service data export endpoint, no account-deletion endpoint, no documented data-retention/auto-deletion policy, no explicit consent-capture field on `Customer`, no privacy-policy or terms-of-service page anywhere in `src/app/`. See `Docs/COMPLIANCE.md` for the full, honest breakdown of what GDPR/DPDP/PCI-DSS would actually require versus what exists today — don't take this section's framing as "mostly done," because it isn't.

---

## Dependency Management

```
npm audit            → 40 vulnerabilities (1 low, 16 moderate, 20 high, 3 critical) — all deps
npm audit --omit=dev → 34 vulnerabilities (1 low, 10 moderate, 20 high, 3 critical) — production deps only
```

Two concrete, named issues found while writing this doc (not exhaustive — `npm audit` has the full list):
- **`zod` < 4.6.6** — high severity (memory exhaustion validating oversized constrained collections). Fix available via `npm audit fix`, **not applied by this pass** — this app's entire validation layer runs through zod; a version bump deserves its own test run, not a drive-by fix buried in a docs pass.
- **`xlsx`** — high severity (prototype pollution + ReDoS), **no fix available** from the maintainer on npm. Used for report export (`src/lib/utils/report-export.ts`). Longer-term fix is migrating to the SheetJS CDN-distributed build or an alternative library — out of scope here.

### Policy going forward

Dependabot is configured (`.github/dependabot.yml`, this same pass) to open a PR for every outdated direct dependency daily. See that file and `.github/workflows/dependabot-auto-merge.yml` for exactly what is and isn't auto-merged — deliberately conservative (patch-level dev-dependency bumps only) given this is a live payment-processing app.

**No `renovate.json` exists, deliberately** — `Docs/PHASE_3.md` separately asks for Renovate, but Renovate and Dependabot do the identical job (automated dependency-update PRs). Running both would mean two separate systems filing competing PRs for the same version bump, with no clear owner of which one actually merges. Dependabot was set up first and already works (verified) — adding Renovate on top wouldn't add capability, only confusion about which bot's PR is the real one.

---

## Structured Logging

`src/instrumentation.ts` already had a `console.error("[server-error]", {...})` hook on every uncaught Server Component/Route Handler/Server Action error (digest, message, stack, path, route). This pass added Sentry (`@sentry/nextjs`) alongside it, not instead of it:

- `register()` calls `Sentry.init()` **only if `SENTRY_DSN` is set**. Unset (true today — no Sentry project exists yet), `Sentry.init` is never called and every `Sentry.captureException`/`captureMessage` call elsewhere is a documented no-op. Verified: `tsc --noEmit`, `next build --webpack`, and the full unit suite all still pass with Sentry installed and wired, DSN unset.
- `onRequestError` additionally calls `Sentry.captureException` when configured.
- `src/lib/services/monitoring.ts` — `logBusinessEvent()` / `setMonitoringUserContext()`, both no-ops without a DSN, both wrapped so a logging call itself can never throw and break the request it's observing. Wired into two representative call sites: `POST /api/admin/orders` (order created + admin user context) and `POST /api/webhooks/razorpay` (payment succeeded/failed). Not wired into every route — that's a mechanical follow-up once there's a real Sentry project to actually look at the output of, not something to do blindly across ~160 routes in the same pass that introduced the pattern.

**To activate:** create a Sentry project, set `SENTRY_DSN` (and `NEXT_PUBLIC_SENTRY_DSN` if client-side error tracking is wanted later — not set up in this pass, server-side only, since that's what §2.3's actual examples are about: order/payment events, not browser errors).

## Vulnerability Disclosure Policy

No `security@` inbox or disclosure process exists yet for this project. Until one does, report a suspected vulnerability directly to the repository owner rather than filing a public GitHub issue. Once a disclosure channel is actually set up (a real monitored inbox, not a placeholder address copied from a template), this section should be replaced with the real reporting address and response-time commitment — not before, since a monitored-but-unmonitored inbox is worse than clearly stating there isn't one yet.
