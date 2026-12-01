import { NextResponse } from "next/server";
import { z } from "zod";
import { requireShopActor, actorAuditFields, type ShopActor } from "@/lib/middleware/shop-actor";
import { assertStaffActionAllowed, ORDER_ACTIONS_BY_ROLE } from "@/lib/middleware/staff-permissions";
import { toSafeHttpUrl } from "@/lib/utils/safe-url";
import { assertFeatureEnabled } from "@/lib/services/business/feature-permission";
import { handleApiError, NotFoundError, ConflictError } from "@/lib/middleware/api-utils";
import { processOrderPaidRewards, voidPendingCashbackRedemption, reverseCashbackIfCredited } from "@/lib/services/loyalty/rewards";
import { buildReturnPolicySnapshot } from "@/lib/services/returns/return-eligibility";
import { writeAuditLog, extractRequestMeta } from "@/lib/services/business/audit-log";
import { db } from "@/lib/database/db";
import { calculateBill, getPayableTotal } from "@/lib/services/orders/billing";
import { resolveOrderItems } from "@/lib/services/orders/order-items";
import { recomputePaymentStatus } from "@/lib/services/orders/order-payment-status";
import { sendOrderStatusNotification } from "@/lib/services/notifications/push";
import { createNotification } from "@/lib/services/notifications/notification";
import { triggerAutoPrintForCompletedOrder } from "@/lib/services/print/auto-print";
import { publishOrderEvent, toOrderEvent, toAdminOrderEvent } from "@/lib/server/order-events";
import {
  ORDER_STATUSES,
  PAYMENT_METHODS,
  CANCEL_REASONS,
  getNextStatuses,
  canCancel,
  deriveOrderType,
  type OrderStatus,
} from "@/lib/status/order-status";
import { getPrepTimeSettings, calculatePrepEstimate } from "@/lib/services/display/prep-time";
import type { Prisma } from "@/generated/prisma/client";

const PAYMENT_METHOD_VALUES = PAYMENT_METHODS.map((m) => m.value) as [string, ...string[]];

const editItemsSchema = z
  .object({
    action: z.literal("edit_items"),
    // quantity: 0 removes the item entirely. price is an optional manual
    // override — omitted, it falls back to the item's existing frozen price
    // (unchanged behavior for the item-only modal, which never sends it).
    items: z
      .array(z.object({ id: z.string(), quantity: z.number().int().min(0), price: z.number().min(0).optional() }))
      .default([]),
    // Products not yet on this order — name/costPrice always resolved
    // server-side, never trusted from the client (same rule resolveOrderItems
    // already enforces for customer-facing order creation). price is an
    // optional manual override of the resolved product's selling price.
    newItems: z
      .array(z.object({ productId: z.string(), quantity: z.number().int().positive(), price: z.number().min(0).optional() }))
      .default([]),
    // The following are only ever sent by the inline "Full Edit Mode" panel
    // — the item-only modal never includes them.
    customerName: z.string().trim().min(1).max(120).optional(),
    paymentMethod: z.enum(PAYMENT_METHOD_VALUES).optional(),
    // "Order type" isn't a stored column — see deriveOrderType() in
    // order-status.ts. Translated into tableNumber/deliveryAddress below.
    orderType: z.enum(["Takeaway", "Dine-in", "Delivery"]).optional(),
    tableNumber: z.string().trim().max(20).optional(),
    deliveryAddress: z.string().trim().max(300).optional(),
  })
  .refine((v) => v.orderType !== "Dine-in" || !!v.tableNumber, {
    message: "Table number is required for Dine-in orders",
  })
  .refine((v) => v.orderType !== "Delivery" || !!v.deliveryAddress, {
    message: "Delivery address is required for Delivery orders",
  });

const updateOrderSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("status"), status: z.enum(ORDER_STATUSES as [string, ...string[]]) }),
  z.object({
    action: z.literal("discount"),
    discountType: z.enum(["PERCENTAGE", "FIXED"]),
    discountValue: z.number().positive().max(100_000),
    discountReason: z.string().trim().max(200).optional(),
  }),
  z.object({ action: z.literal("remove_discount") }),
  z.object({ action: z.literal("priority"), priorityFlag: z.enum(["VIP", "RUSH"]).nullable() }),
  z.object({
    action: z.literal("flag_delayed"),
    extraMinutes: z.number().int().min(1).max(120).optional(),
    note: z.string().trim().max(200).optional(),
  }),
  z.object({
    action: z.literal("mark_paid"),
    paymentMethod: z.enum(PAYMENT_METHOD_VALUES),
    paidAmount: z.number().min(0).optional(),
    transactionReference: z.string().trim().max(100).optional(),
    paymentNote: z.string().trim().max(200).optional(),
  }),
  z.object({
    action: z.literal("mark_refunded"),
    note: z.string().trim().max(200).optional(),
  }),
  z.object({ action: z.literal("reject_payment_claim") }),
  z.object({
    action: z.literal("cancel"),
    reason: z.enum([...CANCEL_REASONS]),
    note: z.string().trim().max(300).optional(),
  }),
  z.object({
    action: z.literal("note"),
    ownerNote: z.string().trim().max(1000),
  }),
  z.object({
    action: z.literal("update_delivery"),
    courierName: z.string().trim().max(80).optional(),
    trackingNumber: z.string().trim().max(80).optional(),
    // Manually entered by the Owner/staff — no courier API integration
    // exists. Must be http(s) only; javascript:/data:/etc. are rejected.
    trackingUrl: z
      .string()
      .trim()
      .max(500)
      .optional()
      .refine((v) => !v || toSafeHttpUrl(v) !== null, { message: "Tracking URL must be a valid http(s) link" }),
  }),
]);

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireShopActor();
    const { id } = await params;

    const order = await db.order.findFirst({
      where: { id, shopId: actor.shopId },
      include: {
        items: true,
        statusEvents: { orderBy: { changedAt: "asc" } },
        paymentRecords: { orderBy: { createdAt: "asc" } },
        returnRequests: { select: { status: true, requestedRefundAmount: true, items: { select: { quantity: true } } } },
      },
    });
    if (!order) throw new NotFoundError("Order not found");

    return NextResponse.json(toAdminOrderEvent(order));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireShopActor([], { requireActiveSubscription: true });
    const { id } = await params;
    const body = await request.json();

    const existing = await db.order.findFirst({ where: { id, shopId: actor.shopId } });
    if (!existing) throw new NotFoundError("Order not found");

    // Support both old { status } format and new { action } format for backward compat.
    let data: Record<string, unknown>;
    let statusEventStatus: string | null = null;
    let auditEntry: { action: "ORDER_MARKED_PAID" | "ORDER_CANCELLED" | "ORDER_PREP_DELAYED"; metadata: Record<string, unknown> } | null = null;
    let pendingPrepEstimateEvent: { estimatedMinutes: number; estimatedReadyAt: Date; reason: string } | null = null;
    let delayNotification: { estimatedReadyAt: Date } | null = null;
    let newPaymentRecord: {
      shopId: string;
      orderId: string;
      amount: number;
      method: string;
      transactionReference: string | null;
      note: string | null;
      recordedBy: string;
    } | null = null;
    let shouldVoidPendingCashback = false;
    let shouldProcessPaidRewards = false;
    let shouldReverseCashback = false;
    // Optimistic-concurrency guard for mark_paid only — set to the
    // paidAmount `existing` had when THIS request read it. Two
    // near-simultaneous mark_paid requests (double-click, client retry) both
    // read the same "before" paidAmount and would otherwise both compute a
    // positive collectedNow and both log a PaymentRecord for the same money.
    // Conditioning the write on paidAmount still matching that reads lets
    // only the first writer actually commit; the second gets a 409 instead
    // of silently double-counting a payment.
    let requirePaidAmountMatch: Prisma.Decimal | null | undefined = undefined;

    if ("action" in body && body.action === "edit_items") {
      // Parsed separately — a .refine() (needed for the order-type/table
      // /delivery-address combo check) can't be a member of a
      // discriminatedUnion, so this one action is validated on its own.
      const parsed = editItemsSchema.parse(body);
      assertStaffActionAllowed(actor, "edit_items", ORDER_ACTIONS_BY_ROLE, "orders");
      return handleEditItems(id, parsed, existing, actor, request);
    }

    if ("action" in body) {
      const parsed = updateOrderSchema.parse(body);
      assertStaffActionAllowed(actor, parsed.action, ORDER_ACTIONS_BY_ROLE, "orders");

      if (parsed.action === "status") {
        const allowed = getNextStatuses(existing);
        if (!allowed.includes(parsed.status as (typeof allowed)[number])) {
          return NextResponse.json(
            { error: `Order can't move from ${existing.status} to ${parsed.status}.` },
            { status: 409 }
          );
        }
        data = { status: parsed.status };
        statusEventStatus = parsed.status;

        if (existing.returnDeadline == null) {
          const returnPolicyShop = await db.shop.findUnique({
            where: { id: actor.shopId },
            select: { returnPolicyEnabled: true, returnWindowDays: true },
          });
          const snapshot = returnPolicyShop
            ? buildReturnPolicySnapshot(returnPolicyShop, existing, parsed.status as OrderStatus)
            : null;
          if (snapshot) data = { ...data, ...snapshot };
        }

        // Preparation-time estimate — set once, the first time an order is
        // accepted (spec §4's "Order accepted: 7:00 PM, Estimated prep: 20
        // min" example). Recalculated later only via the "flag_delayed"
        // action, never silently overwritten by a later status change.
        if (parsed.status === "CONFIRMED" && !existing.acceptedAt) {
          const acceptedAt = new Date();
          const [prepShop, itemsForEstimate] = await Promise.all([
            db.shop.findUnique({ where: { id: actor.shopId }, select: { prepTimeSettings: true, timezone: true } }),
            db.orderItem.findMany({
              where: { orderId: id },
              select: { quantity: true, product: { select: { prepTimeMinutes: true, category: { select: { prepTimeMinutes: true } } } } },
            }),
          ]);
          const settings = getPrepTimeSettings(prepShop?.prepTimeSettings);
          const estimate = calculatePrepEstimate({
            items: itemsForEstimate.map((item: (typeof itemsForEstimate)[number]) => ({
              quantity: item.quantity,
              resolvedPrepTimeMinutes: item.product?.prepTimeMinutes ?? item.product?.category?.prepTimeMinutes ?? null,
            })),
            orderType: deriveOrderType(existing),
            settings,
            timezone: prepShop?.timezone ?? "Asia/Kolkata",
            now: acceptedAt,
          });
          const estimatedReadyAt = new Date(acceptedAt.getTime() + estimate.totalMinutes * 60_000);
          data = {
            ...data,
            acceptedAt,
            estimatedPrepMinutes: estimate.totalMinutes,
            estimatedReadyAt,
          };
          pendingPrepEstimateEvent = { estimatedMinutes: estimate.totalMinutes, estimatedReadyAt, reason: "initial" };
        }

        if (parsed.status === "READY" && !existing.actualReadyAt) {
          data = { ...data, actualReadyAt: new Date() };
        }
      } else if (parsed.action === "flag_delayed") {
        if (!["PENDING", "CONFIRMED", "PREPARING"].includes(existing.status)) {
          return NextResponse.json(
            { error: "Only an order that's still being prepared can be flagged delayed." },
            { status: 409 }
          );
        }
        const prepShop = await db.shop.findUnique({ where: { id: actor.shopId }, select: { prepTimeSettings: true } });
        const settings = getPrepTimeSettings(prepShop?.prepTimeSettings);
        const extraMinutes = parsed.extraMinutes ?? settings.bufferMinutes;
        const baseFrom = existing.estimatedReadyAt ?? new Date();
        const estimatedReadyAt = new Date(baseFrom.getTime() + extraMinutes * 60_000);
        const estimatedPrepMinutes = (existing.estimatedPrepMinutes ?? settings.defaultMinutes) + extraMinutes;
        data = {
          prepDelayFlag: true,
          estimatedReadyAt,
          estimatedPrepMinutes,
        };
        pendingPrepEstimateEvent = { estimatedMinutes: estimatedPrepMinutes, estimatedReadyAt, reason: "delay_flagged" };
        delayNotification = { estimatedReadyAt };
        auditEntry = { action: "ORDER_PREP_DELAYED", metadata: { extraMinutes, note: parsed.note } };
      } else if (parsed.action === "cancel") {
        if (!canCancel(existing)) {
          return NextResponse.json(
            { error: "This order can no longer be cancelled." },
            { status: 409 }
          );
        }
        data = {
          status: "CANCELLED",
          cancelReason: parsed.note ? `${parsed.reason}: ${parsed.note}` : parsed.reason,
          cancelledAt: new Date(),
          cancelledBy: actor.actorId,
        };
        statusEventStatus = "CANCELLED";
        auditEntry = { action: "ORDER_CANCELLED", metadata: { reason: parsed.reason, note: parsed.note } };
        shouldVoidPendingCashback = true;
      } else if (parsed.action === "mark_refunded") {
        if (existing.status !== "CANCELLED" || !["PAID", "PARTIALLY_PAID"].includes(existing.paymentStatus)) {
          return NextResponse.json(
            { error: "Only a cancelled, previously-paid order can be marked refunded." },
            { status: 409 }
          );
        }
        data = {
          paymentStatus: "REFUNDED",
          ownerNote: parsed.note
            ? [existing.ownerNote, `Refunded: ${parsed.note}`].filter(Boolean).join("\n")
            : existing.ownerNote,
        };
        shouldReverseCashback = true;
      } else if (parsed.action === "note") {
        data = { ownerNote: parsed.ownerNote };
      } else if (parsed.action === "discount") {
        if (existing.couponId) {
          return NextResponse.json(
            { error: "This order already has a coupon discount — it can't be combined with a manual one." },
            { status: 409 }
          );
        }
        const subtotal = Number(existing.subtotal);
        const taxTotal = Number(existing.taxTotal);
        const base = subtotal + taxTotal;
        const discount =
          parsed.discountType === "PERCENTAGE"
            ? (base * parsed.discountValue) / 100
            : parsed.discountValue;

        if (discount > base) {
          return NextResponse.json(
            { error: "Discount cannot exceed the order total" },
            { status: 400 }
          );
        }

        data = {
          discountType: parsed.discountType,
          discountValue: parsed.discountValue,
          discountReason: parsed.discountReason ?? null,
          discountedTotal: Math.max(0, base - discount),
        };
      } else if (parsed.action === "remove_discount") {
        if (existing.couponId) {
          return NextResponse.json(
            { error: "Coupon discounts can't be removed here — cancel the order instead if needed." },
            { status: 409 }
          );
        }
        data = {
          discountType: null,
          discountValue: null,
          discountReason: null,
          discountedTotal: null,
        };
      } else if (parsed.action === "mark_paid") {
        const finalTotal = getPayableTotal({
          grandTotal: Number(existing.grandTotal),
          discountedTotal: existing.discountedTotal == null ? null : Number(existing.discountedTotal),
          chargesTotal: existing.chargesTotal == null ? null : Number(existing.chargesTotal),
        });
        const paidAmount = parsed.paidAmount ?? finalTotal;
        const previouslyPaid = Number(existing.paidAmount ?? 0);
        requirePaidAmountMatch = existing.paidAmount;
        data = {
          paymentMethod: parsed.paymentMethod,
          paymentStatus: paidAmount + 0.005 >= finalTotal ? "PAID" : "PARTIALLY_PAID",
          paidAmount,
          transactionReference: parsed.transactionReference || null,
          paymentConfirmedBy: actor.actorId,
          paymentConfirmedAt: new Date(),
          // A real recorded payment resolves any pending customer claim,
          // however it was triggered (quick-approve or the full modal).
          paymentClaimStatus: null,
          paymentClaimMethod: null,
          paymentClaimAt: null,
        };
        shouldProcessPaidRewards = data.paymentStatus === "PAID";
        // The amount actually collected THIS transaction — paidAmount is the
        // new cumulative total, not a delta — logged as its own history row
        // only when it represents real new money (not just correcting the
        // method/reference on an unchanged amount).
        const collectedNow = paidAmount - previouslyPaid;
        if (collectedNow > 0.005) {
          newPaymentRecord = {
            shopId: actor.shopId,
            orderId: id,
            amount: collectedNow,
            method: parsed.paymentMethod,
            transactionReference: parsed.transactionReference || null,
            note: parsed.paymentNote || null,
            recordedBy: actor.actorId,
          };
        }
        auditEntry = {
          action: "ORDER_MARKED_PAID",
          metadata: { paymentMethod: parsed.paymentMethod, paidAmount, paymentStatus: data.paymentStatus },
        };
      } else if (parsed.action === "reject_payment_claim") {
        if (existing.paymentClaimStatus !== "PENDING") {
          return NextResponse.json({ error: "There's no pending payment claim to reject." }, { status: 409 });
        }
        data = { paymentClaimStatus: "REJECTED" };
      } else if (parsed.action === "update_delivery") {
        await assertFeatureEnabled(actor.shopId, "delivery");
        data = {
          courierName: parsed.courierName?.trim() || null,
          trackingNumber: parsed.trackingNumber?.trim() || null,
          trackingUrl: parsed.trackingUrl ? toSafeHttpUrl(parsed.trackingUrl) : null,
        };
      } else {
        // priority
        data = { priorityFlag: parsed.priorityFlag };
      }
    } else {
      // Legacy format: { status }
      assertStaffActionAllowed(actor, "status", ORDER_ACTIONS_BY_ROLE, "orders");
      const statusSchema = z.object({ status: z.enum(ORDER_STATUSES as [string, ...string[]]) });
      const { status } = statusSchema.parse(body);
      const allowed = getNextStatuses(existing);
      if (!allowed.includes(status as (typeof allowed)[number])) {
        return NextResponse.json(
          { error: `Order can't move from ${existing.status} to ${status}.` },
          { status: 409 }
        );
      }
      data = { status };
      statusEventStatus = status;
    }

    // `data` is built dynamically per-action above, so it can't line up with
    // Prisma's precise OrderUpdateInput type — same cast the rest of this
    // route already relied on before this change.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let updated: any;
    if (requirePaidAmountMatch !== undefined) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const result = await (db.order as any).updateMany({ where: { id, paidAmount: requirePaidAmountMatch }, data });
      if (result.count === 0) {
        throw new ConflictError("This order's payment was just updated by someone else — refresh and try again.");
      }
      updated = await db.order.findUniqueOrThrow({ where: { id }, include: { items: true } });
    } else {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      updated = await (db.order as any).update({ where: { id }, data, include: { items: true } });
    }

    if (shouldProcessPaidRewards) {
      await db.$transaction((tx: Prisma.TransactionClient) => processOrderPaidRewards(tx, updated));
    }
    if (shouldVoidPendingCashback) {
      await db.$transaction((tx: Prisma.TransactionClient) => voidPendingCashbackRedemption(tx, id));
    }
    if (shouldReverseCashback) {
      await db.$transaction((tx: Prisma.TransactionClient) => reverseCashbackIfCredited(tx, id));
    }

    if (newPaymentRecord) {
      await db.paymentRecord.create({ data: newPaymentRecord });
    }
    const paymentRecords = await db.paymentRecord.findMany({
      where: { orderId: id },
      orderBy: { createdAt: "asc" },
    });

    if (statusEventStatus) {
      await db.orderStatusEvent.create({
        data: {
          orderId: id,
          status: statusEventStatus as Prisma.OrderStatusEventCreateInput["status"],
          changedBy: actor.actorId,
        },
      });
    }
    const statusEvents = await db.orderStatusEvent.findMany({
      where: { orderId: id },
      orderBy: { changedAt: "asc" },
    });

    if (pendingPrepEstimateEvent) {
      await db.orderPrepEstimateEvent.create({
        data: {
          orderId: id,
          estimatedReadyAt: pendingPrepEstimateEvent.estimatedReadyAt,
          estimatedMinutes: pendingPrepEstimateEvent.estimatedMinutes,
          reason: pendingPrepEstimateEvent.reason,
          setBy: actor.actorId,
        },
      });
    }

    if (delayNotification) {
      createNotification(existing.shopId, {
        type: "ORDER_STATUS_CHANGED",
        title: `Order #${existing.billNumber} — Delayed`,
        body: `New estimated ready time: ${delayNotification.estimatedReadyAt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`,
        link: `/admin/orders/${id}`,
      }).catch(() => {});
    }

    // Fire-and-forget push notification on status change
    if ("status" in data && typeof data.status === "string") {
      sendOrderStatusNotification(existing.shopId, {
        billNumber: existing.billNumber,
        status: data.status,
        orderId: id,
      }).catch(() => {});

      createNotification(existing.shopId, {
        type: "ORDER_STATUS_CHANGED",
        title: `Order #${existing.billNumber} — ${data.status}`,
        body: `Status updated to ${data.status.toLowerCase()}`,
        link: `/admin/orders/${id}`,
      }).catch(() => {});

      if (data.status === "COMPLETED") {
        triggerAutoPrintForCompletedOrder(existing.shopId, id).catch(() => {});
      }
    }

    publishOrderEvent(existing.shopId, { type: "order.updated", order: toOrderEvent(updated) });

    if (auditEntry) {
      const { ipAddress, userAgent, requestId } = extractRequestMeta(request);
      writeAuditLog({
        action: auditEntry.action,
        ...actorAuditFields(actor),
        targetType: "order",
        targetId: id,
        shopId: actor.shopId,
        metadata: { ...auditEntry.metadata, billNumber: existing.billNumber },
        ipAddress,
        userAgent,
        requestId,
      });
    }

    return NextResponse.json(toAdminOrderEvent({ ...updated, statusEvents, paymentRecords }));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireShopActor(["MANAGER"], { requireActiveSubscription: true });
    const { id } = await params;
    const order = await db.order.findFirst({ where: { id, shopId: actor.shopId } });
    if (!order) throw new NotFoundError("Order not found");
    await db.order.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}

async function handleEditItems(
  orderId: string,
  parsed: {
    items: { id: string; quantity: number; price?: number }[];
    newItems: { productId: string; quantity: number; price?: number }[];
    customerName?: string;
    paymentMethod?: string;
    orderType?: "Takeaway" | "Dine-in" | "Delivery";
    tableNumber?: string;
    deliveryAddress?: string;
  },
  existing: NonNullable<Awaited<ReturnType<typeof db.order.findFirst>>>,
  actor: ShopActor,
  request: Request
) {
  try {
    const { items: updates, newItems, customerName, paymentMethod, orderType, tableNumber, deliveryAddress } = parsed;
    const shopId = existing.shopId;

    // Order type isn't a stored column (see deriveOrderType() in
    // order-status.ts) — changing it away from Delivery once an order is
    // already mid-delivery-flow would strand it with no valid next status,
    // since the non-delivery flow doesn't contain OUT_FOR_DELIVERY/DELIVERED
    // at all. Enforced here, not just hidden in the UI.
    if (orderType && (existing.status === "OUT_FOR_DELIVERY" || existing.status === "DELIVERED")) {
      throw new ConflictError("Order type can't be changed once the order is out for delivery.");
    }

    // A line with any return history must stay immutable — its frozen
    // price/quantity is what a ReturnItem snapshot and refund figure are
    // computed against, and ReturnItem.orderItemId uses onDelete: Restrict,
    // so an unguarded delete here would otherwise surface as a raw Prisma
    // FK-constraint error instead of a clean message.
    if (updates.length > 0) {
      const targetedIds = updates.map((u) => u.id);
      const itemsWithReturns = await db.orderItem.findMany({
        where: { id: { in: targetedIds }, orderId, returnedQuantity: { gt: 0 } },
        select: { id: true, name: true },
      });
      if (itemsWithReturns.length > 0) {
        throw new ConflictError(
          `${itemsWithReturns.map((i: (typeof itemsWithReturns)[number]) => i.name).join(", ")} has return history and can't be edited.`
        );
      }
    }

    const taxes = await db.tax.findMany({ where: { shopId, isEnabled: true } });
    // Real product data only — never a client-sent name/price (price CAN be
    // overridden, but only the selling price — costPrice always comes from
    // the real product record so profit-margin reporting stays accurate).
    // Read outside the transaction since it's a plain lookup, same as the
    // customer-facing order route's resolveOrderItems call.
    const resolvedNewItems = newItems.length > 0 ? await resolveOrderItems(shopId, newItems) : [];
    const newItemPriceOverrides = new Map(newItems.map((i) => [i.productId, i.price]));

    const updated = await db.$transaction(async (tx: Prisma.TransactionClient) => {
      // Apply quantity/price changes — delete items with qty 0. Every item id
      // is re-checked against orderId here so a caller can't reference an
      // OrderItem belonging to a different order (or another shop's order).
      for (const u of updates) {
        if (u.quantity === 0) {
          await tx.orderItem.deleteMany({ where: { id: u.id, orderId } });
        } else {
          const item = await tx.orderItem.findFirst({ where: { id: u.id, orderId } });
          if (item) {
            const price = u.price ?? Number(item.price);
            await tx.orderItem.update({
              where: { id: u.id },
              data: { quantity: u.quantity, price, lineTotal: price * u.quantity },
            });
          }
        }
      }

      // Merge a newly-added product into its existing line rather than a
      // second row for the same item (brief's "don't duplicate the line"
      // rule) — the merged quantity keeps that line's original frozen
      // price rather than mixing in the product's current price, unless a
      // manual override was supplied for this add.
      for (const item of resolvedNewItems) {
        const overridePrice = newItemPriceOverrides.get(item.productId);
        const existingLine = await tx.orderItem.findFirst({ where: { orderId, productId: item.productId } });
        if (existingLine) {
          const newQuantity = existingLine.quantity + item.quantity;
          const price = overridePrice ?? Number(existingLine.price);
          await tx.orderItem.update({
            where: { id: existingLine.id },
            data: { quantity: newQuantity, price, lineTotal: price * newQuantity },
          });
        } else {
          const price = overridePrice ?? item.price;
          await tx.orderItem.create({
            data: {
              orderId,
              productId: item.productId,
              name: item.name,
              price,
              costPrice: item.costPrice,
              quantity: item.quantity,
              lineTotal: price * item.quantity,
            },
          });
        }
      }

      // Recalculate totals from the final item set.
      const remaining = await tx.orderItem.findMany({
        where: { orderId },
        include: { product: { select: { categoryId: true } } },
      });

      const lineItems = remaining.map((item: (typeof remaining)[number]) => ({
        id: item.productId ?? item.name,
        name: item.name,
        price: Number(item.price),
        quantity: item.quantity,
        categoryId: item.product?.categoryId ?? "",
      }));

      const bill = calculateBill(
        lineItems,
        taxes.map((t: (typeof taxes)[number]) => ({ ...t, value: Number(t.value) }))
      );

      // A manual (non-coupon) discount is recomputed against the new base
      // so it doesn't go stale. A coupon's discount amount is left exactly
      // as-is — re-validating coupon eligibility against a changed cart is
      // out of scope (mirrors remove_discount's existing refusal to touch
      // coupon-based orders).
      let discountedTotal = existing.discountedTotal != null ? Number(existing.discountedTotal) : null;
      if (existing.discountType && !existing.couponId) {
        const base = bill.subtotal + bill.taxTotal;
        const discount =
          existing.discountType === "PERCENTAGE"
            ? (base * Number(existing.discountValue)) / 100
            : Number(existing.discountValue);
        discountedTotal = Math.max(0, base - discount);
      }

      // Payment status must track paidAmount vs. the (possibly now
      // different) total, in both directions — a PAID order whose total
      // grew becomes PARTIALLY_PAID, and one that's PARTIALLY_PAID can
      // become PAID again if items are removed and what's already collected
      // now covers the reduced total. Only kicks in once something has
      // actually been paid (paidAmount > 0) — an order nobody has paid
      // anything on yet stays PENDING regardless of item changes, and a
      // REFUNDED order is a terminal state left untouched either way.
      // paidAmount itself and PaymentRecord history are never modified here.
      const finalTotal = getPayableTotal({
        grandTotal: bill.grandTotal,
        discountedTotal,
        chargesTotal: existing.chargesTotal == null ? null : Number(existing.chargesTotal),
      });
      const paidAmount = Number(existing.paidAmount ?? 0);
      const paymentStatus = recomputePaymentStatus(existing.paymentStatus, paidAmount, finalTotal);

      // orderType is translated into the two real columns it's derived from
      // — Delivery takes priority in deriveOrderType(), so Dine-in/Takeaway
      // always clear deliveryAddress too, matching that same priority.
      const orderTypeFields =
        orderType === "Takeaway"
          ? { tableNumber: null, deliveryAddress: null }
          : orderType === "Dine-in"
            ? { tableNumber: tableNumber ?? null, deliveryAddress: null }
            : orderType === "Delivery"
              ? { tableNumber: null, deliveryAddress: deliveryAddress ?? null }
              : {};

      return tx.order.update({
        where: { id: orderId },
        data: {
          subtotal: bill.subtotal,
          taxTotal: bill.taxTotal,
          grandTotal: bill.grandTotal,
          taxBreakdown: bill.taxLines as unknown as Prisma.InputJsonValue,
          discountedTotal,
          paymentStatus,
          ...(customerName ? { customerName } : {}),
          ...(paymentMethod ? { paymentMethod } : {}),
          ...orderTypeFields,
        },
        include: { items: true },
      });
    });

    publishOrderEvent(shopId, { type: "order.updated", order: toOrderEvent(updated) });

    const { ipAddress, userAgent, requestId } = extractRequestMeta(request);
    writeAuditLog({
      action: "ORDER_ITEMS_EDITED",
      ...actorAuditFields(actor),
      targetType: "order",
      targetId: orderId,
      shopId,
      metadata: {
        billNumber: existing.billNumber,
        quantityChanges: updates,
        addedItems: resolvedNewItems.map((i) => ({ productId: i.productId, name: i.name, quantity: i.quantity })),
        previousTotal: Number(existing.discountedTotal ?? existing.grandTotal),
        newTotal: Number(updated.discountedTotal ?? updated.grandTotal),
        priceOverridden: updates.some((u) => u.price !== undefined) || newItems.some((i) => i.price !== undefined),
        ...(customerName && customerName !== existing.customerName ? { customerNameChanged: { from: existing.customerName, to: customerName } } : {}),
        ...(paymentMethod && paymentMethod !== existing.paymentMethod ? { paymentMethodChanged: { from: existing.paymentMethod, to: paymentMethod } } : {}),
        ...(orderType ? { orderTypeChanged: orderType } : {}),
      },
      ipAddress,
      userAgent,
      requestId,
    });

    // handleEditItems returns directly (it never reaches the shared
    // toAdminOrderEvent/paymentRecords/statusEvents assembly below the main
    // action dispatch) — so it has to do that assembly itself, or the
    // response comes back shaped like a raw Prisma row instead of an
    // AdminOrderEventOrder (Decimal/Date fields, no statusEvents/
    // paymentRecords arrays at all), which crashes the page on render.
    const [paymentRecords, statusEvents] = await Promise.all([
      db.paymentRecord.findMany({ where: { orderId }, orderBy: { createdAt: "asc" } }),
      db.orderStatusEvent.findMany({ where: { orderId }, orderBy: { changedAt: "asc" } }),
    ]);

    return NextResponse.json(toAdminOrderEvent({ ...updated, statusEvents, paymentRecords }));
  } catch (error) {
    return handleApiError(error);
  }
}
