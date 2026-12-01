"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { toast } from "sonner";
import QRCode from "qrcode";
import {
  Clock,
  CircleCheck,
  ChefHat,
  PackageCheck,
  CircleX,
  MapPin,
  Hash,
  StickyNote,
  ReceiptText,
  Ban,
  User,
  Printer,
  Receipt,
  Download,
  Share2,
  Truck,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { QtyStepper } from "@/components/shared/qty-stepper";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { PaymentOptions } from "@/components/customer/payment-options";
import { RateOrderWidget, type OrderReview } from "@/components/customer/rate-order-widget";
import { formatCurrency } from "@/lib/utils/currency";
import { generateInvoicePdf, type InvoicePdfItem } from "@/lib/utils/invoice-pdf";
import { mergeLineItems } from "@/lib/services/orders/billing";
import { cn } from "@/lib/utils";
import { api, ApiError } from "@/lib/api-client";
import { useOrderEvents, type OrderEventOrder, type TableSessionEventPayload } from "@/lib/hooks/use-order-events";
import type { BillTotals } from "@/lib/services/orders/billing";
import type { CustomerReturnDetailPayload } from "@/lib/services/returns/return-request";
import { OrderReturnsSection } from "@/components/customer/order-returns-section";

type TaxLine = { id: string; name: string; amount: number };

type Shop = {
  businessName: string;
  logoUrl: string | null;
  address: string | null;
  phone: string | null;
  currency: string;
  upiId?: string | null;
  acceptCash?: boolean;
  bankAccountNumber?: string | null;
  bankName?: string | null;
  bankIfsc?: string | null;
  paymentQrImageUrl?: string | null;
  paymentDisplayName?: string | null;
  googlePayUpi?: string | null;
  phonePeUpi?: string | null;
  paytmUpi?: string | null;
  bhimUpi?: string | null;
};

const BASE_STEPS = [
  { status: "PENDING", label: "Order placed", icon: Clock },
  { status: "CONFIRMED", label: "Confirmed", icon: CircleCheck },
  { status: "PREPARING", label: "Preparing", icon: ChefHat },
  { status: "READY", label: "Ready", icon: PackageCheck },
] as const;

// Delivery orders get two extra fulfillment steps between "Ready" and
// completion; dine-in/takeaway orders go straight from Ready to Completed —
// there's no fulfillment leg to show for those.
const DELIVERY_STEPS = [
  ...BASE_STEPS,
  { status: "OUT_FOR_DELIVERY", label: "Out for delivery", icon: Truck },
  { status: "DELIVERED", label: "Delivered", icon: CircleCheck },
] as const;

const PICKUP_STEPS = [...BASE_STEPS, { status: "COMPLETED", label: "Completed", icon: CircleCheck }] as const;

const STATUS_LABELS: Record<string, string> = {
  PENDING: "Order placed",
  CONFIRMED: "Confirmed",
  PREPARING: "Preparing",
  READY: "Ready for pickup",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

// Only orders the kitchen hasn't acted on yet can be self-edited or
// self-cancelled — mirrors the same gate enforced server-side.
const EDITABLE_STATUSES = new Set(["PENDING", "CONFIRMED"]);

const QUANTITY_DEBOUNCE_MS = 500;

export function OrderTracker({
  order: initialOrder,
  shop,
  session: initialSession,
  sessionBill: initialSessionBill,
  sessionItems: initialSessionItems,
  returns: initialReturns,
}: {
  order: OrderEventOrder;
  shop: Shop;
  session?: TableSessionEventPayload | null;
  sessionBill?: BillTotals | null;
  sessionItems?: InvoicePdfItem[] | null;
  returns?: CustomerReturnDetailPayload[];
}) {
  const [order, setOrder] = useState(initialOrder);
  const [displayItems, setDisplayItems] = useState(initialOrder.items);
  const [review, setReview] = useState<OrderReview | null>(initialOrder.review ?? null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  // No payment-gateway integration behind any of this — the "waiting/rejected"
  // states are local UI, but unlike the table-session Final Bill page, cash/
  // UPI intent here IS persisted (order.paymentClaimStatus, via {action:
  // "claim_payment"}) so the owner actually sees the claim and can approve
  // (existing mark_paid, which clears the claim) or reject it — reflected
  // back to this page over the same SSE subscription already in use below.
  const [paymentIntent, setPaymentIntent] = useState<"idle" | "cash_pending" | "upi_confirm" | "upi_pending" | "rejected">("idle");
  const [upiQrDataUrl, setUpiQrDataUrl] = useState<string | null>(null);
  const [session, setSession] = useState(initialSession ?? null);
  const [sessionBill, setSessionBill] = useState(initialSessionBill ?? null);
  const [sessionItems, setSessionItems] = useState(initialSessionItems ?? null);
  const [requestingBill, setRequestingBill] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [returns, setReturns] = useState<CustomerReturnDetailPayload[]>(initialReturns ?? []);
  // Drives the "running late" estimated-ready-time banner below — ticking
  // state (not a raw Date.now() read during render) keeps the component pure,
  // same convention as Kitchen Display's own elapsed-time clock.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const pendingChangesRef = useRef<Map<string, number>>(new Map());
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flushRef = useRef<() => void>(() => {});

  useOrderEvents(`/api/orders/${initialOrder.id}/stream`, {
    onCreated: (updated) => {
      setOrder(updated);
      setDisplayItems(updated.items);
    },
    onUpdated: (updated) => {
      setOrder(updated);
      setDisplayItems(updated.items);
    },
    onReturnCreated: (r) => {
      api.get<CustomerReturnDetailPayload>(`/api/customer/returns/${r.id}`).then((full) => {
        setReturns((prev) => (prev.some((x) => x.id === full.id) ? prev : [full, ...prev]));
      }).catch(() => {});
      // A return reserves quantity against OrderItem.returnedQuantity —
      // refetch the order too, or the item picker's "available" count goes
      // stale until a manual reload (order.* events never fire for this,
      // only return.* ones).
      api.get<{ order: OrderEventOrder }>(`/api/orders/${initialOrder.id}`).then((res) => {
        setOrder(res.order);
        setDisplayItems(res.order.items);
      }).catch(() => {});
    },
    onReturnUpdated: (r) => {
      api.get<CustomerReturnDetailPayload>(`/api/customer/returns/${r.id}`).then((full) => {
        setReturns((prev) => prev.map((x) => (x.id === full.id ? full : x)));
      }).catch(() => {});
      api.get<{ order: OrderEventOrder }>(`/api/orders/${initialOrder.id}`).then((res) => {
        setOrder(res.order);
        setDisplayItems(res.order.items);
      }).catch(() => {});
    },
  });

  const sessionId = session?.id ?? null;
  useOrderEvents(sessionId ? `/api/table-sessions/${sessionId}/stream` : "", {
    onSessionUpdated: (updated) => setSession(updated),
    onUpdated: () => {
      // An order in this session changed (e.g. quantity added, status moved, a
      // new round added) — re-fetch the session's cumulative bill and merged
      // item list rather than trying to reconstruct either from a single event.
      if (!sessionId) return;
      api
        .get<{ bill: BillTotals; orders: OrderEventOrder[] }>(`/api/table-sessions/${sessionId}`)
        .then((res) => {
          setSessionBill(res.bill);
          setSessionItems(
            mergeLineItems(
              res.orders
                .filter((o) => o.status !== "CANCELLED")
                .flatMap((o) => o.items.map((item) => ({ id: item.productId ?? item.name, name: item.name, price: item.price, quantity: item.quantity, categoryId: "" })))
            )
          );
        })
        .catch(() => {});
    },
  });

  const isTableOrder = !!order.tableSessionId;
  const isEditable = EDITABLE_STATUSES.has(order.status);

  async function flushQuantityChanges() {
    const changes = Array.from(pendingChangesRef.current.entries()).map(([itemId, quantity]) => ({
      itemId,
      quantity,
    }));
    pendingChangesRef.current.clear();
    if (changes.length === 0) return;

    try {
      const res = await api.patch<{ ok: boolean; order: OrderEventOrder }>(`/api/orders/${order.id}`, {
        action: "update_items",
        items: changes,
      });
      setOrder(res.order);
      setDisplayItems(res.order.items);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't update quantity");
      setDisplayItems(order.items); // revert to last confirmed state
    }
  }

  // Reassigned every render (in an effect, not during render) so the debounce
  // timer — scheduled from a possibly-earlier render — always calls the
  // freshest closure instead of one holding stale `order`/`displayItems`.
  useEffect(() => {
    flushRef.current = flushQuantityChanges;
  });

  function handleQuantityChange(itemId: string, quantity: number) {
    setDisplayItems((prev) =>
      quantity <= 0
        ? prev.filter((item) => item.id !== itemId)
        : prev.map((item) => (item.id === itemId ? { ...item, quantity } : item))
    );
    pendingChangesRef.current.set(itemId, quantity);
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => flushRef.current(), QUANTITY_DEBOUNCE_MS);
  }

  async function claimPayment(method: "CASH" | "UPI") {
    try {
      const res = await api.patch<{ ok: boolean; order: OrderEventOrder }>(`/api/orders/${order.id}`, {
        action: "claim_payment",
        method,
      });
      setOrder(res.order);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't notify the restaurant — please tell staff directly.");
    }
  }

  function handleCashPayment() {
    setPaymentIntent("cash_pending");
    toast.success("Waiting for approval. Staff will collect payment shortly.");
    claimPayment("CASH");
  }

  function handlePayViaUpi() {
    if (!shop.upiId) return;
    const payeeName = shop.paymentDisplayName || shop.businessName;
    const upiUrl = `upi://pay?pa=${encodeURIComponent(shop.upiId)}&pn=${encodeURIComponent(payeeName)}&am=${remainingAmount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(order.billNumber)}`;
    window.open(upiUrl, "_self");
    setPaymentIntent("upi_confirm");
  }

  function handleConfirmUpiPaid() {
    setPaymentIntent("upi_pending");
    claimPayment("UPI");
  }

  function handleUpiPaymentFailed() {
    setPaymentIntent("idle");
    toast.error("Payment Failed or Cancelled.");
  }

  function handleTryAgain() {
    setPaymentIntent("idle");
  }

  async function handleCancelOrder() {
    setCancelling(true);
    try {
      const res = await api.patch<{ ok: boolean; order: OrderEventOrder }>(`/api/orders/${order.id}`, {
        action: "cancel",
      });
      setOrder(res.order);
      setDisplayItems(res.order.items);
      toast.success("Order cancelled");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't cancel the order");
    } finally {
      setCancelling(false);
      setCancelOpen(false);
    }
  }

  async function handleRequestBill() {
    if (!sessionId) return;
    setRequestingBill(true);
    try {
      const res = await api.patch<{ ok: boolean; session: TableSessionEventPayload }>(
        `/api/table-sessions/${sessionId}`,
        { action: "request_bill" }
      );
      setSession(res.session);
      toast.success("Bill requested — staff has been notified.");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't request the bill");
    } finally {
      setRequestingBill(false);
    }
  }

  async function handleDownloadPdf() {
    setDownloadingPdf(true);
    try {
      await generateInvoicePdf({
        shop,
        billNumber: order.billNumber,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        tableNumber: order.tableNumber,
        deliveryAddress: order.deliveryAddress,
        notes: order.notes,
        items: invoiceItems,
        bill: invoiceBill,
        charges: isTableOrder ? undefined : orderCharges,
        invoiceNumber,
        paymentStatus: isPaid ? "Paid" : "Unpaid",
        ownerApprovalStatus: ownerApprovalStatus ?? undefined,
      });
    } catch {
      toast.error("Couldn't generate the PDF — please try again.");
    } finally {
      setDownloadingPdf(false);
    }
  }

  async function handleShare() {
    const shareData = {
      title: `${shop.businessName} — Bill #${order.billNumber}`,
      text: `My order from ${shop.businessName} — Bill #${order.billNumber}, total ${formatCurrency(invoiceBill.grandTotal, shop.currency)}`,
      url: typeof window !== "undefined" ? window.location.href : undefined,
    };
    setSharing(true);
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share(shareData);
      } else if (typeof navigator !== "undefined" && navigator.clipboard && shareData.url) {
        await navigator.clipboard.writeText(shareData.url);
        toast.success("Invoice link copied to clipboard");
      }
    } catch (err) {
      // AbortError just means the user closed the native share sheet — not an error.
      if (err instanceof Error && err.name !== "AbortError") {
        toast.error("Couldn't share the invoice");
      }
    } finally {
      setSharing(false);
    }
  }

  const taxBreakdown = (order.taxBreakdown as TaxLine[] | null) ?? [];
  const orderCharges = (order.additionalCharges as { label: string; amount: number }[] | null) ?? [];
  const base = order.subtotal + order.taxTotal;
  // Table orders' running tab isn't scoped to charges here — see
  // billing.ts's getPayableTotal doc comment; a standalone order's own
  // charges (if any) are added on top of its discounted/sticker total.
  const finalTotal = (order.discountedTotal ?? base) + (isTableOrder ? 0 : (order.chargesTotal ?? 0));
  const isCancelled = order.status === "CANCELLED";
  const STEPS = order.deliveryAddress ? DELIVERY_STEPS : PICKUP_STEPS;
  const stepIndex = STEPS.findIndex((s) => s.status === order.status);
  // A "bill" implies a settled order — once confirmed, show the bill-specific
  // fields (customer name, payment status, thank-you, print) alongside the
  // still-live status stepper, rather than replacing it.
  const isConfirmedOrLater = !isCancelled && order.status !== "PENDING";
  const isPaid = session ? session.status === "PAID" : (order.paymentStatus ?? "PENDING") === "PAID" || order.status === "COMPLETED";
  // Table orders settle through the session's Final Bill flow (running total
  // across every round, via "Request bill" below) — per-round paidAmount
  // isn't the authoritative figure there, so the pay-now amount/actions only
  // apply to standalone (non-table) orders.
  const remainingAmount = Math.max(0, finalTotal - (order.paidAmount ?? 0));

  // For a table session, the invoice covers every accumulated round (sessionItems/sessionBill);
  // for a one-off order it's just this order's own items and totals. Referenced by
  // handleDownloadPdf/handleShare above, which only run after this has been assigned.
  const invoiceItems: InvoicePdfItem[] = isTableOrder && sessionItems ? sessionItems : displayItems;
  const invoiceBill: BillTotals = isTableOrder && sessionBill ? sessionBill : {
    subtotal: order.subtotal,
    taxLines: taxBreakdown,
    taxTotal: order.taxTotal,
    grandTotal: finalTotal,
  };
  // A session-scoped identifier distinct from this one round's Bill No. — derived
  // (no schema change) so multi-round table sessions have a stable invoice number
  // that covers every round, not just the one this tracker page happens to be for.
  const invoiceNumber = session ? `INV-${session.id.slice(-8).toUpperCase()}` : order.billNumber;
  const ownerApprovalStatus = session
    ? session.status === "PAID"
      ? "Approved"
      : session.status === "AWAITING_PAYMENT"
        ? "Pending"
        : "—"
    : null;

  // Reacts to the owner's decision on this order's payment claim, delivered
  // over the same SSE subscription (onUpdated) already wired above. Adjusted
  // during render (React's own recommended pattern for this — see
  // order-payment-modal.tsx's identical wasOpen/open comparison) rather than
  // in an effect, so it takes effect the same render the prop changes lands.
  const [lastClaimStatus, setLastClaimStatus] = useState(order.paymentClaimStatus);
  if (order.paymentClaimStatus !== lastClaimStatus) {
    setLastClaimStatus(order.paymentClaimStatus);
    if (order.paymentClaimStatus === "REJECTED") {
      setPaymentIntent("rejected");
    } else if (order.paymentClaimStatus === null && (paymentIntent === "cash_pending" || paymentIntent === "upi_pending")) {
      // Claim resolved (approved, possibly only partially) — drop back to
      // idle so the freshly-updated Payment Details card and, if anything's
      // still owed, a fresh Pay button show instead of a stale "waiting" state.
      setPaymentIntent("idle");
    }
  }

  const wasPaidRef = useRef(isPaid);
  useEffect(() => {
    if (isPaid && !wasPaidRef.current) {
      toast.success("Payment confirmed — thank you!");
      setPaymentIntent("idle");
    }
    wasPaidRef.current = isPaid;
  }, [isPaid]);

  useEffect(() => {
    // Only generate a UPI QR for standalone orders with a remaining balance —
    // table orders pay through the session Final Bill flow instead, and
    // there's nothing to show once fully paid.
    const shouldGenerate = !isTableOrder && !!shop.upiId && !shop.paymentQrImageUrl && remainingAmount > 0;
    const payeeName = shop.paymentDisplayName || shop.businessName;
    const upiUrl = `upi://pay?pa=${encodeURIComponent(shop.upiId ?? "")}&pn=${encodeURIComponent(payeeName)}&am=${remainingAmount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(order.billNumber)}`;
    let cancelled = false;
    const generate = shouldGenerate ? QRCode.toDataURL(upiUrl, { width: 220, margin: 1 }) : Promise.resolve(null);
    generate
      .then((url) => {
        if (!cancelled) setUpiQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setUpiQrDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [isTableOrder, shop.upiId, shop.paymentQrImageUrl, shop.paymentDisplayName, shop.businessName, remainingAmount, order.billNumber]);

  return (
    <div className="min-h-screen bg-muted/20 px-4 py-8 print:bg-white print:py-0">
      <div className="mx-auto max-w-md space-y-4">
        <div className="flex flex-col items-center gap-2 text-center">
          {shop.logoUrl ? (
            <Image
              src={shop.logoUrl}
              alt={shop.businessName}
              width={48}
              height={48}
              unoptimized
              className="rounded-full object-cover ring-2 ring-background shadow-sm"
            />
          ) : null}
          <p className="font-bold text-lg">{shop.businessName}</p>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground print:hidden">
            <span className="relative flex size-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
            </span>
            Live — updates automatically
          </div>
        </div>

        <div className="rounded-2xl border bg-card overflow-hidden print:border-0 print:shadow-none">
          <div className="px-5 py-4 border-b flex items-center justify-between gap-2">
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wide">Bill No.</p>
              <p className="font-mono font-semibold text-sm">{order.billNumber}</p>
              {isTableOrder && (
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Invoice: <span className="font-mono">{invoiceNumber}</span>
                </p>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {new Date(order.createdAt).toLocaleString(undefined, {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          </div>

          <div className="px-5 py-5">
            {isCancelled ? (
              <div className="flex items-center gap-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 px-4 py-3">
                <CircleX className="size-6 text-red-600 dark:text-red-400 shrink-0" />
                <div>
                  <p className="font-semibold text-sm text-red-700 dark:text-red-400">Order cancelled</p>
                  <p className="text-xs text-red-600/80 dark:text-red-400/80">
                    Contact the business if you weren&apos;t expecting this.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-start justify-between">
                {STEPS.map((step, i) => {
                  const Icon = step.icon;
                  const done = i < stepIndex;
                  const active = i === stepIndex;
                  return (
                    <div key={step.status} className="flex flex-1 flex-col items-center gap-1.5 text-center">
                      <div className="flex w-full items-center">
                        <div
                          className={cn(
                            "flex-1 h-0.5",
                            i === 0 ? "invisible" : done || active ? "bg-primary" : "bg-muted"
                          )}
                        />
                        <div
                          className={cn(
                            "flex size-8 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                            done
                              ? "bg-primary border-primary text-primary-foreground"
                              : active
                                ? "border-primary text-primary bg-primary/10"
                                : "border-muted text-muted-foreground"
                          )}
                        >
                          <Icon className="size-4" />
                        </div>
                        <div
                          className={cn(
                            "flex-1 h-0.5",
                            i === STEPS.length - 1 ? "invisible" : done ? "bg-primary" : "bg-muted"
                          )}
                        />
                      </div>
                      <span
                        className={cn(
                          "text-[11px] leading-tight",
                          active ? "font-semibold text-foreground" : "text-muted-foreground"
                        )}
                      >
                        {step.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {!isCancelled && order.estimatedReadyAt && !["READY", "COMPLETED", "DELIVERED"].includes(order.status) && (
            <div
              className={cn(
                "flex items-center gap-2 px-5 py-2.5 text-xs border-t",
                order.prepDelayFlag || now > new Date(order.estimatedReadyAt).getTime()
                  ? "bg-amber-50 text-amber-800 dark:bg-amber-900/20 dark:text-amber-300"
                  : "bg-muted/20 text-muted-foreground"
              )}
            >
              <Clock className="size-3.5 shrink-0" />
              {order.prepDelayFlag || now > new Date(order.estimatedReadyAt).getTime() ? (
                <span>
                  Running a little late — new expected ready time{" "}
                  {new Date(order.estimatedReadyAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </span>
              ) : (
                <span>
                  Expected ready by {new Date(order.estimatedReadyAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </span>
              )}
            </div>
          )}

          <div className="px-5 py-3 border-t bg-muted/20">
            <span
              data-testid="order-status-badge"
              className={cn(
                "inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium",
                isCancelled
                  ? "bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400"
                  : "bg-primary/10 text-primary border-primary/20"
              )}
            >
              {STATUS_LABELS[order.status] ?? order.status}
            </span>
          </div>

          {(order.customerName || order.tableNumber || order.deliveryAddress || order.notes) && (
            <div className="px-5 py-3 border-t space-y-1.5 text-sm">
              {order.customerName && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <User className="size-3.5 shrink-0" />
                  <span>{order.customerName}</span>
                </div>
              )}
              {order.tableNumber && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Hash className="size-3.5 shrink-0" />
                  <span>Table {order.tableNumber}</span>
                </div>
              )}
              {order.deliveryAddress && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <MapPin className="size-3.5 shrink-0" />
                  <span>{order.deliveryAddress}</span>
                </div>
              )}
              {order.deliveryAddress && (order.courierName || order.trackingNumber || order.trackingUrl) && (
                <div className="flex items-start gap-2 text-muted-foreground">
                  <Truck className="size-3.5 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <span>
                      {[order.courierName, order.trackingNumber].filter(Boolean).join(" · ") || "Tracking added"}
                    </span>
                    {order.trackingUrl && (
                      <a
                        href={order.trackingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block text-primary underline-offset-2 hover:underline"
                      >
                        Track shipment
                      </a>
                    )}
                    <p className="text-[11px] text-muted-foreground/70">Added manually by {shop.businessName} — not a live courier feed.</p>
                  </div>
                </div>
              )}
              {order.notes && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <StickyNote className="size-3.5 shrink-0" />
                  <span>{order.notes}</span>
                </div>
              )}
            </div>
          )}

          <div className="px-5 py-3 border-t space-y-2.5">
            {displayItems.map((item) => {
              const isOnlyItem = displayItems.length === 1;
              // Table orders are permanent once submitted — the stepper can
              // only go up from here, never down or to zero (no remove).
              const min = isTableOrder ? item.quantity : isOnlyItem ? 1 : 0;
              return (
                <div key={item.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="flex-1 min-w-0 truncate">{item.name}</span>
                  {isEditable ? (
                    <>
                      <span className="print:hidden">
                        <QtyStepper
                          size="sm"
                          value={item.quantity}
                          min={min}
                          max={100_000}
                          onChange={(q) => handleQuantityChange(item.id, q)}
                        />
                      </span>
                      <span className="hidden print:inline text-muted-foreground shrink-0">× {item.quantity}</span>
                    </>
                  ) : (
                    <span className="text-muted-foreground shrink-0">× {item.quantity}</span>
                  )}
                  <span className="font-medium shrink-0 w-16 text-right">
                    {formatCurrency(item.price * item.quantity, shop.currency)}
                  </span>
                </div>
              );
            })}
          </div>

          {session && sessionBill && (
            <div className="px-5 py-3 border-t bg-primary/5 flex items-center justify-between text-sm">
              <span className="font-medium flex items-center gap-1.5">
                <Receipt className="size-3.5 text-primary" /> Table running total
              </span>
              <span className="font-bold text-primary">{formatCurrency(sessionBill.grandTotal, shop.currency)}</span>
            </div>
          )}

          <div className="px-5 py-4 border-t bg-muted/20 space-y-1.5 text-sm">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span>{formatCurrency(order.subtotal, shop.currency)}</span>
            </div>
            {taxBreakdown.map((line) => (
              <div key={line.id} className="flex justify-between text-muted-foreground">
                <span>{line.name}</span>
                <span>{formatCurrency(line.amount, shop.currency)}</span>
              </div>
            ))}
            {order.discountType && order.discountedTotal !== null && (
              <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                <span>Discount{order.discountReason ? ` — ${order.discountReason}` : ""}</span>
                <span>−{formatCurrency(base - order.discountedTotal, shop.currency)}</span>
              </div>
            )}
            {!isTableOrder &&
              orderCharges.map((charge, i) => (
                <div key={`${charge.label}-${i}`} className="flex justify-between text-muted-foreground">
                  <span>{charge.label}</span>
                  <span>{formatCurrency(charge.amount, shop.currency)}</span>
                </div>
              ))}
            <div className="flex justify-between border-t pt-2 mt-1 font-bold text-base">
              <span className="flex items-center gap-1.5">
                <ReceiptText className="size-4 text-primary" /> Grand total
              </span>
              <span className="text-primary">{formatCurrency(finalTotal, shop.currency)}</span>
            </div>
          </div>
        </div>

        {isConfirmedOrLater && (
          <div className="rounded-2xl border bg-card overflow-hidden print:border-0 print:shadow-none">
            <div className="px-5 py-3 flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Payment status</span>
              <span className={cn("font-semibold", isPaid ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400")}>
                {isPaid ? "Paid" : order.paymentStatus === "PARTIALLY_PAID" ? "Partially Paid" : "Unpaid"}
              </span>
            </div>
            {!isTableOrder && (
              <div className="px-5 py-3 border-t space-y-1.5 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <span>Total</span>
                  <span className="font-medium text-foreground">{formatCurrency(finalTotal, shop.currency)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Paid</span>
                  <span className="font-medium text-foreground">{formatCurrency(order.paidAmount ?? 0, shop.currency)}</span>
                </div>
                <div className="flex justify-between font-semibold">
                  <span>Remaining</span>
                  <span className={remainingAmount > 0 ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"}>
                    {formatCurrency(remainingAmount, shop.currency)}
                  </span>
                </div>
                {!!order.totalRefunded && order.totalRefunded > 0 && (
                  <>
                    <div className="flex justify-between text-muted-foreground">
                      <span>Refund</span>
                      <span className="font-medium text-foreground">{formatCurrency(order.totalRefunded, shop.currency)}</span>
                    </div>
                    <div className="flex justify-between font-semibold">
                      <span>Net Paid</span>
                      <span>{formatCurrency((order.paidAmount ?? 0) - order.totalRefunded, shop.currency)}</span>
                    </div>
                  </>
                )}
              </div>
            )}
            {ownerApprovalStatus && (
              <div className="px-5 py-3 border-t flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Owner approval status</span>
                <span
                  className={cn(
                    "font-semibold",
                    ownerApprovalStatus === "Approved" ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"
                  )}
                >
                  {ownerApprovalStatus}
                </span>
              </div>
            )}
            <div className="px-5 py-4 border-t text-center">
              <p className="text-sm font-medium">Thank you for your order!</p>
              <p className="text-xs text-muted-foreground mt-0.5">We hope to see you again soon.</p>
            </div>
            <div className="px-5 pb-4 space-y-2 print:hidden">
              <Button variant="outline" className="h-9 w-full gap-1.5" onClick={() => window.print()}>
                <Printer className="size-4" /> Print bill
              </Button>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="h-9 flex-1 gap-1.5"
                  disabled={downloadingPdf}
                  onClick={handleDownloadPdf}
                >
                  <Download className="size-4" /> {downloadingPdf ? "Generating…" : "Download PDF"}
                </Button>
                <Button
                  variant="outline"
                  className="h-9 flex-1 gap-1.5"
                  disabled={sharing}
                  onClick={handleShare}
                >
                  <Share2 className="size-4" /> {sharing ? "Sharing…" : "Share"}
                </Button>
              </div>
            </div>
          </div>
        )}

        {!isTableOrder && (
          <OrderReturnsSection
            orderId={order.id}
            billNumber={order.billNumber}
            orderStatus={order.status}
            returnPolicyEnabledAtCompletion={order.returnPolicyEnabledAtCompletion}
            returnDeadline={order.returnDeadline}
            items={displayItems}
            subtotal={order.subtotal}
            taxTotal={order.taxTotal}
            grandTotal={order.grandTotal}
            discountedTotal={order.discountedTotal}
            currency={shop.currency}
            returns={returns}
            onReturnsChange={setReturns}
          />
        )}

        {order.status === "COMPLETED" && (
          <RateOrderWidget orderId={order.id} businessName={shop.businessName} review={review} onSaved={setReview} />
        )}

        {/* Payment — customer-initiated, order workflow status stays owner-only.
            Table orders pay through the "Request bill" flow below instead. */}
        {!isTableOrder && isConfirmedOrLater && remainingAmount > 0 && (
          <div className="print:hidden">
            {paymentIntent === "cash_pending" ? (
              <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-800 px-4 py-4 flex flex-col items-center gap-2 text-center">
                <Loader2 className="size-5 animate-spin text-amber-600 dark:text-amber-400" />
                <p className="text-sm font-medium text-amber-800 dark:text-amber-400">Waiting for staff approval.</p>
                <p className="text-xs text-amber-700/80 dark:text-amber-400/80">
                  Let the staff know you&apos;re paying by cash — they&apos;ll confirm it here.
                </p>
              </div>
            ) : paymentIntent === "upi_confirm" ? (
              <div className="rounded-xl border bg-card px-4 py-4 flex flex-col items-center gap-3 text-center">
                <p className="text-sm font-medium">Have you completed the payment?</p>
                <div className="flex w-full gap-2">
                  <Button className="h-10 flex-1 bg-emerald-600 text-white hover:bg-emerald-700" onClick={handleConfirmUpiPaid}>
                    I&apos;ve Paid
                  </Button>
                  <Button variant="outline" className="h-10 flex-1" onClick={handleUpiPaymentFailed}>
                    Failed / Cancelled
                  </Button>
                </div>
              </div>
            ) : paymentIntent === "upi_pending" ? (
              <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-800 px-4 py-4 flex flex-col items-center gap-2 text-center">
                <Loader2 className="size-5 animate-spin text-amber-600 dark:text-amber-400" />
                <p className="text-sm font-medium text-amber-800 dark:text-amber-400">Payment Pending</p>
                <p className="text-xs text-amber-700/80 dark:text-amber-400/80">Waiting for the store to confirm your payment.</p>
              </div>
            ) : paymentIntent === "rejected" ? (
              <div className="rounded-xl border border-red-300 bg-red-50 dark:bg-red-900/20 dark:border-red-800 px-4 py-4 flex flex-col items-center gap-3 text-center">
                <CircleX className="size-6 text-red-600 dark:text-red-400" />
                <div>
                  <p className="text-sm font-medium text-red-700 dark:text-red-400">Payment Failed</p>
                  <p className="text-xs text-red-600/80 dark:text-red-400/80 mt-0.5">
                    The restaurant couldn&apos;t confirm your payment{order.paymentClaimMethod ? ` via ${order.paymentClaimMethod === "UPI" ? "UPI" : "Cash"}` : ""}. Please try again.
                  </p>
                </div>
                <Button className="h-10 w-full" onClick={handleTryAgain}>
                  Try Again
                </Button>
              </div>
            ) : (
              <PaymentOptions
                shop={shop}
                grandTotal={remainingAmount}
                upiQrDataUrl={upiQrDataUrl}
                onPayViaUpi={handlePayViaUpi}
                onPayCash={handleCashPayment}
              />
            )}
          </div>
        )}

        {isEditable && !isTableOrder && (
          <div className="flex gap-2 print:hidden">
            <Button
              variant="outline"
              className="h-10 flex-1 gap-1.5 text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
              onClick={() => setCancelOpen(true)}
            >
              <Ban className="size-4" /> Cancel order
            </Button>
          </div>
        )}

        {session && session.status === "ACTIVE" && (
          <Button
            variant="outline"
            className="h-10 w-full gap-1.5 print:hidden"
            disabled={requestingBill}
            onClick={handleRequestBill}
          >
            <Receipt className="size-4" /> {requestingBill ? "Requesting…" : "Request bill"}
          </Button>
        )}

        {session && session.status === "AWAITING_PAYMENT" && (
          <p className="text-center text-xs text-muted-foreground print:hidden">
            Bill requested — staff has been notified.
          </p>
        )}

        {shop.address || shop.phone ? (
          <p className="text-center text-xs text-muted-foreground">
            {[shop.address, shop.phone].filter(Boolean).join(" · ")}
          </p>
        ) : null}
      </div>

      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="Cancel this order?"
        description="This can't be undone. The business will be notified immediately."
        confirmLabel={cancelling ? "Cancelling…" : "Yes, cancel it"}
        destructive
        onConfirm={handleCancelOrder}
      />
    </div>
  );
}
