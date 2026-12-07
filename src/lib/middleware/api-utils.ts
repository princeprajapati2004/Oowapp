import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { UnauthorizedError, ForbiddenError } from "@/lib/middleware/session";
import { BillAlreadyRequestedError } from "@/lib/services/orders/table-session";

export class NotFoundError extends Error {
  constructor(message = "Not found") {
    super(message);
    this.name = "NotFoundError";
  }
}

export class ConflictError extends Error {
  constructor(message = "Already exists") {
    super(message);
    this.name = "ConflictError";
  }
}

// Distinct from a generic Error so its message reaches the client instead of
// being masked as "Something went wrong" by the generic Error branch below.
export class InvalidCouponError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidCouponError";
  }
}

// Same shape/purpose as InvalidCouponError above, kept as its own class so a
// wallet-redemption failure isn't reported as a coupon error in logs/traces.
export class WalletError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WalletError";
  }
}

// Same shape/purpose again, for multi-order party-payment settlement
// (amount exceeds outstanding, no outstanding orders to settle, etc.) — its
// own class rather than reusing WalletError so these two unrelated payment
// domains don't get conflated in logs/traces.
export class PaymentSettlementError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PaymentSettlementError";
  }
}

// Return/refund eligibility & concurrency violations (not enough returnable
// quantity left, refund would exceed paid amount, order not eligible, etc.)
// — its own class so these are never masked as a generic 400.
export class ReturnError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ReturnError";
  }
}

// Purchase-recording validation (supplier isn't type SUPPLIER, payment
// exceeds the purchase total, etc.) — own class, same reasoning as ReturnError.
export class PurchaseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PurchaseError";
  }
}

// Item Master business-rule violations that aren't expressible in the static
// Zod schema because they depend on this shop's ItemSettings (e.g. HSN code
// required) or on an async DB lookup (duplicate product name) — own class,
// same reasoning as PurchaseError, so the real message reaches the client
// instead of being masked as "Something went wrong".
export class ProductError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProductError";
  }
}

// AI Bill Scan failures — not configured (missing GEMINI_API_KEY), the
// upstream model call failed, or the image couldn't be read into the
// expected shape. Own class/status (422, not 400) so the client can show
// "couldn't read this bill, enter it manually" rather than a generic
// validation error — see src/lib/services/bill-scan/bill-scan.ts.
export class BillScanError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BillScanError";
  }
}

// Email service failures (SMTP misconfiguration, transient network issues, etc.)
// Distinct class so email-related failures aren't masked as generic "Something went wrong"
export class EmailServiceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EmailServiceError";
  }
}

// Razorpay order-creation / upstream API failure — not the caller's fault, so this
// maps to 502, not 400 (see handleApiError below).
export class PaymentGatewayError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PaymentGatewayError";
  }
}

// A checkout-verify or webhook signature failed HMAC validation — kept distinct from
// PaymentGatewayError so a forged/tampered verify attempt is never logged as a generic
// upstream failure.
export class PaymentVerificationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PaymentVerificationError";
  }
}

// Subscription coupon validation (expired, usage limit reached, doesn't apply to this
// plan, etc.) — own class, same reasoning as InvalidCouponError but kept separate since
// it's a different domain (OOWAPP's own billing, not a shop's customer-facing coupons).
export class SubscriptionCouponError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SubscriptionCouponError";
  }
}

// A plan's numeric usage limit (products/users/businesses/etc.) has been reached —
// distinct 403 so the frontend can reliably detect "show the upgrade CTA" vs a generic
// permission error.
export class SubscriptionLimitExceededError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SubscriptionLimitExceededError";
  }
}

// The plan being purchased has published terms the owner hasn't accepted yet — distinct
// from a permission error (they CAN buy it, they just haven't completed this required
// step), so this maps to 400, not 403; see subscription-terms.ts.
export class TermsNotAcceptedError extends Error {
  constructor(message = "Please review and accept this plan's terms before continuing.") {
    super(message);
    this.name = "TermsNotAcceptedError";
  }
}

export function handleApiError(error: unknown) {
  if (error instanceof UnauthorizedError) {
    return NextResponse.json({ error: error.message }, { status: 401 });
  }
  // Checked by name, not instanceof SubscriptionExpiredError, to avoid a
  // subscription.ts <-> api-utils.ts import cycle (subscription.ts already
  // imports NotFoundError from this file) — the `code` lets the client pop
  // the global subscription-purchase gate (see api-client.ts) without
  // string-matching the human-readable message.
  if (error instanceof ForbiddenError && error.name === "SubscriptionExpiredError") {
    const actorType = (error as { actorType?: string }).actorType ?? "admin";
    return NextResponse.json({ error: error.message, code: "SUBSCRIPTION_EXPIRED", actorType }, { status: 403 });
  }
  if (error instanceof ForbiddenError) {
    return NextResponse.json({ error: error.message }, { status: 403 });
  }
  if (error instanceof NotFoundError) {
    return NextResponse.json({ error: error.message }, { status: 404 });
  }
  if (error instanceof ConflictError) {
    return NextResponse.json({ error: error.message }, { status: 409 });
  }
  if (error instanceof BillAlreadyRequestedError) {
    return NextResponse.json({ error: error.message }, { status: 409 });
  }
  if (error instanceof EmailServiceError) {
    return NextResponse.json({ error: error.message }, { status: 503 });
  }
  if (error instanceof PaymentGatewayError) {
    console.error(error);
    return NextResponse.json({ error: error.message }, { status: 502 });
  }
  if (error instanceof PaymentVerificationError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  if (error instanceof SubscriptionCouponError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  if (error instanceof SubscriptionLimitExceededError) {
    return NextResponse.json({ error: error.message }, { status: 403 });
  }
  if (error instanceof TermsNotAcceptedError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  if (error instanceof InvalidCouponError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  if (error instanceof WalletError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  if (error instanceof PaymentSettlementError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  if (error instanceof ReturnError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  if (error instanceof PurchaseError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  if (error instanceof ProductError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  if (error instanceof BillScanError) {
    return NextResponse.json({ error: error.message }, { status: 422 });
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      { error: "Validation failed", issues: error.issues },
      { status: 400 }
    );
  }
  if (error instanceof Error) {
    console.error(error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 400 });
  }
  return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
}
