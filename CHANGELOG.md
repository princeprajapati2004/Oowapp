# Changelog

All notable changes to Oowapp are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com) and this project intends to adhere to [Semantic Versioning](https://semver.org) going forward.

**A note on history before this file existed:** this repository has 250+ commits before the entry below, and no git tags — there was no changelog being kept as development happened. Reconstructing an accurate, honest feature-by-feature history for all of that after the fact would mean guessing at user-facing impact from commit messages alone, which isn't reliable enough to put in a document whose whole point is to be trusted. This file starts tracking for real from the entry below; `git log` remains the authoritative record for everything before it.

## [Unreleased]

### Added
-

### Changed
-

### Fixed
-

### Deprecated
-

---

## [0.1.0] - 2026-12-01

`package.json` has carried version `0.1.0` since before this file existed — this entry doesn't mark a new release, it's the point this project started keeping one. Covers the documentation/infrastructure pass completed on this date (Docs/Prompt_1.md, Docs/PHASE_1_AND_2.md, Docs/PHASE_3.md).

### Added
- `src/lib/services/orders/`, `.../subscription/`, `.../print/`, `.../returns/`, and 10 other domain subfolders under `src/lib/services/` — business logic grouped by domain instead of ~70 flat files (see `Docs/FILE_STRUCTURE.md`).
- `src/lib/database/`, `src/lib/middleware/`, `src/lib/config/`, `src/lib/status/` — database connection, auth/session/rate-limiting, static catalogs, and status enums, consolidated out of 29 previously-loose files at `src/lib/` root.
- `/api/v1/*` — every existing API endpoint (161 of them) now has a versioned mirror, additive only (old paths unchanged) — see `Docs/API_VERSIONING.md`.
- Test suite: 141 unit tests, 12 integration tests (real Postgres + a real production-built server), 8 Playwright E2E tests — see `Docs/TESTING.md`.
- CI: `.github/workflows/{test,lint,build}.yml` (run on every PR/push), `deploy.yml` (manual-dispatch only — see that file's own header for why), `.github/CODEOWNERS`.
- Git hooks (`.husky/`): pre-commit runs `lint-staged` on staged files; pre-push runs typecheck + unit tests.
- Sentry (`@sentry/nextjs`) wired into the existing `src/instrumentation.ts` error hook — inert until `SENTRY_DSN` is configured.
- `.github/dependabot.yml` + a conservative auto-merge workflow (patch-level dev-dependencies only).
- `Docs/SECURITY.md`, `Docs/COMPLIANCE.md`, `Docs/PERFORMANCE.md`, `Docs/DISASTER_RECOVERY.md`, `Docs/MONITORING_ALERTS.md`, `CONTRIBUTING.md`, this file, `.github/PULL_REQUEST_TEMPLATE.md`.
- `.npmrc`, `.nvmrc` (pinned to `26.5.0`, matching `ecosystem.config.cjs`'s production Node version), `engines` field in `package.json`.

### Changed
- Root-level docs (`DEPLOYMENT.md`, `SAAS_ARCHITECTURE.md`, `SUBSCRIPTION_POS_ARCHITECTURE.md`) moved into `Docs/`.
- `Docs/INFRASTRUCTURE.md` updated to reflect the restructured `src/lib` layout.

### Fixed
- A factual error in this same pass's own first draft of `Docs/TESTING.md`, which incorrectly claimed Staff and Customer logins are OTP-only — they're actually password-based; only Business Admin is OTP-only. Corrected after writing `Docs/SECURITY.md`'s real auth table.

### Security
- `npm audit` run and the real current vulnerability count documented in `Docs/SECURITY.md` (40 total, 34 in production dependencies) rather than asserted as zero.

---

**How to update this file:**

After a PR that changes user-facing behavior, add a line under `[Unreleased]`'s matching category (`Added`/`Changed`/`Fixed`/`Deprecated`/`Removed`/`Security`). When actually cutting a release:
1. Rename `[Unreleased]` to `[X.Y.Z] - YYYY-MM-DD` and bump `package.json`'s `version` to match.
2. Add a fresh empty `[Unreleased]` section above it.
3. Tag it: `git tag vX.Y.Z && git push origin vX.Y.Z` (this repo has no tags yet — the first one you create will be the first).
