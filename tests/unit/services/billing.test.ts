import { describe, it, expect } from "vitest";
import {
  round2,
  sumCharges,
  getPayableTotal,
  mergeLineItems,
  calculateBill,
  type BillLineItem,
  type BillTax,
} from "@/lib/services/orders/billing";

describe("billing: round2", () => {
  it("rounds to 2 decimal places", () => {
    expect(round2(10.005)).toBeCloseTo(10.01, 2);
    expect(round2(10.004)).toBe(10);
  });
});

describe("billing: sumCharges", () => {
  it("returns 0 for null/undefined/empty charges", () => {
    expect(sumCharges(null)).toBe(0);
    expect(sumCharges(undefined)).toBe(0);
    expect(sumCharges([])).toBe(0);
  });

  it("sums charge amounts", () => {
    expect(sumCharges([{ label: "Delivery", amount: 20 }, { label: "Packaging", amount: 5.5 }])).toBe(25.5);
  });
});

describe("billing: getPayableTotal", () => {
  it("falls back to grandTotal when there is no discount", () => {
    expect(getPayableTotal({ grandTotal: 100 })).toBe(100);
  });

  it("uses discountedTotal over grandTotal when present", () => {
    expect(getPayableTotal({ grandTotal: 100, discountedTotal: 80 })).toBe(80);
  });

  it("adds chargesTotal on top of the discounted/grand total", () => {
    expect(getPayableTotal({ grandTotal: 100, discountedTotal: 80, chargesTotal: 20 })).toBe(100);
    expect(getPayableTotal({ grandTotal: 100, chargesTotal: 10 })).toBe(110);
  });
});

describe("billing: mergeLineItems", () => {
  it("sums quantities for items sharing id+name+price", () => {
    const items: BillLineItem[] = [
      { id: "p1", name: "Tea", price: 10, quantity: 2, categoryId: "c1" },
      { id: "p1", name: "Tea", price: 10, quantity: 3, categoryId: "c1" },
    ];
    const merged = mergeLineItems(items);
    expect(merged).toHaveLength(1);
    expect(merged[0].quantity).toBe(5);
  });

  it("keeps items with a different price as separate lines", () => {
    const items: BillLineItem[] = [
      { id: "p1", name: "Tea", price: 10, quantity: 1, categoryId: "c1" },
      { id: "p1", name: "Tea", price: 12, quantity: 1, categoryId: "c1" },
    ];
    expect(mergeLineItems(items)).toHaveLength(2);
  });
});

describe("billing: calculateBill", () => {
  const items: BillLineItem[] = [
    { id: "p1", name: "Burger", price: 100, quantity: 2, categoryId: "food" },
    { id: "p2", name: "Soda", price: 50, quantity: 1, categoryId: "drinks" },
  ];

  it("computes subtotal as the sum of price*quantity", () => {
    const bill = calculateBill(items, []);
    expect(bill.subtotal).toBe(250);
    expect(bill.grandTotal).toBe(250);
    expect(bill.taxLines).toHaveLength(0);
  });

  it("applies a percentage tax on the entire bill", () => {
    const taxes: BillTax[] = [
      { id: "t1", name: "GST", type: "PERCENTAGE", value: 18, appliesTo: "ENTIRE_BILL", isEnabled: true },
    ];
    const bill = calculateBill(items, taxes);
    expect(bill.taxTotal).toBe(45); // 18% of 250
    expect(bill.grandTotal).toBe(295);
  });

  it("applies a category-scoped tax only to matching items", () => {
    const taxes: BillTax[] = [
      { id: "t1", name: "Food Cess", type: "PERCENTAGE", value: 10, appliesTo: "CATEGORY", categoryId: "food", isEnabled: true },
    ];
    const bill = calculateBill(items, taxes);
    // 10% of the food-category subtotal (100*2=200) = 20, drinks untouched
    expect(bill.taxTotal).toBe(20);
    expect(bill.grandTotal).toBe(270);
  });

  it("skips disabled taxes entirely", () => {
    const taxes: BillTax[] = [
      { id: "t1", name: "GST", type: "PERCENTAGE", value: 18, appliesTo: "ENTIRE_BILL", isEnabled: false },
    ];
    const bill = calculateBill(items, taxes);
    expect(bill.taxLines).toHaveLength(0);
    expect(bill.grandTotal).toBe(250);
  });

  it("omits a category tax line entirely when no item matches that category", () => {
    const taxes: BillTax[] = [
      { id: "t1", name: "Alcohol Tax", type: "FIXED", value: 15, appliesTo: "CATEGORY", categoryId: "alcohol", isEnabled: true },
    ];
    const bill = calculateBill(items, taxes);
    expect(bill.taxLines).toHaveLength(0);
    expect(bill.grandTotal).toBe(250);
  });

  it("applies a fixed entire-bill tax regardless of subtotal size", () => {
    const taxes: BillTax[] = [
      { id: "t1", name: "Delivery Fee", type: "FIXED", value: 30, appliesTo: "ENTIRE_BILL", isEnabled: true },
    ];
    const bill = calculateBill(items, taxes);
    expect(bill.taxTotal).toBe(30);
    expect(bill.grandTotal).toBe(280);
  });
});
