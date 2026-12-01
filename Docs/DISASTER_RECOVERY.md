# Disaster Recovery & Business Continuity — Honest Capability Assessment

**Implements:** `Docs/PHASE_3.md` §3.3
**Last Updated:** 2026-12-01

**This is what this app can actually recover from today, not an aspirational plan dressed up as one.** `Docs/PHASE_3.md`'s own example for this document asserts a 4-hour RTO / 1-hour RPO, named incident-commander contact info with a phone number, Cloudflare DDoS protection, StatusPage.io, and managed-provider automated backups (Neon/RDS/Railway). None of that exists in this codebase or its deploy scripts — verified by reading `deploy.sh`, `ecosystem.config.cjs`, and every file in `scripts/` before writing this, not assumed. No placeholder phone number or fabricated contact is written below; where the source doc had one, this version says what's actually missing instead.

---

## What's real today

| Component | Reality |
|---|---|
| **Hosting** | A single VPS at a specific IP (see `deploy.sh`), not a managed platform (not Vercel, not Railway, not AWS RDS) — confirmed by `deploy.sh`'s hardcoded `ssh`/`scp` target and `ecosystem.config.cjs`'s PM2 config, not a managed-platform deploy hook. |
| **Process management** | PM2, single instance, fork mode (`ecosystem.config.cjs`: `instances: 1`). `autorestart: true` and `max_memory_restart: '400M'` are real and active — a crashed or memory-bloated process does restart itself automatically. |
| **Deploy mechanism** | `deploy.sh`: local build → zip `.next` → scp to the server → unzip → `pm2 startOrReload`. Manual, run by a person, not triggered by a push (see `.github/workflows/deploy.yml`'s own header comment from Phase 1 — `workflow_dispatch` only, and missing its `DEPLOY_SSH_KEY` secret besides). |
| **Database backups** | **No automated backup exists.** No cron job, no managed-provider snapshot config, no `pg_dump` script anywhere in this repo. Verified by grepping `scripts/`, `deploy.sh`, and `.env.example` for any backup/S3/pg_dump reference — there is none. |
| **Migrations on deploy** | **Not automatic.** `scripts/db-deploy.mjs` exists and correctly runs `prisma migrate deploy` (or `db push` for MariaDB) — but it isn't called from `package.json`, `deploy.sh`, or any CI workflow. A schema change has to be applied to production as a separate manual step today. |
| **CDN / DDoS protection** | Not verified to exist. No Cloudflare (or equivalent) reference anywhere in this repo's config. If DNS is actually proxied through Cloudflare today, that's infrastructure outside this repo's visibility — this doc can't claim it's there without seeing that configuration. |
| **Uptime monitoring** | None configured in this repo (no StatusPage.io/Better Uptime integration, no health-check endpoint even exists — `src/app/api/` has no `/health` route). |
| **Error visibility** | `src/instrumentation.ts`'s `onRequestError` logs every uncaught server error to the hosting platform's own process logs (`pm2 logs oowapp` is how you'd actually read them). Sentry is installed (Phase 2) but inert without a configured `SENTRY_DSN` — see `Docs/SECURITY.md`. |
| **Multi-business blast radius** | One Postgres database serves every shop (multi-tenant, scoped by `shopId`) — a database-level incident affects every business on the platform simultaneously, not just one. |

## Recovery Time / Recovery Point — not asserted as numbers, because nothing backs them

No RTO/RPO commitment is stated here as a number, because doing so would be fiction: **with no automated backup, RPO is "however long it's been since someone last ran a manual backup" — today, that could be never.** The single most valuable thing on this entire document's list is fixing that one fact, not picking an RTO number to put in a table.

## What would actually make a real RTO/RPO commitment possible

In priority order — each is a real, scoped piece of infrastructure work, not already done:

1. **A scheduled automated database backup.** Simplest version: a cron job (on the same VPS, or via a separate scheduler) running `pg_dump` and uploading the result somewhere *other than that same VPS* (a second server, S3-compatible object storage, or switching the DB to a managed provider that includes this). "Somewhere other than that same VPS" matters — a backup stored on the machine that could itself fail protects against nothing.
2. **Wire `scripts/db-deploy.mjs` into the actual deploy flow** (or decide deliberately not to, and document that schema changes are always a manual pre-deploy step) — right now it's dead code that *looks* like it's the migration step, which is worse than not having the script at all.
3. **A health-check endpoint** (`GET /api/health` → `200` if the app can reach its database, `5xx` otherwise) — the one-line prerequisite for any uptime monitoring at all, and currently missing.
4. **Pick one uptime monitor** and point it at that health endpoint once it exists. Free tiers of Better Uptime / UptimeRobot / Healthchecks.io all work for a single-server app this size.
5. **A second PM2 instance or a second server**, if "the VPS itself is down" needs to be survivable — today it doesn't survive that, by design (single instance, single server).

## Failure Scenarios — handled honestly given the above

### Scenario 1: Application process crashes

**What actually happens today:** PM2's `autorestart: true` restarts it. This is real and needs no further setup.

**If it doesn't come back:**
```bash
ssh <server>
pm2 status
pm2 logs oowapp        # see what's actually failing
pm2 restart oowapp
# If that doesn't hold, redeploy from a known-good local build:
./deploy.sh
```

### Scenario 2: Database data loss or corruption

**What actually happens today: there is no recovery path.** Without a backup, a corrupted or dropped table/database is not recoverable — this is the gap item #1 above exists to close. Until it's closed, this scenario's honest recovery procedure is "there isn't one, which is exactly why backups are the top-priority item on this document."

### Scenario 3: Payment gateway (Razorpay) outage

**What actually happens today:** `POST /api/webhooks/razorpay` would simply stop receiving webhooks during a Razorpay-side outage; nothing in this app detects or alerts on that — it would only be noticed if someone happened to check and see no recent payment confirmations. No fallback payment path, no automatic retry-queue beyond what Razorpay's own webhook retry already does on their side.

**Realistic mitigation available today:** Cash payment (`paymentMethod: "CASH"`) already works independently of Razorpay for in-person/COD orders — not a gap to fix, already a working fallback for that specific case.

### Scenario 4: Disk full on the VPS

**What actually happens today:** Postgres/Next would start failing writes; nothing currently monitors disk usage. No log rotation is configured in this repo for PM2's own logs (PM2 has a `pm2-logrotate` module available but it isn't installed/configured here).
```bash
ssh <server>
df -h                           # confirm it
pm2 flush                       # clear PM2's own accumulated logs — cheapest first move
du -sh ~/Oowapp/* | sort -rh    # find what's actually large
```

### Scenario 5: Unauthorized access / suspected breach

Real tools that already exist to investigate with: the `AuditLog` model (every state-changing admin/staff/system action is recorded with `actorType`/`actorId`/`metadata` — see `Docs/SECURITY.md`), and `pm2 logs` / the hosting provider's own access logs for anything outside the app's own audit trail.

**Immediate actions that are actually possible right now** (not hypothetical tooling):
1. Rotate `JWT_SECRET`/`SA_JWT_SECRET`/`STAFF_JWT_SECRET`/`CUSTOMER_JWT_SECRET` in `.env` and restart — this immediately invalidates every existing session of that type.
2. Query `AuditLog` for the suspected time window to see what was actually touched.
3. Change the server's own SSH/access credentials if the breach looks infrastructure-level rather than application-level.

**Not yet possible** (would need the gaps above closed first): restoring to a known-clean point in time (no backups), or confirming absence of further unauthorized access via centralized log aggregation (none exists).

## What this document deliberately does not include

No incident severity table with named response-time SLAs, no named incident-commander contact with a phone number, no Slack-channel/war-room references, no customer-notification email template presented as something this process actually runs today. All of those are reasonable things to build *once there's a team structure and communication channel to attach them to* — writing them in now, for a project that (as of this document) is operated by whoever is reading it, would just be prose nobody follows, which is worse than not having the section.
