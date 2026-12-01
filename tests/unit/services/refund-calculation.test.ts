import { describe, it, expect } from "vitest";
import {
  calculateItemRefund,
  assertRefundWithinPaidAmount,
  type RefundCalcOrder,
  type RefundCalcOrderItem,
} from "@/lib/services/payment/refund-calculation";

describe("refund-calculation: calculateItemRefund", () => {
  const order: RefundCalcOrder = {
    subtotal: 200,
    taxTotal: 20,
    grandTotal: 220,
    discountedTotal: null,
  };
  const item: RefundCalcOrderItem = { lineTotal: 100, quantity: 2, price: 50 };

  it("prorates tax across the returned line (no discount)", () => {
    // itemShare = 100/200 = 0.5; itemTaxShare = 0.5*20 = 10; gross = 110; per-unit = 55
    const result = calculateItemRefund(order, item, 1);
    expect(result.refundableAmount).toBe(55);
    expect(result.allocatedDiscountPerUnit).toBe(0);
  });

  it("refunds the full line when returning the full quantity", () => {
    const result = calculateItemRefund(order, item, 2);
    expect(result.refundableAmount).toBe(110);
  });

  it("prorates an order-level discount across the returned line", () => {
    const discountedOrder: RefundCalcOrder = { ...order, discountedTotal: 198 }; // 22 total discount
    // itemShare = 0.5; allocatedDiscountForLine = 0.5*22 = 11; gross-with-tax = 110; refundable line = 99
    const result = calculateItemRefund(discountedOrder, item, 2);
    expect(result.refundableAmount).toBe(99);
    expect(result.allocatedDiscountPerUnit).toBe(5.5);
  });

  it("rejects a return quantity of zero or less", () => {
    expect(() => calculateItemRefund(order, item, 0)).toThrow("at least 1");
  });

  it("rejects a return quantity exceeding what was purchased", () => {
    expect(() => calculateItemRefund(order, item, 3)).toThrow("can't exceed");
  });

  it("never returns a negative refundable amount even with a discount larger than the line", () => {
    const heavyDiscount: RefundCalcOrder = { ...order, discountedTotal: 0 };
    const result = calculateItemRefund(heavyDiscount, item, 1);
    expect(result.refundableAmount).toBeGreaterThanOrEqual(0);
  });
});

describe("refund-calculation: assertRefundWithinPaidAmount", () => {
  it("allows a refund within the paid amount", () => {
    expect(() => assertRefundWithinPaidAmount(100, 0, 50)).not.toThrow();
  });

  it("allows refunds that exactly exhaust the paid amount", () => {
    expect(() => assertRefundWithinPaidAmount(100, 40, 60)).not.toThrow();
  });

  it("rejects a refund that would exceed the paid amount", () => {
    expect(() => assertRefundWithinPaidAmount(100, 60, 50)).toThrow("exceed the amount actually paid");
  });

  it("treats a null paidAmount as zero paid", () => {
    expect(() => assertRefundWithinPaidAmount(null, 0, 1)).toThrow();
  });

  it("tolerates floating point noise within the epsilon", () => {
    expect(() => assertRefundWithinPaidAmount(100, 0, 100.005)).not.toThrow();
  });
});
