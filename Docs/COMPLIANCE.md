# Compliance & Regulations — Gap Analysis

**Implements:** `Docs/PHASE_1_AND_2.md` §2.5
**Last Updated:** 2026-12-01

**This is a gap analysis, not an attestation.** `Docs/PHASE_1_AND_2.md`'s own example for this document checks off nearly every GDPR/PCI-DSS/DPDP requirement as `[x]` done. Several of those aren't true of this codebase as it stands today — there is no customer data-export endpoint, no account-deletion endpoint, no documented retention policy, and no privacy-policy or terms-of-service page anywhere in `src/app/`, verified by searching the actual route tree and `Customer` model before writing this, not assumed. Marking those `[x]` would be a false compliance claim in a document whose entire purpose is to be relied on for exactly that. Every item below is marked by what's actually true: **Done**, **Partial**, or **Not implemented**.

---

## GDPR (General Data Protection Regulation)

Applies to: any EU customer's data, if this app ever serves EU customers (it currently targets Indian local businesses, per `Docs/INFRASTRUCTURE.md` — GDPR may not be in-scope today, but is listed here as the doc asked for it and because DPDP, below, mirrors most of the same rights).

| Requirement | Status | Note |
|---|---|---|
| Privacy policy (define data collection) | ❌ Not implemented | No `/privacy` page or equivalent exists in `src/app/`. |
| Consent mechanism (opt-in for communications) | ❌ Not implemented | `Customer` model has no `marketingConsent`/`emailOptIn` field. Order/account creation doesn't present a consent checkbox. |
| Data access API (customer can download their own data) | ❌ Not implemented | No `GET /api/customer/export` or equivalent. |
| Data deletion (cascade) | ⚠️ Partial | The *mechanism* exists — every PII-bearing row (`Order`, `WalletTransaction`, `ReturnRequest`, etc.) is `onDelete: Cascade` from `Customer`, so deleting the `Customer` row would correctly cascade. What's missing is the **endpoint** — no `DELETE /api/customer/account` a customer can call themselves. |
| Data retention policy (e.g. auto-delete after N days inactivity) | ❌ Not implemented | No cron/job deletes or anonymizes inactive accounts. Data is kept indefinitely today. |
| Data breach notification (72-hour commitment) | ❌ Not implemented | No documented incident-response process exists yet to make this commitment credibly. |

## PCI-DSS (Payment Card Industry Data Security Standard)

Applies to: payment processing (Razorpay).

| Requirement | Status | Note |
|---|---|---|
| PCI-compliant payment gateway | ✅ Done | Razorpay. |
| Never store card numbers | ✅ Done | Verified by grep: no field or variable named anything like `cardNumber`/`cvv`/`cardExpiry` exists anywhere in `src/`. Card entry happens entirely on Razorpay's own hosted checkout — this app never receives or touches raw card data, which is the basis for SAQ A eligibility (lowest PCI burden tier), not something this app needs to build infrastructure for itself. |
| Encrypt payment data | ✅ Done (for what this app touches) | This app only ever stores Razorpay's own opaque payment/order/subscription IDs, never raw instrument data — nothing here requires app-level encryption at rest for card data because no card data is ever present to encrypt. |
| Secure transmission (HTTPS/TLS) | ✅ Done | HSTS header enforced (`next.config.ts`), no `http://` used anywhere in application code. |
| Webhook signature verification | ✅ Done | `POST /api/webhooks/razorpay` verifies `x-razorpay-signature` against raw body bytes before processing anything — see `Docs/SECURITY.md`. |
| Monthly security audits | ❌ Not implemented | No recurring audit process exists. |
| Restrict admin access to payment systems | ⚠️ Partial | Subscription/billing routes require an authenticated admin session scoped to that admin's own shop (see `Docs/SECURITY.md`'s cross-tenant isolation note) — but there's no *additional* restriction (e.g. a separate finance-only role) beyond the normal admin/owner session. |

## India — Digital Personal Data Protection Act (DPDP), 2023

Applies to: all users, since this app's actual users are in India.

| Requirement | Status | Note |
|---|---|---|
| Define data usage purpose | ❌ Not implemented | No privacy notice stating why phone/name/address are collected. |
| Obtain explicit consent | ❌ Not implemented | Same gap as GDPR's consent item above — DPDP's consent bar is similar. |
| Secure storage | ⚠️ Partial | Passwords are bcrypt-hashed (never plaintext). Disk-level encryption depends on the hosting provider's own configuration — not verified or controlled by this application, so not claimed here as done. |
| Breach notification | ❌ Not implemented | Same gap as GDPR. |
| Right to access | ❌ Not implemented | Same gap as GDPR — no export endpoint. |
| Right to deletion (erasure) | ⚠️ Partial | Same as GDPR — cascade exists, no customer-facing endpoint to trigger it. |
| Grievance mechanism (DPDP requires a named Grievance Officer / contact) | ❌ Not implemented | No such contact is published anywhere in the app or its docs. |

## SOC 2 Type II

Optional, enterprise-credibility-only — not pursued in this pass, and realistically not close: SOC 2 requires a sustained period (typically 3-12 months) of *operating* the controls below before an auditor can even assess them, not just writing the controls down.

| Trust Service Criterion | Status |
|---|---|
| Security (access controls, encryption) | Partial — see `Docs/SECURITY.md`. No 2FA anywhere, no CSP. |
| Availability (uptime SLA) | Not tracked — no uptime monitoring exists in this repo. |
| Processing Integrity | Partial — webhook idempotency and cross-tenant isolation are real and tested; no broader transaction-integrity audit has been done. |
| Confidentiality | Partial — role/session scoping exists; no data classification policy exists. |
| Privacy | Not implemented — see the GDPR/DPDP sections above. |

---

## What would actually close the biggest gaps, in priority order

1. **A privacy policy page.** Zero-engineering-risk, highest-leverage item on this list — right now there is no stated basis for *any* of the consent/purpose/rights language regulators and enterprise buyers both ask for first.
2. **Customer self-service data export + account deletion endpoints.** The deletion *mechanism* (cascade) already exists; it needs an endpoint and a confirmation flow in front of it. Export is a straightforward read-and-serialize job once scoped.
3. **A named contact for data/security concerns** (DPDP's grievance officer, GDPR's equivalent, and `Docs/SECURITY.md`'s vulnerability-disclosure address can all point at the same real, monitored inbox).
4. **A documented incident-response process**, which is what makes the "72-hour breach notification" commitment credible instead of aspirational.

None of these were built in this pass — Phase 2 asked for the compliance *document*, and an honest one has to say what's missing as clearly as what's done.
