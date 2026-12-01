import { describe, it, expect } from "vitest";
import { isOrderPaid, deriveBillFigures, type BillFiguresInput } from "@/lib/utils/bill-figures";

describe("bill-figures: isOrderPaid", () => {
  it("is paid when paymentStatus is PAID", () => {
    expect(isOrderPaid({ paymentStatus: "PAID", paymentMethod: null })).toBe(true);
  });

  it("is unpaid when paymentStatus is explicitly PENDING", () => {
    expect(isOrderPaid({ paymentStatus: "PENDING", paymentMethod: "CASH" })).toBe(false);
  });

  it("falls back to paymentMethod when there is no paymentStatus, treating PENDING as unpaid", () => {
    expect(isOrderPaid({ paymentStatus: null, paymentMethod: "CASH" })).toBe(true);
    expect(isOrderPaid({ paymentStatus: null, paymentMethod: "PENDING" })).toBe(false);
    expect(isOrderPaid({ paymentStatus: null, paymentMethod: null })).toBe(false);
  });
});

describe("bill-figures: deriveBillFigures", () => {
  const base: BillFiguresInput = {
    subtotal: 100,
    taxTotal: 10,
    discountedTotal: null,
    paymentStatus: null,
    paymentMethod: null,
    paidAmount: null,
    tableNumber: null,
    deliveryAddress: null,
  };

  it("uses subtotal+tax as the final total when there is no discount", () => {
    const result = deriveBillFigures(base);
    expect(result.finalTotal).toBe(110);
    expect(result.discountAmt).toBe(0);
  });

  it("uses discountedTotal as the final total and reports the discount amount", () => {
    const result = deriveBillFigures({ ...base, discountedTotal: 90 });
    expect(result.finalTotal).toBe(90);
    expect(result.discountAmt).toBe(20);
  });

  it("derives the order type from table/delivery facts", () => {
    expect(deriveBillFigures({ ...base, tableNumber: "T5" }).orderType).toBe("Dine-in");
    expect(deriveBillFigures({ ...base, deliveryAddress: "Somewhere" }).orderType).toBe("Delivery");
    expect(deriveBillFigures(base).orderType).toBe("Takeaway");
  });

  it("assumes the full amount paid once marked paid with no explicit paidAmount", () => {
    const result = deriveBillFigures({ ...base, paymentStatus: "PAID" });
    expect(result.isPaid).toBe(true);
    expect(result.paidAmount).toBe(110);
    expect(result.balance).toBe(0);
  });

  it("computes an outstanding balance for a partially paid, unpaid-status order", () => {
    const result = deriveBillFigures({ ...base, paymentStatus: "PENDING", paidAmount: 40 });
    expect(result.isPaid).toBe(false);
    expect(result.paidAmount).toBe(40);
    expect(result.balance).toBe(70);
  });

  it("never reports a negative balance", () => {
    const result = deriveBillFigures({ ...base, paymentStatus: "PENDING", paidAmount: 999 });
    expect(result.balance).toBe(0);
  });
});
