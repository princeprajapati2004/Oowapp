# Monitoring & Alerting — What's Real vs. What a Configured Setup Would Look Like

**Implements:** `Docs/PHASE_3.md` §3.4
**Last Updated:** 2026-12-01

Same honesty rule as `Docs/DISASTER_RECOVERY.md`: this app has no DataDog, no StatusPage.io, no Better Uptime, and no active Sentry *alert rules* (the Sentry SDK is installed and wired per Phase 2, but alert rules are configured in Sentry's own web dashboard against a real project — and no `SENTRY_DSN` is set yet, so no project exists to configure them in). Everything below is marked by what's actually true.

---

## What exists today

- **`src/instrumentation.ts`'s `onRequestError`** — logs every uncaught Server Component/Route Handler/Server Action error to the hosting platform's process logs (`pm2 logs oowapp`), always, regardless of Sentry. This is real, active, and has been since before this pass.
- **Sentry SDK (`@sentry/nextjs`)** — installed, wired into `onRequestError` and two representative business events (order created, payment success/failure via `src/lib/services/monitoring.ts`). **Inert** — `Sentry.init()` is never called — until `SENTRY_DSN` is set in the environment. See `Docs/SECURITY.md`'s Structured Logging section.
- **`AuditLog` model** — every state-changing action (`writeAuditLog()` call sites across `src/app/api/`) is recorded with actor/action/metadata. This is queryable today via Prisma/`psql` directly; there's no dashboard over it.
- **PM2's own process state** — `pm2 status`/`pm2 monit` on the server shows CPU/memory/restart-count for the running process, live, right now, with no setup needed — it's just not being *watched* by anything automated.

## What doesn't exist — and what you'd actually need to do to make each one real

### Error-rate alerting (not active)

**To activate:** create a Sentry project, set `SENTRY_DSN` in the server's environment, restart the app. Sentry will then actually receive the events `monitoring.ts` is already sending. *Then*, in Sentry's own dashboard (not this repo), configure an alert rule — Sentry's UI for "notify on error rate > X% over Y minutes" is where that actually lives; there's no config file in this repo that can declare it, because the alert rule is a property of the Sentry project, not of the code.

### Performance alerting (not active)

Same prerequisite (real `SENTRY_DSN`) plus enabling Sentry's performance/tracing product specifically — the `tracesSampleRate: 0.1` already set in `src/instrumentation.ts`'s `register()` is the one line that needs to exist for this; the dashboard-side alert rule is, again, configured in Sentry itself once there's a project to configure it in.

### Infrastructure alerting — CPU/memory/disk on the VPS (not active)

No agent (Datadog, New Relic, or even a simple cron+curl heartbeat) reports server-level metrics anywhere outside the server itself today. The lowest-effort real version of this that doesn't require a new paid vendor:
```bash
# A cron job on the VPS itself, e.g. every 5 minutes:
*/5 * * * * df -h / | awk 'NR==2 {print $5}' | tr -d '%' | \
  awk '{ if ($1 > 90) print "DISK CRITICAL: " $1 "%" }' \
  >> /var/log/disk-alert.log
```
This is a real, buildable first step — not what's running today.

### Database alerting — connections/CPU (not active)

No monitoring queries Postgres's own stats (`pg_stat_activity`, `pg_stat_database`) on a schedule. `src/lib/database/db.ts`'s connection pool caps at `max: 10` — if that's ever actually exhausted in production, the *symptom* (requests timing out / `ECONNRESET`-retried-once-then-failing, per that file's own retry logic) would show up in the error logs above, but nothing proactively alerts on approaching the limit before it's hit.

### Uptime monitoring (not active — the single biggest easy win)

No `/api/health` endpoint exists in this app at all, and no external monitor is pointed at anything. This is the cheapest real thing to add from this whole document:
```typescript
// src/app/api/health/route.ts — does not exist yet, shown as what it
// would look like, not what's there today
import { NextResponse } from "next/server";
import { db } from "@/lib/database/db";

export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
```
Once that exists, a free-tier uptime monitor (UptimeRobot, Better Uptime, Healthchecks.io) hitting it every 1-5 minutes gets you real "is the app actually up and able to reach its database" visibility for the first time — not currently true.

### Business-metric alerting — order/payment failure rate (not active)

`logBusinessEvent()` already fires on order creation and on both Razorpay success and failure (Phase 2) — the *data* exists (once `SENTRY_DSN` is real) to eventually compute a failure rate from. No dashboard or alert currently computes "X% of orders failed in the last hour" from it; that would mean either a Sentry dashboard query (once there's a real project) or a small scheduled job of this app's own querying `Order`/`AuditLog` directly. Not built in this pass — it needs real traffic data to even know what a sensible threshold is, and none exists to calibrate against yet.

## Suggested alert severity convention, for whenever the above gets built

| Level | Meaning | Where it should notify |
|---|---|---|
| 🔴 Critical | App unreachable, database unreachable, payment success rate collapses | Whatever channel the person operating this actually checks promptly — decide this when there's a real alerting channel to name, not a placeholder Slack workspace that doesn't exist |
| 🟡 Warning | Elevated error rate, approaching a resource limit, a new error type | A less urgent channel — email digest is enough until this app has more than one person to split "urgent" from "worth knowing" between |
| 🟢 Info | Routine business events (order created, payment succeeded) | Log only — this is what `logBusinessEvent()` already does; no action needed per-event |

This table is a convention to apply once real alert channels exist, not a claim that the escalation paths in it are wired up today.
