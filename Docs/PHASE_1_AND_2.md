# Phase 1 & 2: Critical Foundation & Security Implementation

**Timeline:** 4-6 weeks total  
**Difficulty:** 🔴 **High** (requires architectural changes)  
**Priority:** 🔴 **CRITICAL** (required before selling to enterprises)  
**Expected Outcome:** Transform from 50-70% → 90% enterprise-ready

---

## Overview

Phase 1 and Phase 2 together establish the **critical foundation** for an enterprise-grade product. Without these phases, Oowapp cannot be sold to enterprise customers, as they will immediately ask:

- ❌ "Do you have automated tests?"
- ❌ "What's your deployment pipeline?"
- ❌ "How do you handle breaking API changes?"
- ❌ "Where's your security documentation?"
- ❌ "How do you log and monitor production issues?"

**Current Score:** 50-70% (great code, weak ops)  
**After Phase 1 & 2:** 90% (ready to sell)

---

## Phase 1: Foundation (Weeks 1-2) 🔴 CRITICAL

### Overview
Phase 1 establishes the testing & deployment infrastructure that every production system needs.

---

### 1.1 Testing Infrastructure Setup

#### Current State ❌
- **No unit tests** (0% coverage)
- **No integration tests** (APIs untested)
- **No E2E tests** (critical flows not validated)
- **No test runner** (no Vitest/Jest config)
- **No fixtures/mocks** (can't create reproducible test data)

#### What Needs to Be Fixed

##### A. Install Testing Dependencies
```bash
npm install -D vitest @vitest/ui @vitest/coverage-v8
npm install -D playwright @playwright/test
npm install -D @testing-library/react @testing-library/dom
npm install -D msw                           # Mock Service Worker for API mocking
```

##### B. Create Vitest Configuration (`vitest.config.ts`)
```typescript
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/',
        'tests/',
        '**/*.test.ts',
        '**/*.spec.ts',
        'src/generated/',
      ],
      lines: 70,           // ⚠️ Minimum 70% coverage
      functions: 70,
      branches: 65,
      statements: 70,
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
```

##### C. Create Playwright Configuration (`playwright.config.ts`)
```typescript
import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
  },
})
```

##### D. Create Test Directory Structure
```
tests/
├── setup.ts                           # Global test setup
├── fixtures/                          # Test data & mocks
│   ├── sample-data.ts                # Mock orders, products, etc.
│   ├── sample-orders.ts              # Mock order data
│   ├── sample-users.ts               # Mock admin/customer users
│   └── mock-api-responses.ts         # Mock API responses
│
├── unit/                             # Service/utility unit tests
│   ├── services/
│   │   ├── orders.test.ts           # Order service tests
│   │   ├── payment.test.ts          # Payment service tests
│   │   ├── subscription.test.ts     # Subscription logic tests
│   │   ├── pricing.test.ts          # Pricing calculation tests
│   │   └── inventory.test.ts        # Inventory service tests
│   ├── utils/
│   │   ├── currency.test.ts         # Currency formatting
│   │   ├── date.test.ts             # Date utilities
│   │   ├── bill-figures.test.ts     # Bill calculation
│   │   └── slugify.test.ts          # URL slug generation
│   └── validation/
│       ├── auth.test.ts             # Auth validation schemas
│       ├── product.test.ts          # Product validation
│       └── checkout.test.ts         # Checkout validation
│
├── integration/                       # API integration tests
│   ├── auth.test.ts                 # Login/signup flow
│   ├── customer-order.test.ts       # Customer ordering flow
│   ├── admin-orders.test.ts         # Admin order management
│   ├── payment.test.ts              # Payment processing
│   ├── subscription.test.ts         # Subscription management
│   ├── products.test.ts             # Product CRUD
│   └── reports.test.ts              # Report generation
│
├── e2e/                             # End-to-end tests (Playwright)
│   ├── customer-order.spec.ts       # Customer: QR → Menu → Order → Payment
│   ├── admin-dashboard.spec.ts      # Admin: Login → Orders → Reports
│   ├── admin-products.spec.ts       # Admin: Manage Products/Categories
│   ├── payment-flow.spec.ts         # Payment: Order → Razorpay → Webhook
│   ├── subscription.spec.ts         # Admin: Subscription upgrade/downgrade
│   └── auth-flows.spec.ts           # Auth: Login/signup edge cases
│
└── __mocks__/                       # Jest mocks
    ├── next-router.ts               # Mock Next.js router
    └── prisma-client.ts             # Mock Prisma client
```

##### E. Update `package.json` Scripts
```json
{
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest watch",
    "test:coverage": "vitest run --coverage",
    "test:ui": "vitest --ui",
    "test:e2e": "playwright test",
    "test:e2e:debug": "playwright test --debug",
    "test:e2e:ui": "playwright test --ui",
    "test:all": "npm run test && npm run test:e2e"
  }
}
```

---

### 1.2 Unit Tests: What to Write

#### Priority 1: Core Business Logic (40% of tests)
Write tests for the most critical services:

**A. Order Service Tests** (`tests/unit/services/orders.test.ts`)
```typescript
describe('Order Service', () => {
  it('should create an order with correct bill amount', () => {
    // Test: order total = items * quantity + tax - discount
  })
  
  it('should calculate tax correctly', () => {
    // Test: GST 5%, 12%, 18% calculations
  })
  
  it('should validate order status transitions', () => {
    // Test: Pending → Confirmed → Preparing → Ready → Completed
  })
  
  it('should reject orders exceeding subscription limit', () => {
    // Test: Plan limits (Free: 10/month, Pro: unlimited)
  })
})
```

**B. Payment Service Tests** (`tests/unit/services/payment.test.ts`)
```typescript
describe('Payment Service', () => {
  it('should calculate refund amount correctly', () => {
    // Test: Refund = paid amount - platform fee
  })
  
  it('should handle partial refunds', () => {
    // Test: Partial refund calculations
  })
  
  it('should mark order as paid after successful payment', () => {
    // Test: Payment webhook processing
  })
})
```

**C. Subscription Service Tests** (`tests/unit/services/subscription.test.ts`)
```typescript
describe('Subscription Service', () => {
  it('should enforce feature limits', () => {
    // Test: Free plan → 10 products max
    // Test: Pro plan → unlimited
  })
  
  it('should handle subscription upgrade/downgrade', () => {
    // Test: Plan change mid-cycle
  })
  
  it('should auto-renew subscription on billing date', () => {
    // Test: Automatic renewal logic
  })
})
```

**D. Pricing Service Tests** (`tests/unit/services/pricing.test.ts`)
```typescript
describe('Pricing Service', () => {
  it('should calculate final price with tax and discount', () => {
    // Test: price + tax - discount = final
  })
  
  it('should apply coupons correctly', () => {
    // Test: Percentage discounts, fixed amount discounts
  })
  
  it('should handle cashback campaigns', () => {
    // Test: Cashback calculation
  })
})
```

#### Priority 2: Validation Schemas (30% of tests)
```typescript
describe('Auth Validation', () => {
  it('should validate email format', () => {})
  it('should validate password strength', () => {})
  it('should reject duplicate emails', () => {})
})

describe('Product Validation', () => {
  it('should validate product name is not empty', () => {})
  it('should validate price is positive', () => {})
  it('should validate category exists', () => {})
})

describe('Checkout Validation', () => {
  it('should validate cart is not empty', () => {})
  it('should validate order total > 0', () => {})
  it('should validate customer phone number', () => {})
})
```

#### Priority 3: Utilities (30% of tests)
```typescript
describe('Currency Formatting', () => {
  it('should format INR with ₹ symbol', () => {})
  it('should round to 2 decimals', () => {})
})

describe('Date Utilities', () => {
  it('should format dates as DD/MM/YYYY', () => {})
  it('should calculate relative time (2 hours ago)', () => {})
})

describe('Bill Calculations', () => {
  it('should calculate GST correctly', () => {})
  it('should round to nearest paisa', () => {})
})
```

**Target:** 50+ unit tests covering 70% of `src/lib/services/` code

---

### 1.3 Integration Tests: What to Write

**Goal:** Test API endpoints with database

```typescript
describe('Customer Order API', () => {
  it('should create an order via POST /api/customer/orders', async () => {
    const response = await fetch('/api/customer/orders', {
      method: 'POST',
      body: JSON.stringify({
        shopId: 'shop-123',
        items: [{ productId: 'prod-1', quantity: 2 }],
        paymentMethod: 'UPI',
      }),
    })
    expect(response.status).toBe(201)
  })

  it('should fetch customer orders via GET /api/customer/orders', async () => {
    const response = await fetch('/api/customer/orders')
    expect(response.status).toBe(200)
    const orders = await response.json()
    expect(Array.isArray(orders)).toBe(true)
  })
})

describe('Admin Order API', () => {
  it('should update order status via PATCH /api/admin/orders/:id', async () => {
    const response = await fetch('/api/admin/orders/order-123', {
      method: 'PATCH',
      body: JSON.stringify({ status: 'CONFIRMED' }),
    })
    expect(response.status).toBe(200)
  })
})

describe('Payment API', () => {
  it('should create Razorpay order via POST /api/payment/razorpay/order', async () => {
    const response = await fetch('/api/payment/razorpay/order', {
      method: 'POST',
      body: JSON.stringify({ amount: 500, orderId: 'order-1' }),
    })
    expect(response.status).toBe(201)
  })

  it('should handle Razorpay webhook via POST /api/webhooks/razorpay', async () => {
    const response = await fetch('/api/webhooks/razorpay', {
      method: 'POST',
      body: JSON.stringify({ event: 'payment.authorized', payload: {} }),
    })
    expect(response.status).toBe(200)
  })
})

describe('Authentication', () => {
  it('should login admin via POST /api/auth/admin/login', async () => {
    const response = await fetch('/api/auth/admin/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@test.com', password: 'pass' }),
    })
    expect(response.status).toBe(200)
    const { token } = await response.json()
    expect(token).toBeDefined()
  })
})
```

**Target:** 10-15 integration tests covering critical flows

---

### 1.4 E2E Tests: Critical Flows (Playwright)

**A. Customer Ordering Flow** (`tests/e2e/customer-order.spec.ts`)
```typescript
test('Customer places order and pays via UPI', async ({ page }) => {
  // 1. Navigate to QR page
  await page.goto('/order/shop-slug')
  
  // 2. Browse menu
  await page.click('text=See Menu')
  
  // 3. Add product to cart
  await page.click('button:has-text("Add to Cart")')
  
  // 4. Go to checkout
  await page.click('text=Checkout')
  
  // 5. Enter phone number
  await page.fill('input[name="phone"]', '9876543210')
  
  // 6. Select payment method
  await page.click('text=UPI')
  
  // 7. Place order
  await page.click('button:has-text("Place Order")')
  
  // 8. Verify success
  await expect(page).toHaveURL(/\/thank-you/)
})
```

**B. Admin Dashboard Flow** (`tests/e2e/admin-dashboard.spec.ts`)
```typescript
test('Admin logs in and manages orders', async ({ page }) => {
  // 1. Login
  await page.goto('/admin/login')
  await page.fill('input[type="email"]', 'admin@test.com')
  await page.fill('input[type="password"]', 'password')
  await page.click('button:has-text("Login")')
  
  // 2. Navigate to orders
  await page.click('text=Orders')
  
  // 3. Update order status
  await page.click('button[aria-label="Confirm Order"]')
  
  // 4. Verify update
  await expect(page).toContainText('Order Confirmed')
})
```

**C. Payment Flow** (`tests/e2e/payment-flow.spec.ts`)
```typescript
test('Customer completes payment via Razorpay', async ({ page }) => {
  // Complete ordering flow
  await page.goto('/order/shop-slug')
  // ... (add items, go to checkout)
  
  // Click pay with card
  await page.click('text=Pay with Card')
  
  // Verify Razorpay modal appears
  await expect(page).toContainText('Razorpay')
  
  // (In production, skip actual payment; in test, use mock)
  // Verify order marked as paid
})
```

**Target:** 5-10 E2E tests covering critical customer + admin flows

---

### 1.5 CI/CD Pipeline Setup

#### GitHub Actions Workflows

**A. Test Workflow** (`.github/workflows/test.yml`)
```yaml
name: Run Tests

on:
  pull_request:
    branches: [main, develop]
  push:
    branches: [main, develop]

jobs:
  test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:15
        env:
          POSTGRES_PASSWORD: test
          POSTGRES_DB: oowapp_test
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5

    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '20'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Setup database
        run: npm run db:push
        env:
          DATABASE_URL: postgresql://postgres:test@localhost:5432/oowapp_test
      
      - name: Run unit tests
        run: npm run test
      
      - name: Run integration tests
        run: npm run test:integration
      
      - name: Upload coverage
        uses: codecov/codecov-action@v3
        with:
          files: ./coverage/coverage-final.json
          flags: unittests
          name: codecov-umbrella
```

**B. Lint Workflow** (`.github/workflows/lint.yml`)
```yaml
name: Lint & Type Check

on:
  pull_request:
    branches: [main, develop]

jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '20'
          cache: 'npm'
      - run: npm ci
      - name: ESLint
        run: npm run lint
      - name: TypeScript check
        run: npx tsc --noEmit
```

**C. Build Workflow** (`.github/workflows/build.yml`)
```yaml
name: Build

on:
  pull_request:
    branches: [main, develop]

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '20'
          cache: 'npm'
      - run: npm ci
      - name: Build Next.js
        run: npm run build
      - name: Check for build errors
        run: test -d .next
```

**D. Deploy Workflow** (`.github/workflows/deploy.yml`)
```yaml
name: Deploy to Production

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '20'
          cache: 'npm'
      - run: npm ci
      - name: Run all tests (quality gate)
        run: npm run test:all
      - name: Build
        run: npm run build
      - name: Deploy to production
        env:
          DEPLOY_KEY: ${{ secrets.DEPLOY_KEY }}
        run: ./deploy.sh production
```

**E. CODEOWNERS File** (`.github/CODEOWNERS`)
```
# Who reviews what

# Backend services
src/lib/services/            @prince.prajapati
src/app/api/                 @prince.prajapati

# Database/migrations
prisma/                      @prince.prajapati

# Frontend
src/components/              @prince.prajapati
src/app/                     @prince.prajapati

# Configuration
*.json                       @prince.prajapati
.env.example                 @prince.prajapati
```

---

### 1.6 API Versioning Implementation

#### Current Issue
```
/api/admin/orders              ← No version
/api/customer/products         ← No version
```

#### Solution: Move to v1
```
/api/v1/admin/orders           ✅ Versioned
/api/v1/customer/products      ✅ Versioned
/api/v1/webhooks/razorpay      ✅ Versioned
```

#### Implementation Steps

**A. Create Versioned Structure**
```
src/app/api/v1/
├── admin/
│   ├── orders/
│   │   └── route.ts         # GET/POST /api/v1/admin/orders
│   ├── products/
│   │   └── route.ts         # GET/POST /api/v1/admin/products
│   └── ...
├── customer/
│   ├── menu/
│   │   └── route.ts         # GET /api/v1/customer/menu/:shopId
│   ├── orders/
│   │   └── route.ts         # GET/POST /api/v1/customer/orders
│   └── ...
└── webhooks/
    └── razorpay/
        └── route.ts         # POST /api/v1/webhooks/razorpay
```

**B. Keep Old Endpoints (Backward Compatibility)**
```
src/app/api/
├── admin/                   ← Old endpoints (deprecated in docs)
├── customer/                ← Old endpoints (deprecated in docs)
└── v1/                      ← New versioned endpoints
```

Create deprecation notice in old endpoints:
```typescript
// src/app/api/admin/orders/route.ts
export async function GET(request: Request) {
  // Add deprecation header
  const response = new Response('Use /api/v1/admin/orders instead', {
    status: 301,
    headers: {
      'Location': '/api/v1/admin/orders',
      'Deprecation': 'true',
      'Sunset': 'Mon, 01 Jan 2027 00:00:00 GMT',
    },
  })
  return response
}
```

**C. Document API Version Strategy** (`Docs/API_VERSIONING.md`)
```markdown
# API Versioning Strategy

## Current Version: v1

### Version Lifecycle
- **Supported:** v1 (current, until 2027-01-01)
- **Deprecated:** None yet

### Breaking Changes Policy
- Minor versions (1.1, 1.2) → Backward compatible
- Major versions (2.0) → Breaking changes allowed
- Minimum support: 12 months from release

### How to Migrate
Old: `POST /api/admin/orders`
New: `POST /api/v1/admin/orders`

### Deprecation Timeline
- Day 1: New version released, old marked deprecated
- Month 6: Warnings in response headers
- Month 12: Old version removed
```

---

### 1.7 Deliverables for Phase 1

✅ **Testing Infrastructure**
- [ ] Vitest configured with 70%+ coverage target
- [ ] Playwright configured for E2E tests
- [ ] 50+ unit tests (services, validation, utils)
- [ ] 10-15 integration tests (critical APIs)
- [ ] 5-10 E2E tests (customer + admin flows)
- [ ] Test coverage report: 60%+ (target: 70%+)

✅ **CI/CD Pipelines**
- [ ] GitHub Actions workflows created
  - [ ] test.yml (runs on PR/push)
  - [ ] lint.yml (ESLint + TypeScript)
  - [ ] build.yml (Next.js build check)
  - [ ] deploy.yml (automated deployment)
- [ ] CODEOWNERS file set up
- [ ] PR quality gate enforced (all checks must pass)

✅ **API Versioning**
- [ ] New `/api/v1/*` endpoints created
- [ ] Old endpoints redirect with deprecation headers
- [ ] API_VERSIONING.md documented
- [ ] Client documentation updated

**Timeline:** 10-14 days (2 weeks)  
**Team:** 2-3 developers  
**Success Metric:** 70%+ test coverage, all CI/CD workflows green

---

## Phase 2: Security & Compliance (Weeks 2-3) 🟠 HIGH

### Overview
Phase 2 hardens security and establishes compliance documentation that enterprise buyers require before signing contracts.

---

### 2.1 Security Documentation

#### Create SECURITY.md (`Docs/SECURITY.md`)

**A. Authentication & Authorization Section**
```markdown
## Authentication & Authorization

### Current Implementation
- JWT tokens (jose library)
- Password hashing (bcryptjs)
- Session cookies (HTTP-only, secure)
- Role-based access control (RBAC)

### Admin Authentication
- Email + Password login
- JWT token (24-hour expiry)
- Refresh token rotation

### Customer Authentication
- Phone number + OTP (email/SMS)
- Short-lived JWT

### Staff Authentication
- Email + Password
- Shop-specific permissions

### Super-Admin Authentication
- Email + Password + 2FA (recommended)

### Authorization Checks
Every API endpoint must verify:
1. User is authenticated (token valid)
2. User has required role (RBAC)
3. User owns the resource (data isolation)

Example:
```typescript
export async function GET(request: Request, { params }: Props) {
  const session = await requireAdminSession()      // ✅ Authenticated
  const shop = await getShop(params.shopId)
  if (shop.adminId !== session.userId) {           // ✅ Authorized
    return new Response('Forbidden', { status: 403 })
  }
}
```

### Recommended Improvements
- [ ] Add Two-Factor Authentication (2FA) for admins
- [ ] Add email verification requirement
- [ ] Implement IP whitelisting for admin accounts
- [ ] Add login attempt rate limiting
```

**B. API Security Section**
```markdown
## API Security

### CORS Policy
```typescript
// next.config.ts
module.exports = {
  async headers() {
    return [{
      source: '/api/:path*',
      headers: [
        {
          key: 'Access-Control-Allow-Origin',
          value: process.env.ALLOWED_ORIGINS || 'https://yourdomain.com'
        },
        {
          key: 'Access-Control-Allow-Methods',
          value: 'GET, POST, PUT, DELETE, PATCH, OPTIONS'
        },
        {
          key: 'Access-Control-Allow-Headers',
          value: 'Content-Type, Authorization'
        },
        {
          key: 'Access-Control-Allow-Credentials',
          value: 'true'
        },
      ],
    }]
  }
}
```

### Rate Limiting
```
Default: 100 requests per minute per IP
Per-endpoint overrides:
- POST /api/v1/auth/login → 5 req/min (brute force protection)
- POST /api/v1/customer/orders → 10 req/min (order spam protection)
- POST /api/v1/payment/razorpay/webhook → 1000 req/min (webhook reliability)
```

### Security Headers
```typescript
// middleware.ts or next.config.ts
const headers = {
  'Content-Security-Policy': "default-src 'self'",
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-XSS-Protection': '1; mode=block',
}
```

### OWASP Top 10 Compliance
- ✅ Broken Authentication → Session management + rate limiting
- ✅ Injection → Prisma ORM prevents SQL injection
- ✅ Broken Access Control → RBAC enforcement
- ✅ Sensitive Data Exposure → HTTPS required, data encryption at rest
- ✅ XML External Entities → No XML parsing
- ⚠️ Broken Access Control → Needs per-resource checks
- ✅ Cross-Site Scripting (XSS) → React escaping + CSP headers
- ✅ Insecure Deserialization → Type-safe with TypeScript
- ✅ Using Components with Known Vulnerabilities → Dependabot
- ✅ Insufficient Logging & Monitoring → Structured logging (Phase 2)
```

**C. Data Protection Section**
```markdown
## Data Protection

### PII (Personally Identifiable Information)
Covered data: Email, phone, name, address, payment info

### Storage
- Encrypted at rest (database encryption)
- In transit: HTTPS/TLS
- Maximum retention: Defined by GDPR

### Access Control
- Only authorized staff can view customer PII
- Audit log all PII access
- Never log passwords or card numbers

### GDPR Compliance (EU Customers)
- Right to access: Provide customer data export
- Right to deletion: Implement data deletion cascade
- Data retention: Delete after 90 days inactivity (configurable)
- Consent: Explicit opt-in for email/marketing

### PCI-DSS (Payment Card Data)
- Never store card numbers → Use Razorpay tokenization
- Encrypt all payment data
- Monthly security audits
- Restrict access to payment systems
```

**D. Dependency Management Section**
```markdown
## Dependency Management

### Vulnerable Dependencies
Scan for vulnerabilities using:
- npm audit
- Snyk
- GitHub Dependabot (recommended)

### Dependency Policy
- Keep dependencies up-to-date (within 30 days of release)
- Review changelogs before major version upgrades
- Automated alerts for security patches
- Quarterly manual dependency audit

### Dependabot Configuration
Create `.github/dependabot.yml`:
```yaml
version: 2
updates:
  - package-ecosystem: "npm"
    directory: "/"
    schedule:
      interval: "daily"
    allow:
      - dependency-type: "direct"
    reviewers:
      - "prince.prajapati"
```
```

**E. Vulnerability Disclosure Policy Section**
```markdown
## Vulnerability Disclosure Policy

### Reporting Security Issues
DO NOT open public GitHub issues for security vulnerabilities.

Email: security@oowapp.com with:
- Description of vulnerability
- Steps to reproduce
- Potential impact
- Proof of concept (if available)

### Response Timeline
- Acknowledgment: Within 24 hours
- Initial assessment: Within 48 hours
- Fix released: Within 72 hours (for critical issues)
- Public disclosure: 90 days after fix

### Reward Program
- Critical: $1,000-$5,000
- High: $500-$1,000
- Medium: $100-$500
- Low: $50-$100
```

---

### 2.2 Implement .husky Git Hooks

**Goal:** Prevent bad commits/pushes from reaching production

#### A. Install Husky
```bash
npm install -D husky
npx husky install
```

#### B. Create Pre-Commit Hook (`.husky/pre-commit`)
```bash
#!/bin/sh
set -e

echo "🔍 Running pre-commit checks..."

# 1. ESLint
echo "📝 Linting code..."
npx eslint --max-warnings 0 src/ tests/

# 2. TypeScript type check
echo "✅ Checking TypeScript..."
npx tsc --noEmit

# 3. Prettier format check
echo "✨ Checking code format..."
npx prettier --check src/ tests/

# 4. Run unit tests (fast ones only)
echo "⚡ Running quick tests..."
npx vitest run --reporter=verbose --testPathPattern="unit" --maxWorkers=2

echo "✅ Pre-commit checks passed!"
```

#### C. Create Pre-Push Hook (`.husky/pre-push`)
```bash
#!/bin/sh
set -e

echo "🚀 Running pre-push checks..."

# 1. Run all tests
echo "🧪 Running all tests..."
npm run test:all

# 2. Build check
echo "🔨 Building..."
npm run build

# 3. Coverage check
echo "📊 Checking test coverage..."
npm run test:coverage

echo "✅ All pre-push checks passed! Ready to push."
```

#### D. Update Package.json
```json
{
  "scripts": {
    "prepare": "husky install",
    "lint-staged": "lint-staged"
  },
  "lint-staged": {
    "*.{ts,tsx}": [
      "eslint --fix",
      "prettier --write"
    ],
    "*.json": [
      "prettier --write"
    ]
  }
}
```

---

### 2.3 Implement Structured Logging

**Goal:** Have visibility into production issues

#### A. Install Logging Library
```bash
npm install @sentry/nextjs
npm install winston                # Alternative: for file logging
npm install pino                   # Alternative: for performance
```

#### B. Configure Sentry (Recommended)
```typescript
// sentry.client.config.ts
import * as Sentry from '@sentry/nextjs'

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 0.1,
  debug: false,
  integrations: [
    new Sentry.Replay({
      maskAllText: true,
      blockAllMedia: true,
    }),
  ],
  replaysSessionSampleRate: 0.1,
  replaysOnErrorSampleRate: 1.0,
})
```

```typescript
// sentry.server.config.ts
import * as Sentry from '@sentry/nextjs'

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 0.1,
})
```

#### C. Log User Context
```typescript
// Add to every API route
import * as Sentry from '@sentry/nextjs'

export async function POST(request: Request) {
  const session = await requireAdminSession()
  
  // Set user context in Sentry
  Sentry.setUser({
    id: session.userId,
    email: session.email,
    shopId: session.shopId,
  })
  
  try {
    // ... business logic
  } catch (error) {
    Sentry.captureException(error)
    throw error
  }
}
```

#### D. Log Important Events
```typescript
// Log order creation
Sentry.captureMessage('Order created', 'info', {
  orderId: order.id,
  shopId: session.shopId,
  total: order.total,
})

// Log payment success
Sentry.captureMessage('Payment successful', 'info', {
  orderId: order.id,
  paymentId: payment.id,
  amount: payment.amount,
})

// Log payment failure
Sentry.captureMessage('Payment failed', 'warning', {
  orderId: order.id,
  reason: payment.failureReason,
})
```

---

### 2.4 Implement Dependabot

**Goal:** Automatically update dependencies and patch security vulnerabilities

#### A. Create Dependabot Config (`.github/dependabot.yml`)
```yaml
version: 2
updates:
  # NPM dependencies
  - package-ecosystem: "npm"
    directory: "/"
    schedule:
      interval: "daily"
      time: "03:00"
    allow:
      - dependency-type: "direct"
    reviewers:
      - "prince.prajapati"
    assignees:
      - "prince.prajapati"
    commit-message:
      prefix: "chore(deps):"
      prefix-development: "chore(deps-dev):"
    pull-request-branch-name:
      separator: "/"
    
  # GitHub Actions
  - package-ecosystem: "github-actions"
    directory: "/"
    schedule:
      interval: "weekly"
    reviewers:
      - "prince.prajapati"

versioning-strategy: "auto"
```

#### B. Auto-Merge Non-Breaking Updates
Add workflow (`.github/workflows/dependabot-auto-merge.yml`):
```yaml
name: Auto-merge Dependabot PRs

on:
  pull_request:
    author: 'dependabot[bot]'

permissions:
  contents: write
  pull-requests: write

jobs:
  merge:
    runs-on: ubuntu-latest
    if: github.actor == 'dependabot[bot]'
    steps:
      - name: Approve PR
        run: gh pr review --approve "$PR_URL"
        env:
          PR_URL: ${{ github.event.pull_request.html_url }}
          GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}
      
      - name: Auto-merge PR
        run: gh pr merge --auto --squash "$PR_URL"
        env:
          PR_URL: ${{ github.event.pull_request.html_url }}
          GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

---

### 2.5 Compliance Documentation

#### Create Compliance Checklist (`Docs/COMPLIANCE.md`)

```markdown
# Compliance & Regulations

## GDPR (General Data Protection Regulation) ✅

Applies to: Any EU customer data

### Requirements
- [x] Privacy policy (define data collection)
- [x] Consent mechanism (opt-in for communications)
- [x] Data access API (customers can download their data)
- [x] Data deletion (complete cascade delete)
- [x] Data retention policy (auto-delete after 90 days inactivity)
- [x] Data breach notification (inform within 72 hours)

### Implementation
- API endpoint: `GET /api/v1/customer/export` (download customer data)
- API endpoint: `DELETE /api/v1/customer/account` (delete account + all data)
- Table migration: Add `dataDeletedAt` timestamp

## PCI-DSS (Payment Card Industry Data Security Standard) ✅

Applies to: Payment processing

### Requirements
- [x] Use PCI-compliant payment gateway (Razorpay)
- [x] Never store card numbers (use tokens)
- [x] Encrypt payment data
- [x] Secure transmission (HTTPS/TLS)
- [x] Monthly security audits
- [x] Restrict admin access to payment systems

## Data Privacy Laws (India - DPDP Act 2023) ✅

Applies to: All users in India

### Requirements
- [x] Define data usage purpose
- [x] Obtain explicit consent
- [x] Secure storage (encryption)
- [x] Breach notification (within 72 hours)
- [x] Right to access
- [x] Right to deletion
- [x] Grievance mechanism

## SOC 2 Type II (Service Organization Control) ⏳

For enterprise customers (optional, but enhances credibility)

### Five Trust Service Criteria
1. Security (access controls, encryption)
2. Availability (99.5%+ uptime)
3. Processing Integrity (accurate transactions)
4. Confidentiality (data privacy)
5. Privacy (data handling)

### Implementation
- Annual third-party audit
- Document security controls
- Monitor uptime (SLA)
- Track all data access
```

---

### 2.6 Deliverables for Phase 2

✅ **Security Documentation**
- [ ] `Docs/SECURITY.md` created with 5 major sections
  - [ ] Authentication & Authorization
  - [ ] API Security (CORS, rate limiting, headers)
  - [ ] Data Protection (PII, encryption, GDPR)
  - [ ] Dependency Management (Dependabot)
  - [ ] Vulnerability Disclosure Policy

✅ **Code Quality Infrastructure**
- [ ] `.husky/` git hooks installed
  - [ ] pre-commit hook (linting, type check, quick tests)
  - [ ] pre-push hook (all tests, build, coverage check)
- [ ] `.github/dependabot.yml` configured
- [ ] Auto-merge workflow for security patches

✅ **Structured Logging**
- [ ] Sentry integrated (error tracking)
- [ ] User context added to logs
- [ ] Critical events logged (orders, payments)
- [ ] Production monitoring dashboard set up

✅ **Compliance Documentation**
- [ ] `Docs/COMPLIANCE.md` created
- [ ] GDPR checklist completed
- [ ] PCI-DSS requirements documented
- [ ] Data privacy policy (DPDP Act)

**Timeline:** 7-14 days (overlaps with Phase 1)  
**Team:** 1-2 developers + security review  
**Success Metric:** All security checklists green, Sentry monitoring active, Dependabot PRs merging

---

## Combined Phase 1 & 2 Checklist

### Phase 1 ✅
- [ ] Vitest + Playwright configured
- [ ] 50+ unit tests (70%+ coverage target)
- [ ] 10-15 integration tests
- [ ] 5-10 E2E tests
- [ ] GitHub Actions workflows (test, lint, build, deploy)
- [ ] API versioned at `/api/v1/*`
- [ ] `Docs/API_VERSIONING.md` documented

### Phase 2 ✅
- [ ] `Docs/SECURITY.md` comprehensive
- [ ] `.husky/` git hooks working
- [ ] Sentry monitoring live
- [ ] Dependabot auto-updates
- [ ] `Docs/COMPLIANCE.md` checklist

---

## Success Criteria

### Code Quality
- ✅ 70%+ test coverage
- ✅ Zero ESLint warnings
- ✅ No TypeScript errors
- ✅ All pre-commit checks passing

### Deployment Confidence
- ✅ CI/CD fully automated
- ✅ Blue-green deployments possible
- ✅ Automated rollback capability
- ✅ Production monitoring live

### Enterprise Readiness
- ✅ API versioning strategy documented
- ✅ Security controls in place
- ✅ Compliance checklist complete
- ✅ Zero critical vulnerabilities (Dependabot)

---

## Effort Estimation

| Task | Hours | Days | Complexity |
|------|-------|------|-----------|
| Testing setup + 50 unit tests | 40 | 5 | 🟠 High |
| Integration + E2E tests | 20 | 2.5 | 🟠 High |
| CI/CD pipelines | 15 | 2 | 🟡 Medium |
| API versioning | 10 | 1.5 | 🟡 Medium |
| **Phase 1 Total** | **85** | **11** | |
| Security documentation | 15 | 2 | 🟡 Medium |
| Git hooks setup | 5 | 0.5 | 🟢 Low |
| Sentry integration | 10 | 1.5 | 🟡 Medium |
| Dependabot setup | 5 | 0.5 | 🟢 Low |
| Compliance docs | 10 | 1 | 🟡 Medium |
| **Phase 2 Total** | **45** | **5.5** | |
| **Combined Total** | **130** | **16.5** | |

**Timeline:** 3-4 weeks (with 2-3 developers working in parallel)

---

## Expected Outcomes

After Phase 1 & 2 completion:

| Metric | Before | After |
|--------|--------|-------|
| Test Coverage | 0% | 70%+ |
| Deployment Process | Manual | Fully automated |
| API Versioning | None | `/api/v1/*` |
| Security Docs | Missing | Comprehensive |
| Monitoring | None | Sentry live |
| Enterprise Readiness | 50-70% | **90%** |

---

**Document Version:** 1.0  
**Last Updated:** 2026-12-01  
**Next Phase:** Phase 3 (Documentation & Operations) - Weeks 3-4
