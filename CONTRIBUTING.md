# Contributing to Oowapp

This describes how this repository actually works today, plus the conventions to follow going forward — not an idealized process this project hasn't adopted yet. Where something below is aspirational rather than already true, it says so.

## Table of Contents
1. [Prerequisites](#prerequisites)
2. [Local Setup](#local-setup)
3. [Code Style](#code-style)
4. [Commit Messages](#commit-messages)
5. [Branching & Pull Requests](#branching--pull-requests)
6. [Testing](#testing)
7. [Documentation](#documentation)

## Prerequisites

- **Node.js** — see `.nvmrc`. Pinned to match production's actual pinned version (`ecosystem.config.cjs`'s `NVM_NODE_VERSION`), not an arbitrary LTS pick — this app has been verified working on Node 22 (CI), 24 (local dev), and 26 (production), so it isn't narrowly version-sensitive, but `.nvmrc` exists so `nvm use` gives you the same version production runs.
- **PostgreSQL** — the only provider this app's production deployment actually uses. `src/lib/database/db-provider.ts` also supports MariaDB (detected from `DATABASE_URL`'s scheme), but that path is far less exercised — if you hit something MariaDB-specific, say so in your PR rather than assuming it's as tested as Postgres.
- **Git**
- **npm** — whatever ships with your pinned Node version. This repo does not use yarn or pnpm.
- **Docker** (optional, only if you want a local Postgres instead of a remote one) — not provided by this repo; bring your own container or managed instance.

## Local Setup

### 1. Clone the repository
```bash
git clone <this repo's URL>
cd Oowapp
```

### 2. Install dependencies
```bash
npm install
```
If this fails with `ERESOLVE` peer-dependency errors: it shouldn't — `.npmrc` sets `legacy-peer-deps=true` for exactly this reason (there's a real, verified conflict between `vitest`'s peer range and a transitive `@types/node` copy pulled in by the `mariadb` driver; harmless, but a plain `npm install` fails on it without that setting). If you still see it, your npm version may be ignoring `.npmrc` — add `--legacy-peer-deps` to the command manually.

### 3. Set up environment variables
```bash
cp .env.example .env
# Fill in DATABASE_URL and the other values .env.example documents.
```
**Do not copy real production secrets into your local `.env`** unless you specifically mean to point your local app at production (you almost never want this) — see `Docs/SECURITY.md` for what each secret is for.

### 4. Set up the database

This project uses **tracked Prisma migrations** (`prisma/migrations/`), not `prisma db push` — `db push` doesn't create a migration file, so schema changes made that way are invisible to everyone else and to `migrate deploy` in CI/production. For a **fresh** database:
```bash
npx prisma migrate deploy   # applies every existing migration, creates none
npm run db:seed             # seeds a Super Admin from SUPER_ADMIN_SEED_EMAIL/PASSWORD in .env
npm run db:seed:plans       # seeds the subscription Plan/Feature catalog
```
If you're changing `prisma/schema.prisma` yourself, use `npm run db:migrate` instead (`prisma migrate dev`) — that's the one that generates a new migration file from your schema edit. Don't hand-edit a migration file that's already been applied anywhere else; add a new one.

### 5. Start the development server
```bash
npm run dev
```
Navigate to http://localhost:3000.

## Code Style

### TypeScript
- Strict mode is already on (`tsconfig.json`).
- `@typescript-eslint/no-explicit-any` is an enforced **error** — there are exactly 4 pre-existing exceptions in `src/types/next-route-stubs.d.ts` (a framework-typing workaround, not a style lapse); don't add more without a similarly load-bearing reason, and don't "fix" those 4 as a drive-by in an unrelated PR.

### ESLint — real status, run it before you push
```bash
npm run lint       # eslint, no args — same as .github/workflows/lint.yml runs in CI
```
**There is no Prettier in this project** — no config file, not a dependency. Don't run `npx prettier --write` on files here; it has no agreed-upon config, and running it would reformat code against rules nobody signed off on. If you want to propose adding Prettier, do that as its own PR with its own config, not folded into an unrelated change.

### Pre-commit / pre-push hooks (real, already active — `.husky/`)
- **pre-commit** runs `lint-staged`, which runs `eslint --fix` on whatever `.ts`/`.tsx` files you staged — not the whole repo. (The whole repo currently has pre-existing lint errors unrelated to most changes — `Docs/SECURITY.md` has the count — so a repo-wide gate would block unrelated commits; the staged-files-only scope is deliberate.)
- **pre-push** runs `npx tsc --noEmit` and `npm run test` (unit tests only — fast). It deliberately does **not** run `npm run test:all` or `npm run build`: `tests/integration` and `tests/e2e` each spawn a full production build (`Docs/TESTING.md`), so that's 5-10+ minutes on every push for checks `.github/workflows/test.yml`/`build.yml` already run server-side on every push anyway.

### File Naming Conventions — the actual convention in this codebase

**kebab-case, everywhere, no exceptions** — including React components. This isn't a new rule; it's what every existing file already does.

| Type | Example (real files in this repo) |
|------|-----------|
| React component | `order-card.tsx`, `product-form-page.tsx` |
| Service | `order-items.ts`, `subscription-billing.ts` |
| API route | `route.ts` (framework-mandated name; the *folder* path is kebab-case, e.g. `src/app/api/admin/orders/[id]/route.ts`) |
| Validation schema | `product.ts`, `subscription-checkout.ts` |
| Test file | `*.test.ts` (unit/integration, vitest) or `*.spec.ts` (E2E, Playwright) |

Do **not** introduce `PascalCase.tsx` component files or `camelCase.ts` service files — that would make the new file the inconsistent one, not the existing 750+.

### Folder Structure

See `Docs/FILE_STRUCTURE.md` for the actual, current layout and where new files of each kind belong (`src/lib/services/<domain>/`, `src/lib/middleware/`, etc.) — written for exactly this purpose after the restructuring that produced it.

### Variable Naming

```typescript
// ✅ Good — matches the style already used throughout this codebase
const customerOrder = ...
const isOrderConfirmed = ...
function calculateTotalPrice() { }

// ❌ Avoid
const o = ...              // single letter
const temp = ...           // vague
const data = ...           // too generic to search for later
```

### Comments

This codebase's existing comments consistently explain **why**, especially non-obvious constraints, past incidents, or decisions that would otherwise look arbitrary — see almost any file under `src/lib/services/` for the house style. Match it:

```typescript
// ✅ Good — explains a non-obvious constraint
// Prorates both tax and discount across the returned line by its share of
// the subtotal, so a returned item refunds at what was actually paid for
// it, not its full listed price.
export function calculateItemRefund(...) { ... }

// ❌ Avoid — restates what the code already says
const name = "John"; // set name to John
```

Formal JSDoc (`@param`/`@returns` blocks) is not the house style here — plain prose comments are. Don't introduce JSDoc blocks as a stylistic change to existing functions.

## Commit Messages

**This repo's actual history does not follow Conventional Commits** (`git log --oneline` shows plain descriptive messages like `Fix admin dashboard crashing to global-error when a session's shop lookup fails`, not `fix(dashboard): ...`). This section is a **recommendation going forward**, not a claim about existing history, and it's fine to keep writing plain, descriptive, present/imperative-tense messages that explain *why* — that's what's already here and it reads well in `git log`. If you do want to adopt a `type(scope): subject` prefix for your own commits, that's welcome too; just don't rewrite other people's past commits to match.

Whichever style, a good commit message explains why, not just what — compare the real commit `Stop the subscription-expired payment dialog from resetting mid-checkout` (tells you the bug and the user impact) against a generic `Fixed stuff` (tells you nothing).

## Branching & Pull Requests

**Real, current state:** this repository has one branch, `main`. There is no `develop` branch, no staging environment, and no automatic deploy on push — `.github/workflows/deploy.yml` is `workflow_dispatch` only (manual), and even that will fail today without a `DEPLOY_SSH_KEY` secret configured (see `Docs/API_VERSIONING.md`'s deploy note and `Docs/PHASE_1_AND_2.md`'s commit history for why). Multiple people have pushed directly to `main` historically.

**Recommended practice going forward**, especially once more than one or two people are actively committing:
1. Branch off `main`: `git checkout -b feature/short-description` or `fix/short-description`.
2. Open a PR into `main` rather than pushing directly, once there's someone else to review it.
3. Automated checks that already run on every PR: `.github/workflows/test.yml` (unit + integration + E2E), `lint.yml`, `build.yml`.
4. See `.github/CODEOWNERS` for who's listed against which paths.
5. Merge, then deploy is a **separate, manual** action (`workflow_dispatch` on `deploy.yml`, once its secret exists) — merging to `main` does not itself ship anything to `oowapp.in`.

There is no PR template enforcing a specific description format today beyond `.github/PULL_REQUEST_TEMPLATE.md` (added alongside this file) — use it as a checklist, not a rigid requirement.

## Testing

See `Docs/TESTING.md` for the full picture, including its honest coverage caveat (~4% of `src/lib` by statement count — most of what's covered is pure business logic, not every DB-touching service). In short:

```bash
npm run test              # unit tests (fast, seconds)
npm run test:coverage     # unit tests + coverage report
npm run test:integration  # spawns a real production build + Postgres (slow, ~1-2 min)
npm run test:e2e          # Playwright, same build-and-start approach (slow, ~1-2 min)
npm run test:all          # all three, in sequence
```

No enforced minimum coverage percentage exists in CI — see `Docs/TESTING.md` for why a hard threshold isn't configured yet (it would fail every run for files nobody's claimed to test).

### Manual Testing Checklist

Before merging a change that touches order/payment/subscription flows specifically (the highest-consequence code paths in this app):
- [ ] Feature works end-to-end locally against a real Postgres.
- [ ] Error paths return the status code and message you'd expect (not a generic 500).
- [ ] If it touches Razorpay: **do not use real production Razorpay keys for ad-hoc manual testing** — `.env`'s keys are live keys, not test-mode, per existing project convention. Prefer CASH-method flows for manual exploratory testing when payment isn't the thing being tested.

## Documentation

- Update `Docs/API_VERSIONING.md` if you add/change an API endpoint — remember to add the matching `src/app/api/v1/<path>/route.ts` re-export (one line, see that doc for the exact pattern).
- Update `Docs/FILE_STRUCTURE.md` if you introduce a new top-level organizational folder.
- Add an entry to `CHANGELOG.md`'s `[Unreleased]` section for anything user-visible — see that file's own instructions at the bottom.
- If you're changing something `Docs/SECURITY.md` or `Docs/COMPLIANCE.md` describes (auth, rate limits, PII handling), update the relevant doc in the same PR — those documents are only useful if they stay accurate.

---

**Questions:** open a GitHub Discussion or Issue.
**Security concerns:** see `Docs/SECURITY.md`'s Vulnerability Disclosure section — there is no monitored `security@` inbox yet, so report directly to the repository owner rather than a public issue.

**Last Updated:** 2026-12-01
