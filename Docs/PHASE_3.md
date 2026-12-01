# Phase 3: Documentation & Operations (Weeks 3-4)

**Timeline:** 1-2 weeks (can overlap with Phase 1 & 2)  
**Difficulty:** 🟡 **Medium** (documentation-heavy, some infrastructure)  
**Priority:** 🟡 **HIGH** (needed for production excellence)  
**Expected Outcome:** Transform from 90% → 95% enterprise-ready

---

## Overview

Phase 3 focuses on **operational excellence** and **institutional knowledge**. This phase ensures that:
- New team members can get started quickly
- Code reviews follow consistent standards
- Deployment procedures are well-documented
- System reliability is monitored and optimized
- Changes are tracked and communicated
- Infrastructure can recover from failures

**Current Score:** 90% (ready to sell)  
**After Phase 3:** 95% (production-grade ops)

---

## 3.1 Contributing Guidelines (CONTRIBUTING.md)

**Location:** Create `/home/prince/FCT/Oowapp/CONTRIBUTING.md`

### A. Project Setup Section

```markdown
# Contributing to Oowapp

Welcome! This guide will help you contribute to Oowapp effectively.

## Table of Contents
1. [Prerequisites](#prerequisites)
2. [Local Setup](#local-setup)
3. [Code Style](#code-style)
4. [Commit Messages](#commit-messages)
5. [Pull Requests](#pull-requests)
6. [Testing](#testing)
7. [Documentation](#documentation)

## Prerequisites

- Node.js 20.x LTS
- PostgreSQL 15 or MariaDB 10.5
- Git
- npm 10.x

## Local Setup

### 1. Clone the repository
\`\`\`bash
git clone https://github.com/yourusername/oowapp.git
cd oowapp
\`\`\`

### 2. Install dependencies
\`\`\`bash
npm install
\`\`\`

### 3. Set up environment variables
\`\`\`bash
cp .env.example .env
# Edit .env with your database credentials
\`\`\`

### 4. Set up database
\`\`\`bash
npm run db:push          # Push schema to database
npm run db:seed          # Seed super-admin + test data
\`\`\`

### 5. Start development server
\`\`\`bash
npm run dev
\`\`\`

Navigate to http://localhost:3000

## Code Style

### TypeScript Strictness
- All files must be `.ts` or `.tsx`
- No `any` type allowed (use `unknown` if needed)
- Enable strict mode in tsconfig.json

### ESLint + Prettier
- ESLint: Catch bugs and style issues
- Prettier: Automatic code formatting

#### Run locally
\`\`\`bash
npm run lint              # Check for linting errors
npm run lint:fix         # Auto-fix linting errors
npx prettier --write src/ # Auto-format code
\`\`\`

#### Pre-commit hook (automatic)
Every commit runs:
- ESLint (must pass, 0 warnings)
- Prettier (auto-fixes)
- TypeScript check (must pass)
- Quick unit tests

### File Naming Conventions

| Type | Convention | Example |
|------|-----------|---------|
| **React Component** | PascalCase | `ProductCard.tsx` |
| **Utility function** | camelCase | `calculateBillAmount.ts` |
| **Service** | camelCase | `orderService.ts` |
| **API Route** | route.ts | `src/app/api/v1/orders/route.ts` |
| **Type definition** | PascalCase | `Customer.ts` |
| **Zod schema** | camelCase | `productSchema.ts` |
| **Test file** | *.test.ts or *.spec.ts | `orderService.test.ts` |

### Folder Structure Rules

- Keep related code together (domain-driven)
- Max 20 files per folder (split if more)
- Use index.ts for exports
- No circular dependencies

### Variable Naming

```typescript
// ✅ Good
const customerOrder = ...
const isOrderConfirmed = ...
const calculateTotalPrice = () => { }
const API_BASE_URL = ...

// ❌ Avoid
const o = ...              // Single letter
const temp = ...           // Vague
const data = ...           // Too generic
const var1 = ...           // Meaningless
```

### Comments & JSDoc

```typescript
// ✅ Good - explain WHY, not WHAT
export function calculateBillAmount(
  items: OrderItem[],
  taxRate: number
): number {
  // We apply tax on each item first, then sum (required by GST rules)
  return items.reduce((total, item) => {
    return total + (item.price * item.quantity * (1 + taxRate))
  }, 0)
}

// ✅ Good - JSDoc for public functions
/**
 * Calculate the final bill amount including tax and discounts
 * @param items - Order items
 * @param taxRate - Tax rate (e.g., 0.18 for 18%)
 * @param discount - Discount amount in rupees
 * @returns Final bill amount in rupees
 */
export function calculateBillAmount(
  items: OrderItem[],
  taxRate: number,
  discount: number = 0
): number {
  // ...
}

// ❌ Avoid - stating the obvious
const name = "John" // Set name to John
let count = 0       // Initialize count to zero
```

## Commit Messages

Use **Conventional Commits** format:

```
<type>(<scope>): <subject>

<body>

<footer>
```

### Types
```
feat:     A new feature (e.g., feat(orders): add order tracking)
fix:      A bug fix (e.g., fix(payment): handle webhook retry)
docs:     Documentation only (e.g., docs: update API docs)
style:    Code style changes (prettier, semicolons) - no logic change
refactor: Code refactoring without feature/fix (e.g., refactor(services): extract bill calculation)
perf:     Performance improvements (e.g., perf(db): add index on shopId)
test:     Adding or updating tests (e.g., test(orders): add payment webhook tests)
chore:    Build, dependencies, tools (e.g., chore(deps): update prisma)
ci:       CI/CD changes (e.g., ci: add e2e tests to workflow)
```

### Examples

✅ **Good**
```
feat(orders): add order status webhooks for real-time updates

- Add OrderEvent model for tracking status changes
- Implement Server-Sent Events (SSE) endpoint
- Add customer notification on order confirmation

Fixes #123
```

✅ **Good**
```
fix(payment): handle Razorpay webhook retries idempotently

Use idempotency key (payment_id) to prevent duplicate charges
when Razorpay retries webhook delivery.

Fixes #456
```

✅ **Good**
```
docs: update API versioning strategy

Clarify breaking change policy and version lifecycle.
```

❌ **Avoid**
```
Fixed stuff
Updated code
Random changes
```

## Pull Requests

### Before Opening a PR

- [ ] Pulled latest from `develop`
- [ ] Ran `npm run test:all` (all tests pass)
- [ ] Ran `npm run lint` (no errors/warnings)
- [ ] Added tests for new features
- [ ] Updated `CHANGELOG.md`
- [ ] Updated relevant docs

### PR Title Format

Same as commit message:
```
feat(orders): add order status webhooks
fix(payment): handle webhook retries
docs: update API guide
```

### PR Description Template

```markdown
## Description
Brief explanation of what this PR does.

## Changes
- Change 1
- Change 2
- Change 3

## Testing
- [ ] Unit tests added
- [ ] Integration tests added
- [ ] Manual testing completed

## Related Issues
Closes #123

## Checklist
- [ ] Code follows style guide
- [ ] Tests added/updated
- [ ] Documentation updated
- [ ] No breaking changes (or documented in CHANGELOG)
```

### Review Process

1. **Automated Checks** (Must pass)
   - ESLint (0 warnings)
   - TypeScript (0 errors)
   - All tests (100% pass)
   - Build check (0 errors)

2. **Code Review** (At least 1 approval)
   - See CODEOWNERS for who reviews what
   - Address all comments
   - Re-request review after changes

3. **Merge**
   - Squash commits into one semantic commit
   - Delete branch after merge
   - CI/CD automatically deploys to staging

### Deployment Timeline

| Branch | Environment | Auto-Deploy |
|--------|------------|------------|
| `feature/*` | PR preview | No |
| `develop` | Staging | Yes (5 min) |
| `main` | Production | Yes (5 min) |

## Testing

### Unit Tests (Required)

Write unit tests for:
- All service functions
- All validation schemas
- All utility functions
- Complex business logic

```bash
npm run test              # Run all tests
npm run test:watch      # Watch mode
npm run test:coverage   # Coverage report
```

Minimum coverage: **70%**

### Integration Tests (Required)

Write for:
- All API endpoints
- Complex flows (order creation, payment)
- Database operations

```bash
npm run test:integration
```

### E2E Tests (Required for critical flows)

Write for:
- Customer ordering flow
- Admin dashboard
- Payment processing

```bash
npm run test:e2e
npm run test:e2e:debug  # Debug mode
```

### Manual Testing Checklist

Before merging, test:
- [ ] Feature works in development
- [ ] Feature works with PostgreSQL
- [ ] Feature works with MariaDB (if applicable)
- [ ] Error handling works
- [ ] Edge cases handled

## Documentation

### Code Documentation
- Add JSDoc comments to public functions
- Document non-obvious logic
- Update README.md if user-facing changes

### API Documentation
- Update `Docs/API_VERSIONING.md` for endpoint changes
- Include request/response examples
- Document error responses

### User Documentation
- Update feature docs in `Docs/`
- Add migration guide if schema changes
- Update `CHANGELOG.md`

## Common Workflows

### Adding a New Feature

1. Create branch: `git checkout -b feature/order-tracking`
2. Develop feature with tests
3. Run `npm run test:all` (must pass)
4. Push to GitHub
5. Open PR with description
6. Wait for review + CI checks
7. Merge to develop
8. CI auto-deploys to staging
9. QA tests in staging
10. Merge develop → main (via PR)
11. CI auto-deploys to production

### Fixing a Bug

1. Create branch: `git checkout -b bugfix/payment-webhook`
2. Add test that reproduces bug
3. Fix the bug
4. Run `npm run test:all` (must pass)
5. Push to GitHub
6. Open PR
7. Same review/deploy process

### Hotfix to Production

1. Create branch from `main`: `git checkout -b hotfix/security-patch`
2. Fix critical issue
3. Add tests
4. Push to GitHub
5. Open PR (expedited review)
6. Merge to main (CI auto-deploys)
7. Merge main → develop (keep them in sync)

## Getting Help

- **Questions:** Open a Discussion in GitHub
- **Bugs:** Open an Issue with reproduction steps
- **Security:** Email security@oowapp.com (never open public issue)

---

**Last Updated:** 2026-12-01
```

---

## 3.2 Performance Documentation (PERFORMANCE.md)

**Location:** Create `/home/prince/FCT/Oowapp/Docs/PERFORMANCE.md`

### A. Database Query Optimization

```markdown
# Performance Guide for Oowapp

## Database Query Optimization

### Common Performance Issues

#### 1. N+1 Query Problem

❌ **Bad**
```typescript
// Fetches 100 orders, then 1 query per order for shop
const orders = await db.order.findMany({ take: 100 })
for (const order of orders) {
  const shop = await db.shop.findUnique({ where: { id: order.shopId } })
  console.log(shop.name)
}
// Total: 101 queries
```

✅ **Good**
```typescript
// Use include to fetch shop in one query
const orders = await db.order.findMany({
  include: { shop: true },  // Join shop data
  take: 100
})
// Total: 1 query
```

#### 2. Fetching Unnecessary Fields

❌ **Bad**
```typescript
// Fetches all 50 columns
const orders = await db.order.findMany()
```

✅ **Good**
```typescript
// Fetch only needed columns
const orders = await db.order.findMany({
  select: {
    id: true,
    orderNumber: true,
    total: true,
    status: true,
    createdAt: true,
  }
})
```

### Query Performance Checklist

- [ ] Use `select` to fetch only needed columns
- [ ] Use `include` for relationships (not loop queries)
- [ ] Add database indexes on frequently filtered columns
- [ ] Avoid filtering on computed fields
- [ ] Use `take/skip` for pagination (not offset)
- [ ] Cache expensive queries (Redis)

### Database Indexes

Add indexes for:
```prisma
model Order {
  id              String   @id @default(cuid())
  shopId          String   @index                  // Filter by shop
  customerId      String   @index                  // Filter by customer
  status          String   @index                  // Filter by status
  createdAt       DateTime @index                  // Sort/filter by date
  billNumber      String   @unique                 // Unique constraint
  
  shop            Shop     @relation(fields: [shopId], references: [id])
  customer        Customer @relation(fields: [customerId], references: [id])
}
```

### Query Monitoring

Enable query logging in production:
```typescript
// Add to src/lib/database/db.ts
const prisma = new PrismaClient({
  log: [
    { level: 'warn', emit: 'event' },
    { level: 'error', emit: 'event' },
    { level: 'info', emit: 'event' },
  ],
})

prisma.$on('query', (e) => {
  if (e.duration > 1000) {
    // Log slow queries (>1 second)
    console.warn(`Slow query: ${e.query} took ${e.duration}ms`)
    Sentry.captureMessage('Slow database query', 'warning', {
      query: e.query,
      duration: e.duration,
    })
  }
})
```

## Caching Strategy

### Cache Layers

```
┌─────────────────────────┐
│   Browser Cache         │  (HTTP caching)
│   (images, static CSS)  │
└─────────────────────────┘
            ↓
┌─────────────────────────┐
│   Redis Cache           │  (Session, products)
│   (1-24 hours)          │
└─────────────────────────┘
            ↓
┌─────────────────────────┐
│   Database              │  (Source of truth)
│   (PostgreSQL)          │
└─────────────────────────┘
```

### What to Cache

| Item | TTL | Reason |
|------|-----|--------|
| **Products/Categories** | 1 hour | Changes rarely, used heavily |
| **Shop Settings** | 24 hours | Almost never changes |
| **Customer Session** | 7 days | Used per request |
| **Payment Status** | 1 minute | Changes frequently |
| **Reports** | 1 day | Expensive queries |

### Redis Implementation Example

```typescript
// src/lib/cache.ts
import { createClient } from 'redis'

const redis = createClient({
  url: process.env.REDIS_URL || 'redis://localhost:6379'
})

export async function getCachedProducts(shopId: string) {
  const cached = await redis.get(`products:${shopId}`)
  if (cached) return JSON.parse(cached)
  
  // Fetch from DB
  const products = await db.product.findMany({
    where: { shopId }
  })
  
  // Cache for 1 hour
  await redis.setex(`products:${shopId}`, 3600, JSON.stringify(products))
  return products
}

export async function invalidateShopCache(shopId: string) {
  // Clear all caches for this shop when data changes
  await redis.del(`products:${shopId}`)
  await redis.del(`categories:${shopId}`)
  await redis.del(`settings:${shopId}`)
}
```

### Cache Invalidation Events

Always invalidate cache when data changes:
```typescript
// When admin updates product
export async function updateProduct(id: string, data: any) {
  const product = await db.product.update({
    where: { id },
    data
  })
  
  // Invalidate cache for this shop
  await invalidateShopCache(product.shopId)
  
  return product
}
```

## Frontend Bundle Optimization

### Measure Current Bundle

```bash
npm run build
# Output: .next/static/chunks/

# Analyze bundle size
npx next-bundle-analyzer
```

### Code Splitting

✅ **Good** - Split by route (automatic in Next.js)
```typescript
export default function AdminDashboard() {
  return <Dashboard />  // Only loaded when route accessed
}
```

✅ **Good** - Lazy load heavy components
```typescript
import dynamic from 'next/dynamic'

const HeavyChart = dynamic(
  () => import('@/components/HeavyChart'),
  { loading: () => <ChartSkeleton /> }
)

export default function Reports() {
  return <HeavyChart />  // Only loaded when needed
}
```

❌ **Avoid** - Importing everything at top
```typescript
import { ALL_COMPONENTS } from './components'  // Bloats bundle
```

### Image Optimization

✅ **Good** - Use Next.js Image component
```typescript
import Image from 'next/image'

export function ProductImage({ product }: Props) {
  return (
    <Image
      src={product.imageUrl}
      alt={product.name}
      width={200}
      height={200}
      priority={false}  // Lazy load by default
    />
  )
}
```

❌ **Avoid** - Plain img tags
```typescript
<img src={product.imageUrl} />  // Not optimized
```

### Remove Unused Dependencies

```bash
npm audit                    # Check for vulnerabilities
npm outdated               # Check versions
npm ls                     # Tree view of dependencies
npx depcheck              # Find unused dependencies
```

### Bundle Size Targets

| Part | Size | Target |
|------|------|--------|
| Main JS | <500KB | ✅ Compress code |
| CSS | <100KB | ✅ Tree-shake unused |
| Images | <50KB | ✅ Use WebP, optimize |
| **Total** | **<1MB** | ✅ Lazy load |

## Performance Monitoring

### Core Web Vitals

Track these metrics:
```typescript
// src/lib/utils/web-vitals.ts
import { getCLS, getFID, getFCP, getLCP, getTTFB } from 'web-vitals'

export function reportWebVitals(metric: any) {
  Sentry.captureMessage('Web Vital', 'info', {
    metric: metric.name,
    value: metric.value,
  })
}

getCLS(reportWebVitals)
getFID(reportWebVitals)
getFCP(reportWebVitals)
getLCP(reportWebVitals)
getTTFB(reportWebVitals)
```

### Performance Budgets

Set in `next.config.ts`:
```typescript
module.exports = {
  productionBrowserSourceMaps: false,  // Reduce JS size
  swcMinify: true,                     // Minify with SWC
  compress: true,                      // GZIP compression
  
  // Performance monitoring
  experimental: {
    optimizePackageImports: [
      '@mui/material',
      '@mui/icons-material',
    ],
  },
}
```

### Database Connection Pool

```typescript
// .env
DATABASE_URL="postgresql://user:pass@host:5432/db?schema=public&connection_limit=10"
```

Prisma uses connection pooling automatically.

## Performance SLA

| Operation | Target | Alert |
|-----------|--------|-------|
| Homepage load | <3s | >5s |
| Menu browsing | <1s | >2s |
| Checkout | <2s | >3s |
| Order placement | <2s | >3s |
| Admin login | <2s | >3s |
| Report generation | <5s | >10s |

Track via:
- Sentry Real User Monitoring (RUM)
- Google Analytics 4 (GA4)
- DataDog APM
```

---

## 3.3 Disaster Recovery Plan (DISASTER_RECOVERY.md)

**Location:** Create `/home/prince/FCT/Oowapp/Docs/DISASTER_RECOVERY.md`

```markdown
# Disaster Recovery & Business Continuity Plan

## Overview

This document defines recovery strategies for different failure scenarios.

**RTO (Recovery Time Objective):** Maximum 4 hours downtime  
**RPO (Recovery Point Objective):** Maximum 1 hour of data loss

## Backup Strategy

### Database Backups

#### Automated Backups
```bash
# Daily full backup at 2 AM UTC
# 7-day retention (automated)
# 30-day archive (long-term)

Provider Options:
- Neon (PostgreSQL): Built-in automated backups
- AWS RDS: Automated snapshots (daily)
- Railway: Automated backups
```

#### Backup Verification
```bash
# Weekly: Restore backup to staging and verify data integrity
# Monthly: Full disaster recovery drill (restore production data to staging)
```

### Backup Locations

```
├── Daily Backups (7 days)      → Cloud provider backup
├── Weekly Backups (4 weeks)    → S3 / Cloud Storage
├── Monthly Backups (1 year)    → Glacier / Cold Storage
└── Point-in-Time Recovery      → 7 days (most providers)
```

### Manual Backup Procedure

```bash
# Full backup
pg_dump postgresql://user:pass@host:5432/oowapp > backup.sql

# Compress
gzip backup.sql

# Upload to S3
aws s3 cp backup.sql.gz s3://backups/oowapp/$(date +%Y-%m-%d).sql.gz

# Verify
aws s3 ls s3://backups/oowapp/
```

## Failure Scenarios & Recovery

### Scenario 1: Database Corruption

**Symptoms:** Data inconsistency, missing orders, calculation errors

**Recovery Time:** 30 minutes to 4 hours

**Steps:**
1. Alert team (declare incident)
2. Switch app to read-only mode
3. Identify corruption point (check logs)
4. Restore database from last good backup
5. Verify data integrity
6. Restore to read-write
7. Post-mortem analysis

**Prevention:**
- Automated backups every 6 hours
- Weekly backup verification
- Database constraints + foreign keys
- Audit logging for all changes

### Scenario 2: Disk Space Full

**Symptoms:** Database writes fail, app errors

**Recovery Time:** 15 minutes

**Steps:**
1. Alert triggered at 80% capacity
2. SSH to server
3. `df -h` - Check disk usage
4. Delete old logs: `rm /var/log/oowapp/*.log.*`
5. Clear temporary files: `rm -rf /tmp/*`
6. Monitor growth: `du -sh /var/lib/postgresql/*`
7. If still full, expand disk (AWS/Cloud provider UI)

**Prevention:**
- Monitor disk usage (Datadog alert at 80%)
- Rotate logs automatically (logrotate)
- Delete old print jobs after 30 days
- Archive old orders to cold storage

### Scenario 3: Application Server Crash

**Symptoms:** 502/503 errors, app not responding

**Recovery Time:** 5 minutes

**Steps:**
1. Alert triggered (uptime monitoring)
2. Check server health: `pm2 status`
3. Restart application: `pm2 restart oowapp`
4. Check logs: `pm2 logs oowapp`
5. If restart fails, redeploy: `./deploy.sh production`
6. Verify endpoints responding: `curl https://oowapp.com/health`

**Prevention:**
- PM2 auto-restart on crash
- Health check endpoint (`/api/health`)
- Uptime monitoring (StatusPage.io, Better Uptime)
- Automated alerts

### Scenario 4: Payment Gateway Outage

**Symptoms:** Payment processing fails, customers can't pay

**Recovery Time:** Manual intervention, automatic retry

**Steps:**
1. Alert: Razorpay status check
2. Update status page (StatusPage.io)
3. Display message: "Payments temporarily unavailable"
4. Store failed payments in database (for retry)
5. Automatically retry when Razorpay comes back
6. Manual follow-up for high-value orders

**Prevention:**
- Fallback payment method (manual)
- Automatic retry queue (every 5 minutes)
- Real-time status monitoring
- Razorpay status page integration

### Scenario 5: DDoS Attack

**Symptoms:** Unusually high traffic, server overwhelmed

**Recovery Time:** 10-30 minutes

**Steps:**
1. Cloudflare (if enabled) auto-mitigates
2. Enable Cloudflare > Security > DDoS
3. Whitelist critical IPs (admin dashboard)
4. Increase rate limiting per IP
5. Scale up server capacity (auto-scaling if enabled)
6. Monitor traffic patterns
7. Contact ISP if severe

**Prevention:**
- Cloudflare DDoS protection (enabled)
- Rate limiting per IP/endpoint
- Web Application Firewall (WAF) rules
- Auto-scaling on traffic spike

### Scenario 6: Data Breach / Unauthorized Access

**Symptoms:** Unusual admin login, suspicious SQL queries

**Recovery Time:** 2-24 hours (depends on extent)

**Steps:**
1. **Immediate:**
   - Isolate database (kill connections)
   - Change all admin passwords
   - Revoke API keys
   - Notify all admins

2. **Investigation (next 2 hours):**
   - Audit logs: What was accessed?
   - Affected customers: How many?
   - Affected data: What information?
   - Entry point: How did they get in?

3. **Remediation:**
   - Restore from clean backup
   - Patch vulnerability
   - Deploy fix to production
   - Review security (penetration test)

4. **Communication:**
   - Notify affected customers (email)
   - Public statement (status page)
   - Regulatory notification (if required by law)

**Prevention:**
- Strong password policy (bcryptjs)
- 2FA for admin accounts (recommended)
- IP whitelisting for admin
- Audit all database access
- Regular security audits

## Incident Response Procedure

### Incident Severity Levels

| Level | Impact | Response Time | Escalation |
|-------|--------|----------------|-----------|
| **P1** | Critical (downtime) | 15 minutes | CEO + Team |
| **P2** | High (degraded) | 1 hour | Team Lead |
| **P3** | Medium (workaround) | 4 hours | Dev Team |
| **P4** | Low (future fix) | 1 week | Backlog |

### Incident Response Team

| Role | Person | Phone | Email |
|------|--------|-------|-------|
| Incident Commander | Prince | +91-XXXX-XXXX | prince@oowapp.com |
| Backend Lead | - | - | backend@oowapp.com |
| DevOps Lead | - | - | devops@oowapp.com |
| Product Owner | - | - | product@oowapp.com |

### Incident Channels

- **Slack:** #incidents (real-time)
- **War Room:** Zoom link pinned in Slack
- **Status:** StatusPage.io (customer communication)

### Incident Timeline Template

```
14:30 - Alert triggered (database CPU high)
14:35 - Acknowledged by on-call engineer
14:40 - Incident commander notified
14:50 - Root cause identified (runaway query)
15:10 - Fix deployed
15:15 - Verified recovery
15:30 - All-clear given
15:45 - Post-mortem scheduled
```

## Testing Recovery Procedures

### Weekly Tests

**Every Friday 2 PM UTC:**
1. Trigger test alert (manual)
2. Measure response time
3. Verify escalation chain
4. Document any gaps

### Monthly Drills

**First Thursday of month (8 AM UTC):**
1. Simulate database corruption
2. Restore from backup to staging
3. Verify data integrity
4. Document recovery time
5. Post-mortem improvements

### Quarterly Full DR Test

**Once per quarter (non-prod):**
1. Restore production database to staging
2. Redeploy application
3. Run full end-to-end tests
4. Measure RTO/RPO
5. Update runbook based on learnings

## Recovery Procedures by Component

### Database Recovery

```bash
# Step 1: Stop application
pm2 stop oowapp

# Step 2: Stop database
systemctl stop postgresql

# Step 3: Restore backup
pg_restore -d oowapp /backups/latest.dump

# Step 4: Verify restore
psql -d oowapp -c "SELECT COUNT(*) FROM orders;"

# Step 5: Restart database
systemctl start postgresql

# Step 6: Restart application
pm2 start oowapp

# Step 7: Verify endpoints
curl https://oowapp.com/api/health
```

### Application Server Recovery

```bash
# Single server
pm2 restart oowapp
pm2 logs oowapp

# If restart fails
./deploy.sh production

# If still failing
# 1. Check error logs
# 2. Roll back to previous version
# 3. Notify team
```

### Full Infrastructure Restart

```bash
# In order:
1. Database server
2. Cache (Redis)
3. Application server(s)
4. Load balancer
5. DNS (if changed)

# Verification:
- Database: psql -c "SELECT 1"
- Cache: redis-cli ping
- App: curl localhost:3000/health
- DNS: dig oowapp.com
```

## Communication Templates

### Customer Notification

```
Subject: Oowapp Service Update

Hi [Customer Name],

We experienced a [brief incident description] from 14:30-15:30 UTC today.
Service was fully restored by 15:30 UTC.

Impact: [X orders affected / No data loss]
Your account: [Status]

We've taken the following actions to prevent recurrence:
- Action 1
- Action 2

If you have questions, reply to this email or contact support@oowapp.com.

Apologies for the disruption.
Oowapp Team
```

## Contacts & Escalation

| Situation | Contact | Priority |
|-----------|---------|----------|
| App down | Prince | ☎️ Immediate |
| Data corruption | Prince + CEO | ☎️ Immediate |
| Performance issue | Team Lead | 📧 1 hour |
| Security concern | security@oowapp.com | ☎️ Immediate |

---

**Last Updated:** 2026-12-01  
**Next Review:** 2026-03-01 (after first drill)
```

---

## 3.4 Monitoring & Alerts (MONITORING_ALERTS.md)

```markdown
# Monitoring & Alerting Setup

## Overview

Production visibility into:
- Application errors
- Performance degradation
- Infrastructure issues
- Business metrics

## Alert Levels

| Level | Threshold | Action |
|-------|-----------|--------|
| **🟢 Info** | Informational | Log only |
| **🟡 Warning** | Degraded | Notify team |
| **🔴 Critical** | Service impact | Page engineer |

## Application Monitoring (Sentry)

### Errors

```
Alert: Error rate > 5% over 5 minutes
Severity: 🔴 Critical
Action: Notify #incidents, page engineer
```

```
Alert: New error type detected
Severity: 🟡 Warning
Action: Notify #tech-alerts
```

### Performance

```
Alert: API endpoint > 2 seconds
Severity: 🟡 Warning
Action: Notify #tech-alerts

Alert: Database query > 1 second
Severity: 🟡 Warning
Action: Log, review in weekly meeting
```

## Infrastructure Monitoring

### Database

```
Alert: CPU > 80%
Severity: 🟡 Warning
Action: Investigate slow queries

Alert: Disk > 90%
Severity: 🔴 Critical
Action: Page engineer, expand disk

Alert: Connections > 90% of limit
Severity: 🟡 Warning
Action: Investigate connection leaks
```

### Application Server

```
Alert: CPU > 80%
Severity: 🟡 Warning
Action: Check error logs, consider scaling

Alert: Memory > 85%
Severity: 🟡 Warning
Action: Check for memory leak

Alert: Disk < 10GB free
Severity: 🔴 Critical
Action: Clean up logs, expand disk
```

### Network

```
Alert: 5xx errors > 1%
Severity: 🔴 Critical
Action: Page engineer, check application

Alert: 4xx errors spike (100x normal)
Severity: 🟡 Warning
Action: Investigate, possible malicious requests
```

## Business Metrics

```
Alert: Order creation failure rate > 2%
Severity: 🔴 Critical
Action: Check payment gateway, database

Alert: Payment success rate < 95%
Severity: 🔴 Critical
Action: Check Razorpay status, retry queue

Alert: Customer signup failure > 10%
Severity: 🟡 Warning
Action: Check email service
```

## Uptime Monitoring

Use Better Uptime or StatusPage.io:

```
Check endpoints every 60 seconds:
- GET https://oowapp.com (homepage)
- GET https://oowapp.com/api/v1/health
- POST https://oowapp.com/api/v1/auth/login (synthetic)

Target: 99.5% uptime (max 3.6 hours downtime/month)
```

## Notification Channels

| Severity | Channel | Response |
|----------|---------|----------|
| 🔴 Critical | Phone call + Slack | Within 15 min |
| 🟡 Warning | Slack + Email | Within 1 hour |
| 🟢 Info | Email digest | Daily |

---

**Last Updated:** 2026-12-01
```

---

## 3.5 Package Management Setup

### A. Create `.npmrc` File

```
# .npmrc
registry=https://registry.npmjs.org/
engine-strict=true
audit=true
audit-level=moderate
legacy-peer-deps=false
```

### B. Create `.nvmrc` File

```
20.11.1
```

This ensures all developers use the same Node.js version.

### C. Create `renovate.json` Config

```json
{
  "extends": ["config:base"],
  "schedule": ["weekly"],
  "packageRules": [
    {
      "matchUpdateTypes": ["patch", "minor"],
      "automerge": true,
      "automergeType": "pr",
      "automergeStrategy": "squash"
    },
    {
      "matchUpdateTypes": ["major"],
      "automerge": false,
      "labels": ["dependencies", "breaking-change"]
    }
  ],
  "vulnerabilityAlerts": {
    "enabled": true,
    "labels": ["security"]
  }
}
```

---

## 3.6 Changelog Management (CHANGELOG.md)

### Format: Keep a Changelog

**Location:** Create `/home/prince/FCT/Oowapp/CHANGELOG.md`

```markdown
# Changelog

All notable changes to Oowapp are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com)  
and this project adheres to [Semantic Versioning](https://semver.org).

## [Unreleased]

### Added
- Feature 1
- Feature 2

### Changed
- Change 1

### Fixed
- Bug fix 1

### Deprecated
- Deprecated feature X (use Y instead)

---

## [1.2.0] - 2026-12-01

### Added
- Order status webhooks for real-time customer updates
- Server-Sent Events (SSE) support for order tracking
- Print job retry mechanism with exponential backoff
- API rate limiting per endpoint

### Changed
- Migrated to API v1 versioning strategy
- Improved database query performance (added indexes)
- Enhanced error messages for better debugging

### Fixed
- Payment webhook retry handling (idempotency)
- Race condition in subscription downgrade
- N+1 query issue in order list endpoint

### Security
- Added Dependabot for automated dependency updates
- Implemented git hooks (pre-commit, pre-push)
- Added OWASP security headers

---

## [1.1.0] - 2026-11-01

### Added
- Subscription management UI for admins
- Cashback campaign tracking
- Expense tracking for inventory

### Fixed
- Subscription limit enforcement
- Tax calculation for different business types

---

## [1.0.0] - 2026-10-01

Initial release

### Features
- Multi-business support
- QR-based ordering
- Admin dashboard
- Payment processing
- Kitchen display system
- Reporting & analytics

---

**How to Update CHANGELOG:**

After each PR merge, add to "Unreleased" section:
- Added: New features
- Changed: Modifications to existing features
- Fixed: Bug fixes
- Deprecated: Soon-to-be removed features
- Removed: Removed features
- Security: Vulnerability fixes

When releasing a version:
1. Rename [Unreleased] to [X.Y.Z] - YYYY-MM-DD
2. Create new [Unreleased] section
3. Create git tag: `git tag v1.2.0`
4. Push tag: `git push origin v1.2.0`
```

---

## 3.7 Deliverables for Phase 3

✅ **Documentation**
- [ ] `CONTRIBUTING.md` created (500+ lines)
  - [ ] Setup instructions
  - [ ] Code style guide
  - [ ] Commit message format
  - [ ] PR process
  - [ ] Testing requirements

✅ **Operational Documentation**
- [ ] `Docs/PERFORMANCE.md` created
  - [ ] Database optimization
  - [ ] Caching strategy
  - [ ] Bundle optimization
  - [ ] Performance monitoring

- [ ] `Docs/DISASTER_RECOVERY.md` created
  - [ ] Backup strategy
  - [ ] Failure scenarios & recovery
  - [ ] Incident response procedure
  - [ ] Testing procedures

- [ ] `Docs/MONITORING_ALERTS.md` created
  - [ ] Alert levels
  - [ ] Error monitoring
  - [ ] Infrastructure alerts
  - [ ] Business metrics

✅ **Package Management**
- [ ] `.npmrc` created
- [ ] `.nvmrc` created (pinned to Node 20)
- [ ] `renovate.json` created & activated
- [ ] Dependabot auto-merging working

✅ **Changelog**
- [ ] `CHANGELOG.md` created with proper format
- [ ] PR template updated to require CHANGELOG entry
- [ ] Versioning strategy documented

**Timeline:** 1-2 weeks (documentation-focused)  
**Team:** 1-2 developers  
**Success Metric:** All docs published, Dependabot active, CHANGELOG maintained

---

## Phase 3 Summary

| Component | Status | Impact |
|-----------|--------|--------|
| Team Onboarding | ✅ Faster | CONTRIBUTING.md |
| Code Quality | ✅ Consistent | Style guide, git hooks |
| System Reliability | ✅ Better | Monitoring, backups, DR plan |
| Dependency Management | ✅ Secure | Renovate, auto-merge |
| Change Tracking | ✅ Clear | CHANGELOG.md |
| Performance | ✅ Optimized | Performance guide |
| **Overall** | **✅ 95%** | **Production-grade** |

---

**Document Version:** 1.0  
**Last Updated:** 2026-12-01  
**Next Phase:** Phase 4 (Polish & Optimization) - Weeks 4-5+
