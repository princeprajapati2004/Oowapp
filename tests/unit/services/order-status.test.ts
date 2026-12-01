import { describe, it, expect } from "vitest";
import {
  deriveOrderType,
  deriveOrderSource,
  statusFlow,
  getNextStatus,
  getNextStatuses,
  canCancel,
  getPrimaryActions,
  paymentMethodLabel,
} from "@/lib/status/order-status";

describe("order-status: deriveOrderType", () => {
  it("is Delivery when a delivery address is present", () => {
    expect(deriveOrderType({ deliveryAddress: "221B Baker St" })).toBe("Delivery");
  });

  it("is Dine-in when a table number is present and there's no delivery address", () => {
    expect(deriveOrderType({ tableNumber: "T4" })).toBe("Dine-in");
  });

  it("is Takeaway when neither is present", () => {
    expect(deriveOrderType({})).toBe("Takeaway");
  });

  it("prefers Delivery over Dine-in when both are somehow present", () => {
    expect(deriveOrderType({ deliveryAddress: "Somewhere", tableNumber: "T1" })).toBe("Delivery");
  });
});

describe("order-status: deriveOrderSource", () => {
  it("is Manual for waiter/manual sources", () => {
    expect(deriveOrderSource({ source: "waiter" })).toBe("Manual");
    expect(deriveOrderSource({ source: "manual" })).toBe("Manual");
  });

  it("is Online for anything else, including missing source", () => {
    expect(deriveOrderSource({ source: "qr" })).toBe("Online");
    expect(deriveOrderSource({})).toBe("Online");
  });
});

describe("order-status: statusFlow", () => {
  it("routes delivery orders through OUT_FOR_DELIVERY/DELIVERED", () => {
    expect(statusFlow({ deliveryAddress: "Somewhere" })).toEqual([
      "PENDING",
      "CONFIRMED",
      "PREPARING",
      "READY",
      "OUT_FOR_DELIVERY",
      "DELIVERED",
      "COMPLETED",
    ]);
  });

  it("skips the delivery leg for dine-in/takeaway orders", () => {
    expect(statusFlow({})).toEqual(["PENDING", "CONFIRMED", "PREPARING", "READY", "COMPLETED"]);
  });
});

describe("order-status: getNextStatus / getNextStatuses", () => {
  it("returns the next status in the flow", () => {
    expect(getNextStatus({ status: "PENDING" })).toBe("CONFIRMED");
    expect(getNextStatus({ status: "READY" })).toBe("COMPLETED");
  });

  it("returns the delivery-specific next status after READY for delivery orders", () => {
    expect(getNextStatus({ status: "READY", deliveryAddress: "Somewhere" })).toBe("OUT_FOR_DELIVERY");
  });

  it("returns null at the terminal status", () => {
    expect(getNextStatus({ status: "COMPLETED" })).toBeNull();
  });

  it("returns an empty array of next statuses once cancelled", () => {
    expect(getNextStatuses({ status: "CANCELLED" })).toEqual([]);
  });

  it("returns a single-element array otherwise", () => {
    expect(getNextStatuses({ status: "PENDING" })).toEqual(["CONFIRMED"]);
  });
});

describe("order-status: canCancel", () => {
  it("disallows cancelling a delivered, completed, or already-cancelled order", () => {
    expect(canCancel({ status: "DELIVERED" })).toBe(false);
    expect(canCancel({ status: "COMPLETED" })).toBe(false);
    expect(canCancel({ status: "CANCELLED" })).toBe(false);
  });

  it("allows cancelling anything still in progress", () => {
    expect(canCancel({ status: "PENDING" })).toBe(true);
    expect(canCancel({ status: "PREPARING" })).toBe(true);
  });
});

describe("order-status: getPrimaryActions", () => {
  it("offers confirm on a new order", () => {
    expect(getPrimaryActions({ status: "PENDING" })).toEqual(["confirm"]);
  });

  it("offers complete + payment on a ready dine-in/takeaway order", () => {
    expect(getPrimaryActions({ status: "READY" })).toEqual(["complete", "payment"]);
  });

  it("offers out_for_delivery + payment on a ready delivery order", () => {
    expect(getPrimaryActions({ status: "READY", deliveryAddress: "Somewhere" })).toEqual([
      "out_for_delivery",
      "payment",
    ]);
  });

  it("offers only share_bill once cancelled", () => {
    expect(getPrimaryActions({ status: "CANCELLED" })).toEqual(["share_bill"]);
  });
});

describe("order-status: paymentMethodLabel", () => {
  it("maps known payment methods to their label", () => {
    expect(paymentMethodLabel("UPI")).toBe("UPI");
    expect(paymentMethodLabel("BANK_TRANSFER")).toBe("Bank Transfer");
  });

  it("falls back to a title-cased version of unknown methods", () => {
    expect(paymentMethodLabel("CRYPTO")).toBe("Crypto");
  });

  it("shows an em dash placeholder when there is no method", () => {
    expect(paymentMethodLabel(null)).toBe("—");
    expect(paymentMethodLabel(undefined)).toBe("—");
  });
});
