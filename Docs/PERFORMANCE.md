# Performance Guide

**Implements:** `Docs/PHASE_3.md` §3.2
**Last Updated:** 2026-12-01

Written against what this app actually does — `Docs/PHASE_3.md`'s own example references Redis, DataDog, GA4, and `@mui/material`, none of which exist in this codebase. This version is grounded in the real Prisma schema, the real service layer, and real `next.config.ts`.

---

## Database Query Optimization

### Already done — don't rediscover this as a "finding"

- **Indexes**: `prisma/schema.prisma` already has 95 `@index`/`@@index` declarations across its models — this isn't a greenfield gap. If you add a new frequently-filtered column, add an index for it in the same migration, matching the existing pattern; don't treat "add indexes" as a backlog item, it's an ongoing habit already in place.
- **Keyset (cursor) pagination, not offset**: `src/lib/services/orders/order-search.ts` deliberately uses cursor pagination on `(createdAt, id)` rather than `take`/`skip` — its own doc comment explains why (stays fast over years of order history, where offset pagination degrades). This is the pattern to follow for any new paginated list, not `take`/`skip`.
- **`include`, not N+1 loops**: service functions consistently fetch relations via Prisma's `include`/`select` rather than looping and re-querying — e.g. `order-search.ts`'s shared `ORDER_INCLUDE` object, reused by both the admin orders page's initial server-render and the `GET /api/admin/orders` route, so the two can't drift into different query shapes.

### Where to actually look for a real N+1 or over-fetch

If you're chasing a slow endpoint, the real tool is `npx prisma studio` + checking the actual generated SQL (`DATABASE_URL` query logging, see below) — not guessing from a generic checklist. A few concrete habits worth keeping when you touch a query:

- [ ] `select` only the fields a response actually serializes (several services already narrow with `select: { id: true, name: true, ... }` rather than fetching every column — follow that example rather than `findMany()` with no shape).
- [ ] Any new list endpoint that could grow past a few hundred rows per shop over time → cursor pagination like `order-search.ts`, not `take`/`skip`.
- [ ] A relation fetched inside a loop is the N+1 smell — restructure to `include`/`select` + a `Map` lookup (see `order-search.ts`'s pattern for an example already in this codebase).

### Query Monitoring (not currently enabled — here's how to turn it on)

`src/lib/database/db.ts` doesn't currently emit Prisma query-level logging. To add slow-query visibility without changing the connection-retry logic already there:

```typescript
// src/lib/database/db.ts — inside createPrismaClient(), illustrative; the
// actual file already wraps the client in $extends for retry logic, so
// this would need to compose with that, not replace it.
const client = new PrismaClient({
  adapter: createAdapter(url),
  log: [{ level: "warn", emit: "event" }],
});

client.$on("warn", (e) => {
  console.warn("[prisma]", e.message);
});
```

For per-query duration (not just warnings), Prisma's `query` event with `emit: "event"` gives a `duration` in ms per call — pipe anything over, say, 1000ms into `logBusinessEvent()` (`src/lib/services/monitoring.ts`, added in Phase 2) the same way the order-creation and payment-webhook routes already report business events to Sentry. **Not added in this pass** — it's a real, scoped piece of work (verifying it doesn't spam logs on every request) rather than a one-line copy-paste, and this app has no evidence of a current slow-query problem to chase.

## Caching

**No cache layer exists today** — no Redis, no Upstash, nothing beyond whatever Next.js's own request-level dedup does automatically for a single render. `src/lib/middleware/rate-limit.ts`'s own comment already flags the related point: this app runs as a single PM2 instance (`ecosystem.config.cjs`, `instances: 1`), so there's no multi-instance cache-consistency problem to design around *yet* — if that changes, both the rate limiter and any cache layer need to move to something shared (Redis/Upstash), not in-process memory.

If/when a cache layer is actually justified by a real measured slow query (not a guess), the candidates most worth caching based on what's in this schema: `Plan`/`Feature`/`PlanFeature` (the public pricing-page catalog — changes only when a Super Admin edits it), and a shop's `Category`/`Product` list for the public customer menu (`/order/[slug]`, the highest-traffic read path in the app, re-fetched on every menu page load today).

## Frontend

### Images — mostly already following the right pattern

`next.config.ts` already allowlists `res.cloudinary.com` for `next/image`'s remote-image optimization, and 32 component files already use `next/image`. **8 files still use a plain `<img>` tag** (`grep -rl "<img " src/components src/app` to find them as of this writing) — worth converting opportunistically when you're already touching one of those files, not as a dedicated sweep.

### Code splitting

Next.js's App Router already code-splits by route automatically — no action needed there. For a genuinely heavy, rarely-used component (a large chart library, a PDF-generation path), `next/dynamic` is the right tool:
```typescript
const HeavyReportChart = dynamic(() => import("@/components/admin/reports/some-heavy-chart"));
```
Not applied speculatively anywhere in this pass — there's no profiling data in this repo identifying a specific component that's actually too heavy today.

### Bundle size

No bundle analysis has been run as part of this pass (no baseline number to compare against, so no target is asserted here that isn't backed by a real measurement). To check it yourself:
```bash
npm run build
# Build output already prints a per-route First Load JS size — read that
# directly rather than reaching for a separate analyzer plugin first.
```

### Unused dependencies

```bash
npm audit         # vulnerabilities — see Docs/SECURITY.md for the current real count
npm outdated      # version drift — Dependabot (Docs/SECURITY.md) already files PRs for this
npx depcheck      # unused packages — not run as part of this pass; run it yourself before trusting its output, it has known false positives for anything used only via a build-tool config file
```

## Performance Monitoring

### What's real today

- `src/instrumentation.ts`'s `onRequestError` hook logs every uncaught server error with a path/route/duration-relevant digest to the hosting platform's logs, and additionally to Sentry once `SENTRY_DSN` is configured (Phase 2work, `Docs/SECURITY.md`'s Structured Logging section).
- Nothing tracks Core Web Vitals (CLS/LCP/FID/TTFB) today — no `web-vitals` package is installed, no `reportWebVitals` hook exists.

### If Core Web Vitals tracking is wanted later

```typescript
// Would need: npm install web-vitals
// src/app/layout.tsx or a dedicated client component
import { onCLS, onLCP, onTTFB } from "web-vitals";
import { logBusinessEvent } from "@/lib/services/monitoring"; // Phase 2's Sentry wrapper

function reportVital(metric: { name: string; value: number }) {
  logBusinessEvent(`Web Vital: ${metric.name}`, "info", { value: metric.value });
}
```
Not installed in this pass — `logBusinessEvent` is server-side only today (it's a plain function, not marked for client use), so wiring this up for real would need either a client-safe variant or a small API route to forward the metric — a scoped follow-up, not a one-line addition.

### Database connection pooling

Already configured, not something to add — `src/lib/database/db.ts`'s Postgres adapter sets `max: 10`, a 20s idle timeout, and a 30s connection timeout, with reasoning in its own comments. Don't add a `connection_limit` query param to `DATABASE_URL` on top of this — the adapter-level `max` already governs pool size; stacking both just makes the effective limit ambiguous.

## No asserted Performance SLA numbers

`Docs/PHASE_3.md`'s example table asserts specific numbers ("Homepage load <3s", "Checkout <2s", tracked via "Sentry RUM, GA4, DataDog APM"). None of those three tools' RUM/analytics features are wired up in this app (Sentry's error SDK is installed per Phase 2, but not its performance/RUM product; GA4 and DataDog aren't integrated at all) — so there's no real measurement behind any SLA number this doc could assert today. Once Core Web Vitals tracking above is actually wired up and has collected real traffic data, replace this section with real measured baselines, not aspirational targets.
