# Oowapp Infrastructure & Architecture Documentation

**Last Updated:** 2024-12-01  
**Project:** Oowapp — Business Operating System for Local Businesses  
**Technology Stack:** Next.js 16.3 + React 19.2.4 + TypeScript 5 + Prisma 7.8.0 + PostgreSQL/MariaDB  
**Author:** Automated Analysis

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Technology Stack](#technology-stack)
3. [High-Level Architecture](#high-level-architecture)
4. [Project Directory Structure](#project-directory-structure)
5. [Frontend Architecture](#frontend-architecture)
6. [Backend Architecture](#backend-architecture)
7. [Database Architecture](#database-architecture)
8. [Database Connection & Configuration Flow](#database-connection--configuration-flow)
9. [API Architecture](#api-architecture)
10. [Authentication & Authorization Flow](#authentication--authorization-flow)
11. [Application Execution Flow](#application-execution-flow)
12. [External Services & Integrations](#external-services--integrations)
13. [Configuration & Environment Variables](#configuration--environment-variables)
14. [Infrastructure & Deployment](#infrastructure--deployment)
15. [Complete File-by-File Responsibility Map](#complete-file-by-file-responsibility-map)
16. [Important File Dependencies](#important-file-dependencies)
17. [Architecture Diagrams](#architecture-diagrams)
18. [Identified Architectural Patterns](#identified-architectural-patterns)
19. [Identified Issues & Recommendations](#identified-issues--recommendations)

---

## Project Overview

**Oowapp** is a comprehensive business operating system designed for local businesses (restaurants, cafes, bakeries, groceries, medical stores, electronics shops, clothing stores, and general retail). It provides:

### Core Capabilities

1. **QR-Based Ordering System** — Customers scan QR codes to browse menu and place orders
2. **Multi-tier User System** — Super Admin → Business Admin → Staff Members → Customers
3. **Payment Processing** — UPI, Cash, Card, Bank Transfer via Razorpay integration
4. **Order Management** — Full lifecycle: Pending → Confirmed → Preparing → Ready → Delivery/Completion
5. **Kitchen Display System (KDS)** — Real-time order preparation tracking
6. **Inventory Management** — Products, Categories, Pricing, Stock Tracking
7. **Reporting & Analytics** — Financial reports, sales analytics, stock reports, profit analysis
8. **Subscription Model** — Multi-tier plans with feature-based access control
9. **Return Management** — Customer returns and refund processing
10. **Print Integration** — Bluetooth, USB, WiFi printer support with local agent
11. **PWA Support** — Progressive Web App capabilities for mobile-like experience
12. **Push Notifications** — Real-time order and system notifications
13. **Role-Based Access Control** — Staff members with different roles (Manager, Kitchen, Waiter)

### Business Model

- **Multi-tenant SaaS** with per-business shops
- **Subscription-based revenue** with tiered plans (Free, Starter, Pro, Enterprise)
- **Feature-gating** at plan level
- **Usage limits** per subscription (storage, monthly orders, customers, invoices, etc.)

---

## Technology Stack

### Frontend (Client-Side)

| Technology | Version | Purpose |
|-----------|---------|---------|
| **Next.js** | 16.3.0 | Full-stack React framework with App Router |
| **React** | 19.2.4 | UI library with latest features |
| **TypeScript** | 5.x | Type safety |
| **Tailwind CSS** | 4.x | Utility-first CSS framework |
| **React Hook Form** | 7.81.0 | Form state management |
| **Zod** | 4.4.3 | Schema validation |
| **shadcn/ui** | Custom components | Headless UI component library |
| **Framer Motion** | 13.0.0 | Animation library for landing page |
| **Recharts** | 3.10.0 | Analytics charts |
| **Sonner** | 2.0.7 | Toast notifications |
| **Lucide React** | 1.24.0 | Icon library |
| **QRCode** | 1.5.4 | QR code generation |
| **jsbarcode** | 3.12.3 | Barcode generation |
| **jsPDF** | 4.2.1 | PDF generation for bills/invoices |
| **XLSX** | 0.18.5 | Excel export for reports |
| **Web Push** | 3.6.7 | Push notification client |
| **next-themes** | 0.4.6 | Dark/light theme management |
| **Cloudinary** | 2.10.0 | Image hosting and optimization |
| **jose** | 6.2.3 | JWT handling |
| **bcryptjs** | 3.0.3 | Password hashing |
| **nodemailer** | 6.10.1 | Email sending |
| **razorpay** | 2.9.8 | Payment gateway SDK |
| **@base-ui/react** | 1.6.0 | Base UI components |

### Backend (Server-Side)

| Technology | Version | Purpose |
|-----------|---------|---------|
| **Next.js API Routes** | 16.3.0 | RESTful API endpoints |
| **TypeScript** | 5.x | Type safety for backend |
| **Node.js** | LTS | JavaScript runtime |
| **Prisma** | 7.8.0 | ORM for database access |
| **@prisma/adapter-pg** | 7.8.0 | PostgreSQL adapter |
| **@prisma/adapter-mariadb** | 7.8.0 | MariaDB adapter |

### Database

| Technology | Version | Purpose |
|-----------|---------|---------|
| **PostgreSQL** | Latest | Primary production database |
| **MariaDB** | Optional alternative | Alternative database support |

### Infrastructure & DevOps

| Technology | Purpose |
|-----------|---------|
| **PM2** | Node.js process manager (ecosystem.config.cjs) |
| **ESLint** | Code linting |
| **Next.js Build** | Production build optimization |

### External Services

| Service | Integration | Purpose |
|---------|-----------|---------|
| **Razorpay** | SDK + Webhooks | Payment processing |
| **Cloudinary** | SDK | Image hosting |
| **Nodemailer** | SDK | Email delivery |
| **Web Push API** | Notification server | Push notifications |

---

## High-Level Architecture

```
┌────────────────────────────────────────────────────────────────────┐
│                        CLIENT LAYER                                │
├────────────────────────────────────────────────────────────────────┤
│  Browser/PWA                                                       │
│  ├─ Customer UI (QR Menu → Order → Payment)                        │
│  ├─ Admin Dashboard (Orders, Inventory, Reports)                   │
│  ├─ Kitchen Display System (KDS)                                   │
│  ├─ Staff Management UI                                            │
│  └─ Super Admin Portal (Businesses, Plans, Subscriptions)          │
└────────────────────────────────────────────────────────────────────┘
                            ↓↑ HTTP/HTTPS
┌────────────────────────────────────────────────────────────────────┐
│                    NEXT.JS 16 (FULL-STACK)                         │
├─────────────────────┬──────────────────────────────────────────────┤
│  FRONTEND (React)   │  BACKEND (Node.js API Routes)                │
│  ├─ Pages           │  ├─ /api/admin/*          (Admin endpoints)  │
│  ├─ Components      │  ├─ /api/customer/*       (Customer endpoints)│
│  ├─ Hooks           │  ├─ /api/super-admin/*    (Platform endpoints)│
│  ├─ Utilities       │  ├─ /api/agent/*          (Print agent)      │
│  └─ Layouts         │  ├─ /api/auth/*           (Authentication)   │
│                     │  └─ /api/webhooks/*       (Webhooks)         │
├─────────────────────┼──────────────────────────────────────────────┤
│  State & Forms      │  Services Layer                              │
│  ├─ React Hooks     │  ├─ Database Services                        │
│  ├─ React Hook Form │  ├─ Business Logic                           │
│  ├─ Zod Validation  │  ├─ Payment Processing                       │
│  └─ Local Storage   │  ├─ Email & Notifications                    │
│                     │  └─ File Upload & Processing                 │
└─────────────────────┴──────────────────────────────────────────────┘
                            ↓↑ SQL
┌────────────────────────────────────────────────────────────────────┐
│                      DATABASE LAYER                                │
├────────────────────────────────────────────────────────────────────┤
│  Prisma ORM                                                        │
│  ├─ PostgreSQL (Production)                                        │
│  └─ MariaDB (Alternative)                                          │
│                                                                    │
│  50+ Models:                                                       │
│  ├─ Core: Admin, Shop, Customer, StaffMember                       │
│  ├─ Content: Category, Product, Tax, Coupon                        │
│  ├─ Transactions: Order, OrderItem, Payment, Return, Purchase      │
│  ├─ Subscription: Subscription, Plan, Feature, PlanLimit           │
│  ├─ Hardware: PrinterProfile, PrintJob, PrintAgent                 │
│  ├─ Inventory: Expense, LossDamage, Stock                          │
│  └─ Other: Notification, Review, AuditLog, etc.                    │
└────────────────────────────────────────────────────────────────────┘
                            ↓↑ External APIs
┌────────────────────────────────────────────────────────────────────┐
│                   EXTERNAL INTEGRATIONS                            │
├────────────────────────────────────────────────────────────────────┤
│  ├─ Razorpay (Payment Gateway)                                     │
│  ├─ Cloudinary (Image CDN)                                         │
│  ├─ Nodemailer (Email Server)                                      │
│  ├─ Web Push Service (Notifications)                               │
│  └─ Local Print Agent (Printer Control)                            │
└────────────────────────────────────────────────────────────────────┘
```

---

## Project Directory Structure

```
Oowapp/
├── src/                                    # Source code
│   ├── app/                               # Next.js App Router
│   │   ├── login/                         # Public login page
│   │   ├── admin/                         # Admin dashboard routes
│   │   │   ├── login/                     # Admin login
│   │   │   ├── signup/                    # Admin signup & onboarding
│   │   │   ├── (dashboard)/               # Authenticated routes group
│   │   │   │   ├── orders/                # Order management
│   │   │   │   ├── products/              # Product management
│   │   │   │   ├── categories/            # Category management
│   │   │   │   ├── staff/                 # Staff management
│   │   │   │   ├── reports/               # Financial/operational reports
│   │   │   │   ├── settings/              # Business settings
│   │   │   │   ├── notifications/         # Notification center
│   │   │   │   ├── kitchen/               # Kitchen display
│   │   │   │   └── [many more pages]      # Other features
│   │   ├── super-admin/                   # Platform admin portal
│   │   │   ├── login/                     # Super admin login
│   │   │   └── (dashboard)/               # Businesses, plans, subscriptions
│   │   ├── order/[slug]/                  # Customer-facing ordering pages
│   │   │   ├── page.tsx                   # Menu browsing
│   │   │   ├── login/                     # Customer login
│   │   │   ├── signup/                    # Customer signup
│   │   │   ├── checkout/                  # Checkout flow
│   │   │   ├── orders/                    # Order history
│   │   │   ├── track/[orderId]/           # Order tracking
│   │   │   └── wallet/                    # Customer wallet
│   │   ├── kitchen/                       # Public kitchen display
│   │   ├── display/[token]/               # Restaurant display screen
│   │   ├── api/                           # API routes
│   │   │   ├── admin/                     # Admin API endpoints
│   │   │   │   ├── orders/                # Order API
│   │   │   │   ├── products/              # Product API
│   │   │   │   ├── subscription/          # Subscription management
│   │   │   │   ├── reports/               # Report generation
│   │   │   │   └── [many more]            # Other admin endpoints
│   │   │   ├── customer/                  # Customer API
│   │   │   ├── staff/                     # Staff API
│   │   │   ├── super-admin/               # Platform admin API
│   │   │   ├── agent/                     # Print agent API
│   │   │   ├── auth/                      # Authentication endpoints
│   │   │   ├── webhooks/                  # Razorpay webhooks
│   │   │   └── cron/                      # Scheduled tasks
│   │   ├── layout.tsx                     # Root layout
│   │   ├── manifest.ts                    # PWA manifest
│   │   ├── not-found.tsx                  # 404 page
│   │   └── global-error.tsx               # Error boundary
│   │
│   ├── components/                        # React components
│   │   ├── ui/                            # shadcn/ui base components
│   │   │   ├── button.tsx                 # Button component
│   │   │   ├── card.tsx                   # Card component
│   │   │   ├── input.tsx                  # Input component
│   │   │   ├── dialog.tsx                 # Modal dialog
│   │   │   ├── table.tsx                  # Data table
│   │   │   ├── tabs.tsx                   # Tab control
│   │   │   ├── accordion.tsx              # Accordion
│   │   │   └── [20+ more UI components]   # Other UI elements
│   │   │
│   │   ├── admin/                         # Admin-specific components
│   │   │   ├── admin-shell.tsx            # Admin layout wrapper
│   │   │   ├── dashboard/                 # Dashboard components
│   │   │   ├── orders/                    # Order management components
│   │   │   │   ├── order-card.tsx         # Order display card
│   │   │   │   ├── order-detail-page.tsx  # Order detail view
│   │   │   │   ├── order-payment-modal.tsx# Payment modal
│   │   │   │   └── [more order components]
│   │   │   ├── products-manager.tsx       # Product management
│   │   │   ├── categories-manager.tsx     # Category management
│   │   │   ├── kitchen-display.tsx        # KDS component
│   │   │   ├── reports/                   # Report components
│   │   │   │   ├── sales-report-view.tsx  # Sales report
│   │   │   │   ├── profit-report-view.tsx # Profit report
│   │   │   │   └── [more report views]
│   │   │   ├── settings/                  # Settings components
│   │   │   │   ├── business-info-form.tsx
│   │   │   │   ├── payment-settings-form.tsx
│   │   │   │   └── [more setting forms]
│   │   │   └── [many more admin components]
│   │   │
│   │   ├── customer/                      # Customer-facing components
│   │   │   ├── customer-menu.tsx          # Menu display
│   │   │   ├── product-card.tsx           # Product card
│   │   │   ├── order-tracker.tsx          # Order tracking
│   │   │   ├── payment-options.tsx        # Payment method selection
│   │   │   └── [more customer components]
│   │   │
│   │   ├── super-admin/                   # Super admin components
│   │   │   ├── sa-shell.tsx               # Super admin layout
│   │   │   ├── plan-manager.tsx           # Plan management
│   │   │   ├── feature-permissions-panel.tsx # Feature permissions UI
│   │   │   └── [more super admin components]
│   │   │
│   │   ├── landing/                       # Landing page components
│   │   │   ├── hero.tsx                   # Hero section
│   │   │   ├── features.tsx               # Features section
│   │   │   ├── benefits.tsx               # Benefits section
│   │   │   └── [more landing sections]
│   │   │
│   │   ├── printing/                      # Bill printing components
│   │   │   ├── bill-document.tsx          # Bill template
│   │   │   ├── print-preview-modal.tsx    # Print preview
│   │   │   └── templates/                 # Different print layouts
│   │   │       ├── thermal-receipt.tsx
│   │   │       ├── a4-style-1.tsx
│   │   │       └── [more templates]
│   │   │
│   │   ├── display/                       # Public display components
│   │   │   └── public-display-board.tsx   # Restaurant display screen
│   │   │
│   │   ├── shared/                        # Shared components
│   │   │   ├── empty-state.tsx            # Empty state UI
│   │   │   ├── confirm-dialog.tsx         # Confirmation modal
│   │   │   ├── pwa-register.tsx           # PWA registration
│   │   │   ├── print-button.tsx           # Print action button
│   │   │   ├── theme-toggle.tsx           # Dark/light theme toggle
│   │   │   └── [more shared components]
│   │   │
│   │   └── theme-provider.tsx             # Theme context provider
│   │
│   ├── lib/                               # Utility & service layer
│   │   ├── auth.ts                        # Auth token creation/verification
│   │   ├── session.ts                     # Session management (admin/super-admin)
│   │   ├── customer-session.ts            # Customer session management
│   │   ├── staff-session.ts               # Staff session management
│   │   ├── customer-auth.ts               # Customer authentication logic
│   │   ├── staff-auth.ts                  # Staff authentication logic
│   │   ├── agent-auth.ts                  # Print agent authentication
│   │   ├── db.ts                          # Prisma database connection
│   │   ├── db-provider.ts                 # Database provider selection
│   │   │
│   │   ├── hooks/                         # Custom React hooks
│   │   │   ├── use-cart.ts                # Shopping cart management
│   │   │   ├── use-order-events.ts        # Real-time order updates
│   │   │   ├── use-push-notifications.ts  # Push notification setup
│   │   │   ├── use-table-session.ts       # Table session management
│   │   │   └── use-bill-actions.ts        # Bill-related actions
│   │   │
│   │   ├── services/                      # Business logic services
│   │   │   ├── order-items.ts             # Order item operations
│   │   │   ├── order-payment-status.ts    # Payment status logic
│   │   │   ├── order-search.ts            # Order search/filtering
│   │   │   ├── product.ts                 # Product operations
│   │   │   ├── category.ts                # Category operations
│   │   │   ├── tax.ts                     # Tax calculation
│   │   │   ├── coupon.ts                  # Coupon validation
│   │   │   ├── customer-order-session.ts  # Customer order session
│   │   │   ├── pricing.ts                 # Pricing resolution
│   │   │   ├── pricing-resolver.ts        # Dynamic pricing logic
│   │   │   ├── party.ts                   # Supplier/customer management
│   │   │   ├── party-pricing.ts           # Party-level pricing
│   │   │   ├── purchase.ts                # Purchase orders
│   │   │   ├── expense.ts                 # Expense tracking
│   │   │   │
│   │   │   ├── subscription*.ts           # Subscription services
│   │   │   │   ├── subscription.ts        # Core subscription logic
│   │   │   │   ├── subscription-billing.ts
│   │   │   │   ├── subscription-checkout.ts
│   │   │   │   ├── subscription-autopay.ts
│   │   │   │   ├── subscription-coupon.ts
│   │   │   │   ├── subscription-limits.ts
│   │   │   │   ├── subscription-usage.ts
│   │   │   │   └── subscription-reminders.ts
│   │   │   │
│   │   │   ├── payment*.ts                # Payment services
│   │   │   │   ├── razorpay.ts            # Razorpay integration
│   │   │   │   ├── wallet.ts              # Customer wallet
│   │   │   │   └── refund-calculation.ts
│   │   │   │
│   │   │   ├── print*.ts                  # Printing services
│   │   │   │   ├── print-service.ts       # Print orchestration
│   │   │   │   ├── print-job.ts           # Print job management
│   │   │   │   ├── print-payload.ts       # Payload generation
│   │   │   │   ├── printer.ts             # Printer management
│   │   │   │   ├── print-agent.ts         # Print agent control
│   │   │   │   └── auto-print.ts          # Auto-print logic
│   │   │   │
│   │   │   ├── return*.ts                 # Return management
│   │   │   │   ├── return-request.ts
│   │   │   │   ├── return-eligibility.ts
│   │   │   │   ├── return-reservation.ts
│   │   │   │   └── return-search.ts
│   │   │   │
│   │   │   ├── report*.ts                 # Reporting services
│   │   │   │   ├── sales-report.ts
│   │   │   │   ├── profit-report.ts
│   │   │   │   ├── balance-sheet-report.ts
│   │   │   │   └── [many more reports]
│   │   │   │
│   │   │   ├── bill-number.ts             # Bill numbering
│   │   │   ├── purchase-number.ts         # Purchase order numbering
│   │   │   ├── notification.ts            # Notification system
│   │   │   ├── push.ts                    # Push notification service
│   │   │   ├── email.ts                   # Email sending
│   │   │   ├── email-otp.ts               # OTP delivery
│   │   │   ├── image-upload.ts            # Image upload handling
│   │   │   ├── menu-import.ts             # Menu import processing
│   │   │   ├── audit-log.ts               # Audit logging
│   │   │   ├── analytics.ts               # Order analytics
│   │   │   ├── business-analytics.ts      # Business-level analytics
│   │   │   ├── business-management.ts     # Multi-business management
│   │   │   ├── feature-permission.ts      # Feature access control
│   │   │   ├── item-settings.ts           # Item field customization
│   │   │   ├── loss-damage.ts             # Loss/damage tracking
│   │   │   ├── cashback-campaign.ts       # Cashback rewards
│   │   │   ├── referral.ts                # Referral program
│   │   │   ├── review.ts                  # Product reviews
│   │   │   ├── prep-time.ts               # Prep time estimation
│   │   │   └── [many more services]
│   │   │
│   │   ├── printing/                      # Printer integration layer
│   │   │   ├── print-service.ts           # Orchestration
│   │   │   ├── escpos.ts                  # ESC/POS command generation
│   │   │   ├── receipt-lines.ts           # Receipt formatting
│   │   │   ├── agent-client.ts            # Communication with print agent
│   │   │   ├── bridge-token-store.ts      # Bridge token management
│   │   │   ├── capability.ts              # Printer capability detection
│   │   │   └── adapters/                  # Printer connection adapters
│   │   │       ├── types.ts               # Adapter interfaces
│   │   │       ├── bluetooth.ts           # Bluetooth adapter
│   │   │       ├── usb.ts                 # USB adapter
│   │   │       ├── wifi.ts                # WiFi adapter
│   │   │       ├── bridge.ts              # Bridge adapter
│   │   │       ├── rawbt.ts               # Raw Bluetooth adapter
│   │   │       └── system-print.ts        # System print adapter
│   │   │
│   │   ├── utils/                         # Utility functions
│   │   │   ├── currency.ts                # Currency formatting
│   │   │   ├── date.ts                    # Date utilities
│   │   │   ├── date-range.ts              # Date range handling
│   │   │   ├── relative-time.ts           # Relative time display
│   │   │   ├── local-store.ts             # LocalStorage utilities
│   │   │   ├── slugify.ts                 # URL slug generation
│   │   │   ├── safe-url.ts                # URL validation
│   │   │   ├── bill-figures.ts            # Bill calculation
│   │   │   ├── cash-bank-bucket.ts        # Cash/bank account grouping
│   │   │   ├── report-columns.ts          # Report column definitions
│   │   │   ├── report-export.ts           # Report export utilities
│   │   │   ├── report-pdf.ts              # Report PDF generation
│   │   │   ├── invoice-pdf.ts             # Invoice PDF generation
│   │   │   ├── subscription-invoice-pdf.ts# Subscription invoice PDF
│   │   │   ├── upi.ts                     # UPI utilities
│   │   │   ├── chime.ts                   # Audio notification
│   │   │   └── sample-bill-data.ts        # Test bill data
│   │   │
│   │   ├── validation/                    # Zod validation schemas
│   │   │   ├── auth.ts                    # Auth validation
│   │   │   ├── customer-auth.ts           # Customer auth validation
│   │   │   ├── product.ts                 # Product validation
│   │   │   ├── category.ts                # Category validation
│   │   │   ├── tax.ts                     # Tax validation
│   │   │   ├── coupon.ts                  # Coupon validation
│   │   │   ├── checkout.ts                # Checkout validation
│   │   │   ├── subscription*.ts           # Subscription validation schemas
│   │   │   ├── plan.ts                    # Plan validation
│   │   │   ├── printer.ts                 # Printer validation
│   │   │   ├── print-agent.ts             # Print agent validation
│   │   │   ├── notification.ts            # Notification validation
│   │   │   ├── expense.ts                 # Expense validation
│   │   │   ├── party.ts                   # Party validation
│   │   │   ├── party-pricing.ts           # Party pricing validation
│   │   │   ├── purchase.ts                # Purchase validation
│   │   │   ├── review.ts                  # Review validation
│   │   │   ├── onboarding.ts              # Onboarding validation
│   │   │   ├── business.ts                # Business validation
│   │   │   └── [more validation schemas]
│   │   │
│   │   ├── types/                         # TypeScript type definitions
│   │   │   ├── customer.ts                # Customer types
│   │   │   ├── print.ts                   # Printer types
│   │   │   ├── manual-order.tsx           # Manual order types
│   │   │   └── next-route-stubs.d.ts      # Next.js route types
│   │   │
│   │   ├── server/                        # Server-only utilities
│   │   │   └── order-events.ts            # Server-sent events setup
│   │   │
│   │   ├── currency.ts                    # Currency definitions
│   │   ├── business-types.ts              # Business type enums
│   │   ├── order-status.ts                # Order status enums
│   │   ├── return-status.ts               # Return status enums
│   │   ├── loss-damage-status.ts          # Loss/damage status enums
│   │   ├── printer-status.ts              # Printer status enums
│   │   ├── display-types.ts               # Display type definitions
│   │   ├── order-history-storage.ts       # Order history LocalStorage
│   │   ├── link-guest-orders.ts           # Guest order linking
│   │   ├── feature-flags.ts               # Feature flag system
│   │   ├── rate-limit.ts                  # Rate limiting
│   │   ├── referral-attribution.ts        # Referral tracking
│   │   ├── reports-catalog.ts             # Report definitions
│   │   ├── plans-features-catalog.ts      # Subscription plan definitions
│   │   ├── shop-actor.ts                  # Shop authorization context
│   │   ├── api-client.ts                  # Frontend API client
│   │   ├── api-utils.ts                   # API utilities
│   │   ├── utils.ts                       # General utilities
│   │   └── serialize.ts                   # Data serialization
│   │
│   ├── generated/                         # Prisma generated code
│   │   └── prisma/                        # Prisma client & types
│   │       ├── client.ts                  # Prisma client
│   │       ├── models/                    # Type-safe models
│   │       └── [generated files]
│   │
│   ├── instrumentation.ts                 # App instrumentation
│   └── proxy.ts                           # Proxy utilities
│
├── prisma/                                # Database configuration
│   ├── schema.prisma                      # Prisma data model (50+ models)
│   └── migrations/                        # Database migrations
│       └── 20260731000000_add_payment_system/
│
├── public/                                # Static assets
│   ├── sw.js                              # Service worker
│   └── [other static files]
│
├── scripts/                               # Build & utility scripts
│   ├── select-db-provider.mjs             # Database provider selection
│   ├── clear-database.mjs                 # Database reset
│   ├── seed-super-admin.ts                # Super admin seeding
│   ├── seed-plans-features.ts             # Subscription data seeding
│   ├── grandfather-existing-shop-features.ts # Feature grandfathering
│   └── backfill-order-parties.ts          # Data backfill
│
├── print-agent/                           # Local print agent
│   └── index.mjs                          # Print agent server
│
├── bridge/                                # External system bridge
│   └── server.mjs                         # Bridge server
│
├── .claude/                               # Claude Code configuration
│   └── [configuration files]
│
├── .vscode/                               # VS Code settings
│   └── [editor configuration]
│
├── Configuration Files
├── package.json                           # Dependencies & scripts
├── package-lock.json                      # Dependency lock
├── tsconfig.json                          # TypeScript config
├── next.config.ts                         # Next.js config
├── prisma.config.ts                       # Prisma config
├── components.json                        # shadcn/ui config
├── postcss.config.mjs                     # PostCSS config
├── eslint.config.mjs                      # ESLint config
├── ecosystem.config.cjs                   # PM2 config
├── .env                                   # Environment variables (not in repo)
├── .env.example                           # Environment template
├── .gitignore                             # Git ignore rules
│
└── Documentation Files
├── README.md                              # Project readme
├── CLAUDE.md                              # Claude instructions
├── AGENTS.md                              # Next.js agent information
├── DEPLOYMENT.md                          # Deployment guide
├── SAAS_ARCHITECTURE.md                   # SaaS architecture docs
├── SUBSCRIPTION_POS_ARCHITECTURE.md       # Architecture documentation
└── Docs/
    └── INFRASTRUCTURE.md                  # This file
```

---

## Frontend Architecture

### Page Structure

The frontend is organized hierarchically by user role and feature:

#### 1. **Public Pages** (`src/app/`)
- `page.tsx` — Landing page
- `login/page.tsx` — Public login (redirects to admin or super-admin based on role)
- `verify-email/page.tsx` — Email verification

#### 2. **Customer Pages** (`src/app/order/[slug]/`)
- `page.tsx` — Menu browsing
- `login/page.tsx` — Customer login
- `signup/page.tsx` — Customer signup/registration
- `orders/page.tsx` — Order history
- `track/[orderId]/page.tsx` — Order tracking
- `wallet/page.tsx` — Wallet & rewards
- `refer/page.tsx` — Referral program
- `reviews/page.tsx` — Product reviews
- `bill/page.tsx` — Bill viewing

#### 3. **Admin Pages** (`src/app/admin/`)
- `login/page.tsx` — Admin login
- `signup/page.tsx` — Admin signup
- `onboarding/page.tsx` — Initial setup wizard
- **Main Dashboard** (`admin/(dashboard)/`) — Authenticated routes:
  - Orders Management:
    - `orders/page.tsx` — Order list
    - `orders/[id]/page.tsx` — Order details
    - `orders/[id]/barcodes/page.tsx` — Print barcodes
    - `orders/create/page.tsx` — Manual order creation
  
  - Inventory:
    - `products/page.tsx` — Product catalog
    - `categories/page.tsx` — Category management
    - `taxes/page.tsx` — Tax configuration
  
  - Transactions:
    - `parties/page.tsx` — Suppliers/customers
    - `purchases/page.tsx` — Purchase orders
    - `expenses/page.tsx` — Expense tracking
  
  - Operations:
    - `staff/page.tsx` — Staff management
    - `kitchen/page.tsx` — Kitchen display
    - `tables/page.tsx` — Table management (restaurant mode)
    - `returns/page.tsx` — Return management
  
  - Reports:
    - `reports/page.tsx` — Report home
    - `reports/sales/page.tsx` — Sales report
    - `reports/profit/page.tsx` — Profit report
    - `reports/balance-sheet/page.tsx` — Balance sheet
    - `reports/cash-bank/page.tsx` — Cash/bank reports
    - `reports/stock/page.tsx` — Stock report
    - `reports/[many more reports]`
  
  - Configuration:
    - `settings/page.tsx` — Business settings
    - `notifications/page.tsx` — Notification center
    - `subscription/page.tsx` — Subscription management
    - `qr/page.tsx` — QR code generation
    - `menu-import/page.tsx` — Menu import
    - `display/page.tsx` — Display settings

#### 4. **Super Admin Pages** (`src/app/super-admin/`)
- `login/page.tsx` — Super admin login
- **Dashboard** (`super-admin/(dashboard)/`):
  - `page.tsx` — Overview
  - `businesses/page.tsx` — Business management
  - `businesses/[id]/page.tsx` — Business details
  - `plans/page.tsx` — Subscription plans
  - `subscriptions/page.tsx` — Active subscriptions
  - `billing/page.tsx` — Billing & revenue

#### 5. **Staff Pages** (`src/app/staff/`)
- `login/page.tsx` — Staff login
- `orders/page.tsx` — Order list (waiter/kitchen view)

#### 6. **Public Displays** (`src/app/display/[token]/`)
- `page.tsx` — Restaurant display screen
- `kitchen/page.tsx` — Kitchen display

### Component Architecture

```
Components/
├── UI Components (shadcn/ui base)
│   └── 25+ pre-built components (button, card, input, etc.)
│
├── Admin Components
│   ├── Dashboard components
│   ├── Order management (cards, modals, lists)
│   ├── Product/Category management
│   ├── Report components (charts, tables, exports)
│   ├── Settings forms (business, payment, printer)
│   ├── Kitchen display
│   ├── Loss/damage management
│   └── ~200+ admin-specific components
│
├── Customer Components
│   ├── Menu display
│   ├── Product cards with images
│   ├── Shopping cart
│   ├── Payment options
│   ├── Order tracking
│   ├── Reviews & ratings
│   └── ~30+ customer-facing components
│
├── Super Admin Components
│   ├── Plan manager
│   ├── Feature permissions panel
│   ├── Business switcher
│   └── Subscription manager
│
├── Shared Components
│   ├── Empty states
│   ├── Dialogs & modals
│   ├── Form elements
│   ├── PWA register
│   ├── Print functionality
│   └── Theme controls
│
├── Landing Components
│   ├── Hero section
│   ├── Feature showcase
│   ├── Testimonials
│   ├── FAQ
│   └── Call-to-action
│
└── Printing Components
    ├── Bill template
    ├── Print preview
    └── Layout variations (thermal, A4, etc.)
```

### State Management

- **React Hooks** for component state
- **React Hook Form** for form state management
- **Zod** for client-side validation
- **LocalStorage** via `local-store.ts` for persistent client state
- **Context API** for theme (via `next-themes`)

### Styling

- **Tailwind CSS v4** for utility-first styling
- **CSS Modules** support in Next.js
- **Dynamic theming** with `next-themes` (light/dark mode)
- **CVA (Class Variance Authority)** for component variants
- **Global styles** in `app/globals.css`

---

## Backend Architecture

### API Route Organization

The backend is organized by domain and user role:

```
API Routes:
├── /api/admin/              # Business admin endpoints
│   ├── orders/              # Order CRUD and status
│   ├── products/            # Product catalog
│   ├── categories/          # Category management
│   ├── taxes/               # Tax rules
│   ├── coupons/             # Coupon management
│   ├── staff/               # Staff member management
│   ├── parties/             # Supplier/customer management
│   ├── purchases/           # Purchase order management
│   ├── expenses/            # Expense tracking
│   ├── returns/             # Return request handling
│   ├── loss-damage/         # Loss/damage tracking
│   ├── reports/             # Report generation (sales, profit, etc.)
│   ├── displays/            # Display screen settings
│   ├── printers/            # Printer management
│   ├── print-jobs/          # Print job control
│   ├── notifications/       # Notification management
│   ├── push/                # Push notification setup
│   ├── subscription/        # Subscription management
│   │   ├── checkout/        # Subscription checkout
│   │   ├── autopay/         # Auto-pay setup
│   │   ├── invoices/        # Invoice generation
│   │   └── usage/           # Usage tracking
│   ├── business/            # Business profile
│   ├── businesses/          # Multi-business management
│   ├── onboarding/          # Initial setup
│   ├── menu-import/         # Menu import processing
│   ├── customer-accounts/   # Customer wallet
│   ├── cashback-campaigns/  # Cashback program
│   ├── referral-config/     # Referral settings
│   ├── item-settings/       # Item field customization
│   ├── analytics/           # Order analytics
│   └── switch-business/     # Multi-business switching
│
├── /api/customer/           # Customer endpoints
│   ├── auth/                # Customer authentication
│   ├── orders/              # Order placement
│   ├── returns/             # Return requests
│   ├── wallet/              # Wallet operations
│   ├── referral/            # Referral tracking
│   └── upload/              # File upload (evidence photos)
│
├── /api/staff/              # Staff endpoints
│   ├── auth/                # Staff authentication
│   └── orders/              # Order view/management
│
├── /api/super-admin/        # Platform admin endpoints
│   ├── auth/                # Super admin authentication
│   ├── businesses/          # Business management
│   │   └── [id]/            # Business-specific operations
│   ├── plans/               # Plan management
│   │   └── [id]/            # Plan details & features
│   ├── features/            # Feature definitions
│   ├── subscription-coupons/# Platform coupons
│   ├── subscription-tax/    # Tax rules for subscriptions
│   ├── subscription-transactions/ # Payment history
│   └── overview/            # Platform analytics
│
├── /api/agent/              # Print agent endpoints
│   ├── register/            # Agent registration
│   ├── heartbeat/           # Agent health check
│   ├── jobs/                # Print job queue
│   │   ├── [id]/claim/      # Claim job
│   │   ├── [id]/complete/   # Mark complete
│   │   └── [id]/fail/       # Mark failed
│   ├── jobs/stream/         # Streaming job updates
│   └── printers/            # Available printers
│
├── /api/auth/               # Shared auth endpoints
│   ├── send-login-otp/      # Send OTP via email
│   ├── verify-login-otp/    # Verify OTP
│   ├── verify-email/        # Email verification
│   ├── signup/              # Signup
│   ├── complete-registration/ # Complete registration
│   ├── logout/              # Logout
│   ├── resend-otp/          # Resend OTP
│   └── clear-session/       # Clear session
│
├── /api/orders/             # Public order endpoints
│   ├── [id]/                # Order status
│   └── [id]/stream/         # Streaming order updates
│
├── /api/display/            # Display screen endpoints
│   ├── [token]/             # Display settings
│   ├── [token]/orders/[orderId]/ # Order for display
│   └── [token]/stream/      # Streaming updates
│
├── /api/table-sessions/     # Table session endpoints
│   ├── [id]/                # Session management
│   └── [id]/stream/         # Session updates
│
├── /api/reviews/            # Review endpoints
│   ├── [id]/                # Review detail
│   └── route.ts             # Create review
│
├── /api/coupons/            # Public coupon validation
│   └── validate/
│
├── /api/cashback/           # Public cashback validation
│   └── validate/
│
├── /api/subscription/       # Public subscription endpoints
│   └── plans/               # Available plans
│
├── /api/upload/             # Public file upload
│
├── /api/webhooks/           # External webhooks
│   └── razorpay/            # Razorpay payment events
│
└── /api/cron/               # Scheduled tasks
    └── subscription-reminders/ # Reminder emails
```

### Request/Response Flow

```
Client Request
    ↓
Next.js Router
    ↓
Route Handler (src/app/api/[path]/route.ts)
    ↓
Session Verification (getAdminSession, requireAdminSession, etc.)
    ↓
Input Validation (Zod schemas)
    ↓
Authorization Check (shop actor, role-based, feature flags)
    ↓
Service Layer (business logic in src/lib/services/*)
    ↓
Database Operations (Prisma)
    ↓
Error Handling (try/catch with proper HTTP status codes)
    ↓
Response (JSON)
    ↓
Client
```

### Error Handling

- **UnauthorizedError** — 401 (not authenticated)
- **ForbiddenError** — 403 (authenticated but unauthorized)
- **SubscriptionExpiredError** — 403 (subscription required)
- **Validation errors** — 400 (bad request)
- **Database errors** — 500 (server error) with retry on transient failures
- **Service errors** — appropriate HTTP status with descriptive messages

---

## Database Architecture

### Database Models (50+ models)

#### Core Models
- **Admin** — Business owner account
- **Shop** — Individual business instance
- **Customer** — Customer account (optional, per shop)
- **StaffMember** — Staff with roles (Manager, Kitchen, Waiter)
- **SuperAdmin** — Platform administrator

#### Content Models
- **Category** — Product category
- **Product** — Menu item/product
- **Tax** — Tax rules (percentage or fixed)
- **Coupon** — Discount codes
- **CouponCategory**, **CouponProduct** — Coupon associations

#### Transaction Models
- **Order** — Customer order with status tracking
- **OrderItem** — Individual items in an order
- **OrderStatusEvent** — Order state change log
- **Payment** — Payment records
- **PaymentRecord** — Detailed payment entries
- **PaymentAllocation** — Payment distribution to parties
- **WalletTransaction** — Customer wallet balance changes

#### Return & Refund Models
- **ReturnRequest** — Customer return request
- **ReturnItem** — Individual returned item
- **ReturnStatusEvent** — Return state changes
- **ReturnEvidencePhoto** — Return evidence images

#### Inventory Models
- **Purchase** — Purchase orders from suppliers
- **PurchaseItem** — Individual purchase line items
- **Party** — Supplier/customer for wholesale
- **PartyPayment** — Payments to parties
- **PartyProductPrice** — Party-specific pricing
- **LossDamageRecord** — Stock loss/damage records
- **Expense** — Business expenses
- **MenuImage** — Product images

#### Subscription & Billing Models
- **Subscription** — Shop subscription to plans
- **Plan** — Subscription plan definition
- **Feature** — Feature capability
- **PlanFeature** — Features included in plan
- **PlanLimit** — Numeric usage limits (storage, orders, etc.)
- **BusinessFeaturePermission** — Per-shop feature overrides
- **SubscriptionCoupon** — Coupon for subscriptions
- **SubscriptionUsageRecord** — Usage tracking against limits
- **SubscriptionTermsAcceptance** — Terms acceptance log
- **SubscriptionAutoPayMandate** — Auto-pay setup
- **SubscriptionTransaction** — Payment records

#### Printing & Hardware Models
- **PrinterProfile** — Printer configuration
- **PrintJob** — Individual print jobs
- **PrintAgent** — Local print agent registration
- **PrintAgentPairingCode** — Pairing code for agents
- **KitchenTicket** — Kitchen display ticket
- **KotItem** — Item on kitchen ticket

#### Order Fulfillment Models
- **TableSession** — Dine-in table order session
- **TableState** — Manual table state (reserved/cleaning)
- **Display** — Restaurant display screen

#### Notifications & Interaction Models
- **Notification** — In-app notifications
- **Review** — Product/order reviews
- **PushSubscription** — Push notification subscriptions
- **Referral** — Referral tracking
- **ReferralProgramConfig** — Referral settings
- **CashbackCampaign** — Cashback program
- **CashbackRedemption** — Cashback usage

#### Support Models
- **EmailVerification** — Email OTP for verification
- **MenuImport** — Menu import history
- **AuditLog** — Action audit trail
- **ItemSettings** — Customizable item fields
- **PlatformSettings** — System-wide settings

### Database Enums

**Status Enums:**
- `OrderStatus` — PENDING, CONFIRMED, PREPARING, READY, OUT_FOR_DELIVERY, DELIVERED, COMPLETED, CANCELLED
- `PaymentStatus` — PENDING, PARTIALLY_PAID, PAID, REFUNDED
- `ReturnStatus` — RETURN_REQUESTED, RETURN_APPROVED, RETURN_REJECTED, ITEM_RETURNED, REFUND_PENDING, REFUND_PROCESSING, REFUNDED, REFUND_FAILED, CANCELLED
- `PrintJobStatus` — PENDING, PRINTING, COMPLETED, FAILED, RETRYING, CANCELLED
- `SubscriptionStatus` — TRIAL, ACTIVE, EXPIRED, SUSPENDED, CANCELLED
- `ShopStatus` — ACTIVE, SUSPENDED, INACTIVE, DELETED

**Type Enums:**
- `BusinessType` — RESTAURANT, CAFE, BAKERY, GROCERY, MEDICAL, ELECTRONICS, CLOTHING, STORE, OTHER
- `FoodType` — VEG, NON_VEG, EGG, NA
- `StaffRole` — MANAGER, KITCHEN, WAITER
- `PartyType` — CUSTOMER, SUPPLIER
- `PaymentMethod` — CASH, UPI, CARD, BANK_TRANSFER, OTHER
- `PrintFormat` — THERMAL_58, THERMAL_80, A4_STYLE_1-4, A3

---

## Database Connection & Configuration Flow

### Database Provider Selection

**File:** `src/lib/db-provider.ts` and `src/lib/db.ts`

```typescript
// Environment-based provider selection
DATABASE_URL=postgresql://user:pass@host/db  → PostgreSQL (default)
DATABASE_URL=mysql://user:pass@host/db       → MariaDB

// At connection time:
1. Read DATABASE_URL from environment
2. Detect scheme (postgres:// vs mysql://)
3. Create appropriate Prisma adapter:
   - PostgreSQL: PrismaPg with connection pooling (10 max connections)
   - MariaDB: PrismaMariaDb
4. Configure connection options:
   - PostgreSQL: 20s idle timeout, 30s connection timeout
   - MariaDB: Default configuration
5. Apply retry wrapper for transient failures
```

### Connection Pooling

- **PostgreSQL**: 10 connection limit with 20s idle timeout
- **Idle connections** dropped to prevent NAT timeout issues
- **Connection timeout**: 30 seconds for WAN latency tolerance
- **Automatic retry** on `Connection terminated` / `ECONNRESET`

### Prisma Client Instantiation

```typescript
// Global singleton pattern
const db = globalForPrisma.prisma ?? createPrismaClient()

// In development, cached globally to avoid hot-reload recreation
if (NODE_ENV !== 'production') {
  globalForPrisma.prisma = db
}
```

---

## API Architecture

### API Endpoint Patterns

Each route handler follows a standard pattern:

```typescript
// src/app/api/[resource]/route.ts

import { requireAdminSession } from "@/lib/session"
import { shopSchema } from "@/lib/validation/shop"
import { getShop, updateShop } from "@/lib/services/shop"

// GET — Retrieve resource(s)
export async function GET(req: Request, { params }: Props) {
  const session = await requireAdminSession()
  const data = await getShop(session.shopId)
  return Response.json(data)
}

// POST — Create resource
export async function POST(req: Request) {
  const session = await requireAdminSession({ requireActiveSubscription: true })
  const body = await req.json()
  
  // Validation
  const validated = shopSchema.parse(body)
  
  // Business logic
  const result = await createShop(session.adminId, validated)
  
  return Response.json(result, { status: 201 })
}

// PATCH — Update resource
export async function PATCH(req: Request, { params }: Props) {
  const session = await requireAdminSession({ requireActiveSubscription: true })
  const body = await req.json()
  
  const updated = await updateShop(params.id, body)
  return Response.json(updated)
}

// DELETE — Delete resource
export async function DELETE(req: Request, { params }: Props) {
  const session = await requireAdminSession({ requireActiveSubscription: true })
  
  await deleteShop(params.id)
  return new Response(null, { status: 204 })
}
```

### Error Response Format

```json
{
  "error": "Error message",
  "code": "ERROR_CODE",
  "details": { /* optional detailed info */ }
}
```

### Pagination

Implemented in list endpoints with standard query params:
- `?limit=20&offset=0` or `?page=1&pageSize=20`

### Real-time Updates

**Streaming endpoints** (`/stream` routes) use Server-Sent Events (SSE):
- `/api/admin/orders/stream` — Real-time order updates
- `/api/display/[token]/stream` — Display screen updates
- `/api/table-sessions/[id]/stream` — Table session updates
- `/api/agent/jobs/stream` — Print job queue updates

---

## Authentication & Authorization Flow

### Admin Authentication

```
1. Admin visits /admin/login
   ↓
2. Enters email or phone + password (legacy)
3. OR system sends OTP via email (new)
   ↓
4. API: POST /api/auth/send-login-otp
   ├─ Validate email
   ├─ Generate & hash OTP
   ├─ Send email via Nodemailer
   └─ Return success
   ↓
5. Admin verifies OTP
6. API: POST /api/auth/verify-login-otp
   ├─ Validate OTP hash
   ├─ Create JWT token (signed with ADMIN_SESSION_SECRET)
   ├─ Set SESSION_COOKIE (HTTP-only)
   └─ Return redirect URL
   ↓
7. Browser redirected to /admin dashboard
8. Session cookie automatically sent with requests
   ↓
9. Protected routes check: getAdminSession()
   ├─ Read SESSION_COOKIE
   ├─ Verify JWT signature
   ├─ Return SessionPayload | null
   └─ Check subscription if required (requireActiveSubscription: true)
   ↓
10. Access granted or error (401 Unauthorized)
```

### Super Admin Authentication

```
Similar to admin, but:
├─ Uses SA_SESSION_COOKIE instead of SESSION_COOKIE
├─ Requires SuperAdmin record in database
├─ Has platform-wide access (not shop-scoped)
└─ Routes: /api/super-admin/auth/*
```

### Customer Authentication

```
1. Customer scans QR → arrives at /order/[slug]
2. Customer clicks "Login" or "Signup"
   ↓
3. API: POST /api/customer/auth/signup
   ├─ Email (optional), phone (optional), name
   ├─ Create Customer record
   └─ Return success
   ↓
4. API: POST /api/customer/auth/login
   ├─ Verify email/phone
   ├─ Create JWT (CUSTOMER_SESSION_SECRET)
   ├─ Set CUSTOMER_SESSION_COOKIE
   └─ Return success
   ↓
5. Session persists across browser sessions
```

### Staff Authentication

```
Similar to customer auth, but:
├─ Requires StaffMember record
├─ Has role-based permissions (Manager/Kitchen/Waiter)
└─ Routes: /api/staff/auth/*
```

### Authorization Checks

**Role-Based Access Control:**

```typescript
// In services/middleware:

// Admin must own the shop
if (session.shopId !== order.shopId) {
  throw new ForbiddenError("Not your shop")
}

// Staff must have permission for action
if (staffMember.role !== "MANAGER" && action === "DELETE_PRODUCT") {
  throw new ForbiddenError("Insufficient permissions")
}

// Subscription feature gate
if (!hasFeature(shop, "advanced_reports")) {
  throw new ForbiddenError("Feature not available in your plan")
}

// Usage limit enforcement
if (usedOrders >= subscriptionLimit.monthlyOrders) {
  throw new ForbiddenError("Monthly order limit reached")
}
```

**Feature Flags:**
- Stored in `Feature` model (platform-wide)
- Assigned to `Plan` via `PlanFeature`
- Overridden per-shop via `BusinessFeaturePermission`
- Checked via `hasFeature()` service

---

## Application Execution Flow

### App Startup

```
1. Next.js build/start
   ↓
2. Load environment (.env)
3. Prisma connects to database
4. next.config.ts applied
   ├─ Image optimization (Cloudinary)
   ├─ Security headers
   └─ Cache policies
   ↓
4. Root layout (src/app/layout.tsx)
   ├─ Theme provider setup
   ├─ Tooltip provider
   ├─ Subscription gate provider
   ├─ Toast notifications (Sonner)
   └─ PWA register
   ↓
5. Ready to serve requests
```

### Customer Order Flow

```
1. Customer scans QR code → /order/[slug]
   ↓
2. Browser checks customer session
   ├─ If logged in: show menu + profile
   └─ If guest: show menu + login prompt
   ↓
3. Browse menu (fetch from /api/orders/[slug] → products by category)
4. Add items to cart (LocalStorage via use-cart hook)
   ↓
5. Proceed to checkout (/order/[slug]/checkout)
   ├─ Enter delivery details (name, phone, table number, etc.)
   ├─ Select payment method (UPI/Cash/Card/Bank Transfer)
   └─ Review bill
   ↓
6. Submit order
   ├─ POST /api/customer/orders
   ├─ Validate cart items & pricing
   ├─ Create Order record
   ├─ Create OrderItems
   ├─ Send notification to admin
   ├─ Trigger auto-print if enabled
   └─ Return order ID
   ↓
7. Payment flow depends on method:
   
   a) UPI Payment:
      ├─ Generate UPI string with bill details
      ├─ Customer opens UPI app
      ├─ Completes payment
      ├─ App receives callback
      └─ Update Order.paymentStatus
   
   b) Cash/On-Delivery:
      ├─ Order created with paymentStatus: PENDING
      ├─ Admin marks paid when collected
   
   c) Card/Razorpay:
      ├─ POST /api/subscription/checkout (if business has gateway)
      ├─ Create Razorpay order
      ├─ Customer completes payment
      ├─ Razorpay webhook: POST /api/webhooks/razorpay
      ├─ Update Order.paymentStatus
   ↓
8. Admin views order
   ├─ GET /api/admin/orders stream
   ├─ Receives real-time updates
   ├─ Marks status: CONFIRMED → PREPARING → READY → DELIVERED
   ├─ Prints bill/receipt automatically or on demand
   ↓
9. Customer tracks order
   ├─ GET /api/orders/[id]/stream
   ├─ Receives real-time status updates
   └─ Can view bill, request return, rate, etc.
```

### Admin Dashboard Flow

```
1. Admin logs in → /admin/login
   ├─ Email + OTP verification
   ├─ Session cookie set
   └─ Redirects to /admin
   ↓
2. Dashboard loads (/admin/(dashboard)/page.tsx)
   ├─ Fetches shop profile
   ├─ Loads order statistics
   ├─ Shows active orders stream
   ├─ Displays revenue chart
   └─ Shows live table stats (if restaurant)
   ↓
3. Admin manages orders
   ├─ Click order → see details
   ├─ Update status (PENDING → CONFIRMED → PREPARING → READY)
   ├─ Assign to staff member (if multi-staff)
   ├─ Print bill/kitchen ticket
   ├─ Mark payment received
   └─ Handle returns
   ↓
4. Admin manages inventory
   ├─ Create/edit products
   ├─ Set pricing
   ├─ Configure taxes
   ├─ Set up coupons
   ├─ Import menu (from photo/PDF/Excel)
   └─ Track stock
   ↓
5. Admin views reports
   ├─ Select report type (Sales, Profit, Stock, etc.)
   ├─ Apply filters (date range, category, etc.)
   ├─ View charts & tables
   ├─ Export to PDF/Excel
   └─ Save as report template
   ↓
6. Admin manages subscription
   ├─ View current plan
   ├─ Check usage vs limits
   ├─ Upgrade/downgrade plan
   ├─ Setup auto-pay (Razorpay)
   └─ View invoices
```

### Kitchen Display Flow

```
1. Kitchen staff opens /admin/kitchen or public display
   ↓
2. Receives real-time order stream
   ├─ New order appears as card
   ├─ Shows items to prepare
   ├─ Shows estimated prep time
   └─ Displays table number / customer name
   ↓
3. Mark items ready
   ├─ Click "Ready" on item
   ├─ System updates Order.preparedItems
   ├─ Sends notification to customer
   ├─ Updates display for other staff
   ↓
4. Order complete
   ├─ Click "Order Ready"
   ├─ Updates Order.status → READY
   ├─ Waiter notified
   └─ Order moves to pickup area
```

---

## External Services & Integrations

### Razorpay Payment Gateway

**Purpose:** Customer payment processing, subscription billing

**Integration Points:**
- `src/lib/services/razorpay.ts` — Razorpay API wrapper
- `src/app/api/webhooks/razorpay/route.ts` — Webhook handler

**Flows:**
1. **Customer Payment (Order):**
   - Create Razorpay order via SDK
   - Customer enters card/UPI details
   - Razorpay webhook confirms payment
   - Order.paymentStatus updated

2. **Subscription Payment:**
   - Monthly/annual billing on schedule
   - Webhook: POST /api/webhooks/razorpay
   - Update Subscription, create SubscriptionTransaction
   - Send invoice email

3. **Auto-Pay Setup:**
   - Create Razorpay mandate for recurring billing
   - Stored in `SubscriptionAutoPayMandate`
   - Monthly auto-debit on schedule

**Credential Storage:**
- API key/secret in environment variables
- Webhook signature verification via `razorpay.verifySignature()`
- No sensitive data logged

### Cloudinary Image CDN

**Purpose:** Product image hosting, optimization, transformations

**Integration Points:**
- `src/lib/services/image-upload.ts` — Upload handler
- `src/components/admin/product-image-manager.tsx` — Image picker
- `next.config.ts` — Image optimization

**Flows:**
1. Admin uploads image
2. API: POST `/api/admin/menu-images`
   - Upload to Cloudinary
   - Get CDN URL
   - Store `MenuImage.url`
3. Frontend renders via `next/image`
   - Automatic optimization
   - Responsive sizing

**URL Format:** `https://res.cloudinary.com/[account]/image/upload/[transformations]/[image-id]`

### Nodemailer Email Service

**Purpose:** Email delivery (OTP, notifications, invoices)

**Integration Points:**
- `src/lib/services/email.ts` — Email sending
- `src/lib/services/email-otp.ts` — OTP generation & sending
- `src/lib/services/email-templates.ts` — Email templates

**Emails Sent:**
1. Login OTP (3-minute expiry)
2. Email verification OTP
3. Password reset link
4. Order confirmation
5. Payment received notification
6. Subscription renewal notice
7. Subscription expiring warning
8. Invoice (subscription, manual order)

**Configuration:**
- SMTP credentials in `.env`
- HTML templates in `email-templates.ts`
- Nodemailer configuration in `email.ts`

### Web Push Notifications

**Purpose:** Real-time notifications to admin browsers/PWA

**Integration Points:**
- `src/lib/services/push.ts` — Push service
- `src/lib/hooks/use-push-notifications.ts` — Frontend setup
- `src/app/api/admin/push/subscribe/route.ts` — Subscription endpoint
- `src/app/api/admin/push/vapid-key/route.ts` — VAPID key

**Notifications Triggered:**
- New order received
- Order status changed
- Payment received
- Bill requested
- Table occupied/released
- Subscription expiring

**Flow:**
1. Browser requests Notification permission
2. POST /api/admin/push/subscribe with subscription details
3. Store in `PushSubscription` model
4. When event occurs: send via web-push SDK
5. Browser displays native notification

### Local Print Agent

**Purpose:** Control local printers (Bluetooth, USB, WiFi) for bill/ticket printing

**Integration Points:**
- `print-agent/index.mjs` — Standalone Node.js process
- `src/lib/services/print-agent.ts` — Agent communication
- `src/lib/printing/adapters/` — Printer drivers
- `src/app/api/agent/` — Agent API endpoints

**Hardware Support:**
- Bluetooth thermal printers (58mm, 80mm)
- USB thermal printers
- WiFi printers
- System print (browser's native print)
- RawBT (Android raw Bluetooth)

**Flow:**
1. Admin configures printer in settings
   - Connect via USB/Bluetooth/WiFi
   - Run pairing flow
   - Get pairing code

2. Post `/api/admin/printers` with connection details
   - Store in `PrinterProfile`
   - Create pairing code
   - Share with print agent

3. Print agent registers
   - POST `/api/agent/register` with pairing code
   - Create `PrintAgent` record
   - Receives print job assignments

4. Admin prints order
   - POST `/api/admin/print-jobs`
   - Create `PrintJob` record
   - Stream to agent via `/api/agent/jobs/stream`
   - Agent prints via ESC/POS commands
   - POST `/api/agent/jobs/[id]/complete`
   - Update job status

### Bridge Service (External System Integration)

**Purpose:** Integration with external systems, data import/export

**Files:**
- `bridge/server.mjs` — Bridge server

**Use Cases:**
- Menu import from POS systems
- Order export to delivery platforms
- Inventory sync with accounting software

---

## Configuration & Environment Variables

### Required Environment Variables

```bash
# Database
DATABASE_URL=postgresql://user:password@host:5432/oowapp
# or
DATABASE_URL=mysql://user:password@host:3306/oowapp

# Session Secrets
SESSION_SECRET=<32+ char random string>
ADMIN_SESSION_SECRET=<32+ char random string>
SA_SESSION_SECRET=<32+ char random string>
CUSTOMER_SESSION_SECRET=<32+ char random string>
STAFF_SESSION_SECRET=<32+ char random string>
AGENT_SESSION_SECRET=<32+ char random string>

# Email (Nodemailer)
EMAIL_FROM=no-reply@oowapp.com
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password

# Cloudinary
NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret

# Razorpay
RAZORPAY_KEY_ID=rzp_live_xxx
RAZORPAY_KEY_SECRET=xxxxx
RAZORPAY_WEBHOOK_SECRET=xxxxx

# Web Push
NEXT_PUBLIC_VAPID_PUBLIC_KEY=<VAPID public key>
VAPID_PRIVATE_KEY=<VAPID private key>

# App URLs
NEXT_PUBLIC_APP_URL=https://oowapp.com
ADMIN_BASE_URL=https://admin.oowapp.com
API_BASE_URL=https://api.oowapp.com

# Features (Optional)
NEXT_PUBLIC_ENABLE_PWA=true
NEXT_PUBLIC_ENABLE_ANALYTICS=true
```

### Optional Environment Variables

```bash
# Print Agent
PRINT_AGENT_PORT=3001
PRINT_AGENT_HOST=localhost

# Logging
LOG_LEVEL=info
DEBUG=false

# Rate Limiting
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=100
```

### Environment Files

- `.env.local` — Local development overrides (not in git)
- `.env.example` — Template for required variables
- `.env.production` — Production values (deployed via platform)

---

## Infrastructure & Deployment

### Build Process

```bash
# 1. Install dependencies
npm install

# 2. Database setup
npm run predb              # Select database provider
npm run prisma generate    # Generate Prisma types

# 3. Build Next.js app
npm run build              # Optimize for production
# or for development:
npm run dev                # Start dev server with hot reload

# 4. Start application
npm start                  # Production server (requires Node.js)
```

### Production Deployment

**Recommended Stack:**
- **Hosting:** Vercel, AWS, GCP, or self-hosted VPS
- **Database:** PostgreSQL 13+ (managed service preferred)
- **Process Manager:** PM2 (see ecosystem.config.cjs)
- **CDN:** Cloudinary (images), Vercel/CloudFlare (assets)
- **Monitoring:** Sentry (errors), DataDog/New Relic (performance)

**PM2 Configuration** (`ecosystem.config.cjs`):
```javascript
module.exports = {
  apps: [
    {
      name: "oowapp",
      script: "npm run start",
      instances: "max",  // Use all CPU cores
      exec_mode: "cluster",
      max_memory_restart: "1G",
      env: {
        NODE_ENV: "production"
      }
    },
    {
      name: "print-agent",
      script: "npm run print-agent",
      instances: 1,
      max_memory_restart: "500M"
    }
  ]
}
```

**Deployment Steps:**
1. Push to git repository
2. CI/CD pipeline runs:
   - ESLint checks
   - Type checking
   - Build optimization
   - Database migrations
3. Deploy to production host
4. Run migrations: `npm run db:migrate`
5. Seed data if needed: `npm run db:seed`
6. Start with PM2

### Scaling Considerations

- **Database:** Connection pooling via Prisma adapter, read replicas for reports
- **Cache:** Redis for session store, rate limiting
- **Files:** S3-compatible storage for uploads (Cloudinary used for images)
- **Print Agent:** Multiple agents for printer redundancy
- **API Rate Limiting:** Via `rate-limit.ts` service

### Security

**Headers** (src/app/layout.tsx + next.config.ts):
- `X-Content-Type-Options: nosniff` — Prevent MIME sniffing
- `X-Frame-Options: SAMEORIGIN` — Clickjacking protection
- `Strict-Transport-Security` — Force HTTPS
- `Referrer-Policy: strict-origin-when-cross-origin`

**Authentication:**
- JWT tokens signed with secrets
- HTTP-only cookies (no JavaScript access)
- CSRF protection via Next.js built-in
- Rate limiting on auth endpoints

**Data Protection:**
- Passwords hashed with bcryptjs
- Sensitive data never logged
- Database credentials in environment only
- Razorpay webhook signature verification

**Network:**
- All communication via HTTPS
- Cloudinary images optimized & signed
- API endpoints require authentication

---

## Complete File-by-File Responsibility Map

### Critical Files

| File Path | Category | Type | Responsibility |
|-----------|----------|------|-----------------|
| `src/app/layout.tsx` | Frontend | Layout | Root layout, theme/toast/PWA setup, providers |
| `src/app/page.tsx` | Frontend | Page | Landing page |
| `src/app/login/page.tsx` | Frontend | Page | Main login page (redirects admin/super-admin) |
| `src/lib/session.ts` | Backend | Middleware | Admin/super-admin session verification |
| `src/lib/customer-session.ts` | Backend | Middleware | Customer session handling |
| `src/lib/staff-session.ts` | Backend | Middleware | Staff session handling |
| `src/lib/auth.ts` | Backend | Utility | JWT token creation & verification |
| `src/lib/db.ts` | Backend | Database | Prisma client singleton, connection pooling |
| `prisma/schema.prisma` | Backend | Database | 50+ data models, relationships, enums |
| `next.config.ts` | Config | Configuration | Image optimization, security headers, caching |
| `tsconfig.json` | Config | Configuration | TypeScript compiler options, path aliases |
| `components.json` | Config | Configuration | shadcn/ui setup |
| `ecosystem.config.cjs` | Config | Deployment | PM2 process manager configuration |

### Admin Dashboard Pages

| File Path | Responsibility |
|-----------|-----------------|
| `src/app/admin/login/page.tsx` | Admin login form & OTP verification |
| `src/app/admin/signup/page.tsx` | Admin registration/signup flow |
| `src/app/admin/onboarding/page.tsx` | Initial business setup wizard |
| `src/app/admin/(dashboard)/page.tsx` | Main dashboard with stats & charts |
| `src/app/admin/(dashboard)/orders/page.tsx` | Order list with filters, search |
| `src/app/admin/(dashboard)/orders/[id]/page.tsx` | Order detail view & editing |
| `src/app/admin/(dashboard)/products/page.tsx` | Product catalog management |
| `src/app/admin/(dashboard)/categories/page.tsx` | Category management |
| `src/app/admin/(dashboard)/staff/page.tsx` | Staff member management |
| `src/app/admin/(dashboard)/kitchen/page.tsx` | Kitchen display system (KDS) |
| `src/app/admin/(dashboard)/reports/*` | Financial & operational reports |
| `src/app/admin/(dashboard)/settings/page.tsx` | Business settings & configuration |
| `src/app/admin/(dashboard)/subscription/page.tsx` | Subscription management & billing |

### API Routes (Core)

| File Path | Method | Responsibility |
|-----------|--------|-----------------|
| `src/app/api/auth/send-login-otp/route.ts` | POST | Generate & send OTP via email |
| `src/app/api/auth/verify-login-otp/route.ts` | POST | Verify OTP & create session |
| `src/app/api/auth/logout/route.ts` | POST | Clear session cookie |
| `src/app/api/admin/orders/route.ts` | GET, POST | List/create orders |
| `src/app/api/admin/orders/[id]/route.ts` | GET, PATCH | Order detail & update |
| `src/app/api/admin/orders/stream/route.ts` | GET | Real-time order updates (SSE) |
| `src/app/api/admin/products/route.ts` | GET, POST | Product CRUD |
| `src/app/api/admin/products/[id]/route.ts` | GET, PATCH, DELETE | Product management |
| `src/app/api/admin/subscription/checkout/route.ts` | POST | Subscription purchase |
| `src/app/api/admin/subscription/autopay/route.ts` | POST | Auto-pay setup |
| `src/app/api/customer/orders/route.ts` | POST | Create customer order |
| `src/app/api/super-admin/businesses/route.ts` | GET, POST | Business management |
| `src/app/api/super-admin/plans/route.ts` | GET, POST | Subscription plan management |
| `src/app/api/webhooks/razorpay/route.ts` | POST | Payment webhook handler |
| `src/app/api/agent/register/route.ts` | POST | Print agent registration |
| `src/app/api/agent/jobs/stream/route.ts` | GET | Print job queue (SSE) |

### Key Services

| File Path | Responsibility |
|-----------|-----------------|
| `src/lib/services/order-items.ts` | Order item operations (add, remove, update) |
| `src/lib/services/order-payment-status.ts` | Payment status transitions & verification |
| `src/lib/services/product.ts` | Product CRUD & search |
| `src/lib/services/pricing.ts` | Price calculation (base + taxes + discounts) |
| `src/lib/services/subscription.ts` | Subscription lifecycle management |
| `src/lib/services/subscription-billing.ts` | Billing cycles & invoicing |
| `src/lib/services/subscription-checkout.ts` | Subscription purchase flow |
| `src/lib/services/razorpay.ts` | Razorpay API integration |
| `src/lib/services/print-service.ts` | Print job orchestration |
| `src/lib/services/print-agent.ts` | Print agent communication |
| `src/lib/services/return-request.ts` | Return management & refunds |
| `src/lib/services/email.ts` | Email delivery via Nodemailer |
| `src/lib/services/push.ts` | Push notification dispatch |
| `src/lib/services/analytics.ts` | Order analytics & dashboard data |
| `src/lib/services/audit-log.ts` | Audit trail recording |
| `src/lib/services/feature-permission.ts` | Feature access control |

### React Components

| File Path | Purpose |
|-----------|---------|
| `src/components/admin/admin-shell.tsx` | Admin layout wrapper |
| `src/components/admin/orders/order-detail-page.tsx` | Order view & editing |
| `src/components/admin/kitchen-display.tsx` | Kitchen display rendering |
| `src/components/admin/reports/sales-report-view.tsx` | Sales report UI |
| `src/components/customer/customer-menu.tsx` | Menu browsing |
| `src/components/customer/payment-options.tsx` | Payment method selection |
| `src/components/landing/*` | Landing page sections |
| `src/components/printing/bill-document.tsx` | Bill template |
| `src/components/ui/*` | Reusable UI components |

---

## Important File Dependencies

### Circular Dependencies (Known)

- None critical (architecture avoids them)

### Common Import Chains

```
Page Component
  ↓
Client Component (use 'use client')
  ↓
Hooks (use-cart, use-push-notifications)
  ↓
API Client (api-client.ts)
  ↓
API Routes
  ↓
Session Verification
  ↓
Services
  ↓
Database (Prisma)
```

### Key Import Paths

```typescript
// Absolute imports (via tsconfig path alias)
import { getAdminSession } from "@/lib/session"
import { db } from "@/lib/db"
import { createOrder } from "@/lib/services/order-items"
import { Button } from "@/components/ui/button"
import { orderSchema } from "@/lib/validation/order"

// Relative imports (rarely used)
import { component } from "./component"
```

---

## Architecture Diagrams

### Request Flow: Create Order

```
┌─────────────────────────┐
│   Customer Browser      │
│  POST /api/orders       │
└────────────┬────────────┘
             │
             ↓
┌─────────────────────────────────────────┐
│  Next.js Route Handler                  │
│  src/app/api/customer/orders/route.ts   │
│  ├─ Parse request body                  │
│  └─ Validate JSON structure             │
└────────────┬────────────────────────────┘
             │
             ↓
┌──────────────────────────────────────────┐
│  Zod Validation                          │
│  src/lib/validation/checkout.ts          │
│  ├─ Validate cart items                  │
│  ├─ Validate customer details            │
│  └─ Validate payment method              │
└────────────┬─────────────────────────────┘
             │
             ↓
┌──────────────────────────────────────────┐
│  Service Layer                           │
│  src/lib/services/customer-order-session │
│  ├─ Retrieve products                    │
│  ├─ Calculate pricing (base + tax)       │
│  ├─ Apply coupons/cashback               │
│  └─ Verify inventory                     │
└────────────┬─────────────────────────────┘
             │
             ↓
┌──────────────────────────────────────────┐
│  Prisma ORM                              │
│  ├─ Create Order record                  │
│  ├─ Create OrderItem records             │
│  ├─ Update Product stock                 │
│  └─ Create Notification for admin        │
└────────────┬─────────────────────────────┘
             │
             ↓
┌──────────────────────────────────────────┐
│  Database (PostgreSQL)                   │
│  ├─ INSERT INTO orders                   │
│  ├─ INSERT INTO order_items              │
│  ├─ UPDATE products.quantity              │
│  └─ INSERT INTO notifications            │
└────────────┬─────────────────────────────┘
             │
             ↓
┌──────────────────────────────────────────┐
│  Post-Create Actions                     │
│  ├─ Trigger auto-print (if enabled)      │
│  ├─ Send push notification to admin      │
│  ├─ Update real-time streams             │
│  └─ Send confirmation email              │
└────────────┬─────────────────────────────┘
             │
             ↓
┌──────────────────────────────────────────┐
│  Response                                │
│  ├─ Order ID                             │
│  ├─ Estimated prep time                  │
│  └─ Payment instructions                 │
└──────────────────────────────────────────┘
```

### Database Relationships: Order Lifecycle

```
Shop (Multi-tenant root)
  ├─ Admin (Owner account)
  ├─ StaffMember (Employees)
  │   └─ StaffRole (Manager/Kitchen/Waiter)
  ├─ Customer (Optional registered users)
  │   └─ WalletTransaction (Reward balance)
  ├─ Category (Menu grouping)
  │   └─ Product (Menu items)
  │       ├─ PartyProductPrice (Supplier pricing)
  │       ├─ OrderItem (In orders)
  │       ├─ KotItem (In kitchen tickets)
  │       └─ MenuImage (Product photos)
  ├─ Tax (Tax rules)
  │   └─ Order (Applied at checkout)
  ├─ Coupon (Discount codes)
  │   ├─ CouponCategory
  │   └─ CouponProduct
  │
  ├─ Order (Customer purchase)
  │   ├─ OrderItem (Line items)
  │   │   └─ Product
  │   ├─ OrderStatusEvent (History: PENDING → READY → COMPLETED)
  │   ├─ PaymentRecord (Payment history)
  │   └─ ReturnRequest (If customer returns)
  │       ├─ ReturnItem (Which items)
  │       └─ ReturnStatusEvent (History)
  │
  ├─ TableSession (Dine-in ordering)
  │   └─ Order (Multiple orders per session)
  │
  ├─ Notification (Real-time alerts to admin)
  │   └─ NotificationType (enum)
  │
  ├─ PrinterProfile (Connected printer)
  │   └─ PrintJob (Queued print jobs)
  │
  ├─ Subscription (Shop's subscription)
  │   ├─ Plan (Free/Starter/Pro/Enterprise)
  │   ├─ PlanFeature (What's included)
  │   ├─ PlanLimit (Usage caps)
  │   └─ SubscriptionTransaction (Payment history)
  │
  └─ Party (Suppliers/wholesale customers)
      ├─ PartyPayment (Payment tracking)
      └─ Purchase (Supplier purchase orders)
```

### Authentication Flows

```
┌─── Admin Authentication ───────────────────────┐
│                                                │
│ 1. Enter email at /admin/login                │
│    ↓                                           │
│ 2. POST /api/auth/send-login-otp              │
│    ├─ Generate OTP                            │
│    ├─ Hash OTP                                │
│    ├─ Send email via Nodemailer               │
│    ↓                                           │
│ 3. Customer checks email, copies OTP          │
│    ↓                                           │
│ 4. POST /api/auth/verify-login-otp            │
│    ├─ Verify hash matches                     │
│    ├─ Create JWT (signed with ADMIN_SECRET)   │
│    ├─ Set SESSION_COOKIE (HTTP-only)          │
│    ↓                                           │
│ 5. Browser redirected to /admin dashboard     │
│    ↓                                           │
│ 6. Session validated on each request          │
│    ├─ Read SESSION_COOKIE                     │
│    ├─ Verify JWT signature                    │
│    ├─ Extract shopId, adminId                 │
│    └─ Continue or return 401                  │
│                                                │
└────────────────────────────────────────────────┘

┌─── Customer Authentication ────────────────────┐
│                                                │
│ 1. Customer arrives at /order/[slug]          │
│    ├─ Check CUSTOMER_SESSION_COOKIE           │
│    ├─ If exists: load profile                 │
│    └─ If not: show login/signup link          │
│    ↓                                           │
│ 2. Click "Login" or "Create Account"          │
│    ↓                                           │
│ 3. POST /api/customer/auth/signup             │
│    ├─ Create Customer record                  │
│    ├─ Optionally: send verification email     │
│    ↓                                           │
│ 4. POST /api/customer/auth/login              │
│    ├─ Verify identity (email/phone match)     │
│    ├─ Create JWT (CUSTOMER_SECRET)            │
│    ├─ Set CUSTOMER_SESSION_COOKIE             │
│    ↓                                           │
│ 5. Browser can now place orders as customer   │
│    └─ Accumulate rewards/wallet balance       │
│                                                │
└────────────────────────────────────────────────┘
```

---

## Identified Architectural Patterns

### 1. **Multi-Tenant Architecture**

- Each `Shop` is isolated tenant
- All data scoped to `shopId` via Prisma relations
- Admin session contains `shopId` for authorization
- Features gated per subscription at `Shop` level

### 2. **Role-Based Access Control (RBAC)**

```typescript
// Three separate session types
Admin → owns Shop(s) → can manage everything
Staff → works at Shop → limited by role (Manager/Kitchen/Waiter)
Customer → places orders → self-serve operations only
SuperAdmin → platform-wide access → manage businesses/plans
```

### 3. **Service-Oriented Architecture**

- Business logic isolated in `src/lib/services/`
- Each service handles one domain (orders, products, payments, etc.)
- Stateless services (pure functions)
- Database access via Prisma, not scattered through routes

### 4. **API-First Design**

- Next.js App Router for pages
- API routes for all data operations
- Validation at API boundary (Zod)
- Frontend calls services, not direct database

### 5. **Real-Time Updates via Server-Sent Events**

- `/stream` endpoints for real-time data
- Reduces polling, improves responsiveness
- Used for orders, displays, print jobs

### 6. **Feature Flagging & Access Control**

```typescript
Feature (platform-wide definition)
  ↓
Plan (subscription tier)
  ↓
PlanFeature (included in plan)
  ↓
BusinessFeaturePermission (per-shop override)
  ↓
hasFeature() check at API route
```

### 7. **Subscription Model with Usage Limits**

- Enum `LimitKey` defines all limit types
- Numeric `PlanLimit` values per plan
- Runtime check: `checkSubscriptionLimit()`
- Soft blocks (read access allowed, write blocked)

### 8. **Multi-Database Support**

- Prisma adapters for PostgreSQL and MariaDB
- Database provider selected via script at build time
- Abstracted via Prisma client (no SQL in code)

### 9. **Webhook-Driven Payment Processing**

- Razorpay webhooks trigger payment confirmation
- Webhook signature verified
- Idempotent processing (safe to replay)
- Payment status transitions via event

### 10. **Audit Trail**

- `AuditLog` model records all actions
- Tracks: who, what, when, why (via metadata)
- Enables compliance & debugging

---

## Identified Issues & Recommendations

### Potential Issues

#### 1. **Database Adapter Complexity**
**Issue:** Switching between PostgreSQL and MariaDB requires build-time selection  
**Risk:** Environment-specific bugs, complex CI/CD  
**Recommendation:** Standardize on PostgreSQL; offer it as the only production database

#### 2. **Missing Subscription Enforcement**
**Issue:** `requireActiveSubscription: true` opt-in means easy to forget  
**Risk:** Free-tier users could access paid features  
**Recommendation:** Implement middleware to whitelist read-only endpoints vs. require-opt-in pattern

#### 3. **Print Agent Single Point of Failure**
**Issue:** Print jobs require external process (print-agent)  
**Risk:** If agent crashes, all printing blocked  
**Recommendation:** Implement print job retries, alerting on agent downtime, job queue persistence

#### 4. **Webhook Replay Vulnerability**
**Issue:** Razorpay webhooks replay on retry; must be idempotent  
**Risk:** Duplicate charges if not handled correctly  
**Recommendation:** Explicit documentation + test coverage for webhook idempotency

#### 5. **Rate Limiting Per Endpoint**
**Issue:** Generic rate limit applied, no per-endpoint tuning  
**Risk:** Brute force on expensive endpoints, unfair throttling of cheap ones  
**Recommendation:** Implement per-endpoint rate limit configuration

#### 6. **Session Cookie Security**
**Issue:** HTTP-only cookies set but no SameSite=Strict default visible  
**Risk:** Cross-site request forgery on cookie reads  
**Recommendation:** Explicitly set SameSite=Strict on all session cookies in next.config.ts

#### 7. **Customer Email Verification Optional**
**Issue:** `email` optional on Customer model  
**Risk:** Can't verify ownership or send confirmations  
**Recommendation:** Require email or phone for customer identity

#### 8. **No API Versioning**
**Issue:** Routes can change breaking client contracts  
**Risk:** Breaking changes to public endpoints  
**Recommendation:** Implement `/api/v1/` versioning for public endpoints

#### 9. **Subscription Downgrade Mid-Cycle**
**Issue:** `SubscriptionActionType.DOWNGRADE_SCHEDULED` requires async processing  
**Risk:** Race conditions if processed after usage  
**Recommendation:** Add cron job to enforce downgrade cutoff dates

#### 10. **Print Job Status Not Atomic**
**Issue:** Job status (PENDING → PRINTING → COMPLETED) has no transaction guarantee  
**Risk:** Job could be marked complete twice  
**Recommendation:** Use Prisma transactions for state transitions

### Recommendations

#### High Priority

1. **Add Comprehensive API Tests**
   - Integration tests for critical flows (order creation, payment, return)
   - Webhook replay tests for idempotency
   - Feature gate tests for permission boundaries

2. **Implement Structured Logging**
   - Add request ID tracking through full flow
   - Log to centralized service (Sentry, DataDog)
   - Include user/shop context in every log

3. **Document API Contracts**
   - OpenAPI/Swagger spec generation
   - Response schema validation
   - Deprecation policy for endpoint changes

4. **Performance Monitoring**
   - Database query monitoring (N+1 detection)
   - Slow endpoint alerting
   - Print job processing time SLA

#### Medium Priority

5. **Enhance Error Handling**
   - Distinguish business logic errors vs. system errors in responses
   - Implement exponential backoff for retryable operations
   - Add circuit breaker for external service calls (Razorpay, Cloudinary)

6. **Data Backup & Recovery**
   - Daily automated backups
   - Point-in-time recovery capability
   - Disaster recovery runbook

7. **Subscription Limits Enforcement**
   - Real-time limit checking (not just on create)
   - Pro-active warnings when approaching limits
   - Graceful degradation when limits exceeded

8. **Print Agent Resilience**
   - Multiple agent support per printer
   - Job retry mechanism with exponential backoff
   - Dead-letter queue for failed jobs

#### Lower Priority

9. **Code Organization**
   - Consider splitting `src/lib/services/` into subdirectories by domain
   - Consolidate similar utilities (date, currency formatting)
   - Extract common middleware into middleware layer

10. **Performance Optimizations**
    - Add caching layer for products/categories (Redis)
    - Implement materialized views for reports
    - Consider query result streaming for large datasets

---

## Summary

**Oowapp** is a comprehensive, production-grade SaaS platform for multi-tenant business management. The architecture demonstrates:

✅ **Strengths:**
- Well-organized multi-tenant data model (50+ tables)
- Clear separation of concerns (pages, services, database)
- Flexible subscription & feature-gating system
- Multiple authentication flows (admin, staff, customer, super-admin)
- Real-time capabilities (SSE, print agent, notifications)
- Comprehensive payment integration (Razorpay)
- Extensive reporting & analytics
- PWA support for mobile-like experience

⚠️ **Areas for Improvement:**
- Webhook idempotency testing
- API versioning strategy
- Structured logging & observability
- Performance monitoring
- Error handling consistency
- Subscription limit enforcement
- Print agent resilience

**File Count Summary:**
- **API Routes:** 150+ endpoints
- **Pages:** 70+ pages
- **Components:** 200+ React components
- **Services:** 90+ business logic services
- **Database Models:** 50+ tables
- **Utility/Library Files:** 100+ helpers
- **Total Source Files:** 750+ (.ts/.tsx files)

---

**Document Generated:** 2024-12-01  
**Next Review:** 2025-03-01 (quarterly)  
**Maintainer:** Oowapp Development Team
