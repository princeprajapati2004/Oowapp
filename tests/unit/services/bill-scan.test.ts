import { describe, it, expect } from "vitest";
import {
  lineItemExtractionSchema,
  purchaseExtractionSchema,
  expenseExtractionSchema,
  saleExtractionSchema,
} from "@/lib/services/bill-scan/bill-scan";

// These schemas validate what Gemini actually returns before any of it is
// trusted (see bill-scan.ts's extract()) — a malformed/incomplete response
// should be rejected here rather than silently flowing through as, e.g., a
// NaN price on a real Purchase record.

describe("bill-scan: lineItemExtractionSchema", () => {
  it("accepts a well-formed line item", () => {
    const result = lineItemExtractionSchema.safeParse({ name: "Maggi Noodles", quantity: 10, price: 12.5 });
    expect(result.success).toBe(true);
  });

  it("rejects a missing name", () => {
    expect(lineItemExtractionSchema.safeParse({ quantity: 10, price: 12.5 }).success).toBe(false);
  });

  it("rejects a non-positive quantity", () => {
    expect(lineItemExtractionSchema.safeParse({ name: "Maggi", quantity: 0, price: 1 }).success).toBe(false);
    expect(lineItemExtractionSchema.safeParse({ name: "Maggi", quantity: -2, price: 1 }).success).toBe(false);
  });

  it("rejects a negative price", () => {
    expect(lineItemExtractionSchema.safeParse({ name: "Maggi", quantity: 1, price: -5 }).success).toBe(false);
  });
});

describe("bill-scan: purchaseExtractionSchema", () => {
  it("accepts a fully-populated response", () => {
    const result = purchaseExtractionSchema.safeParse({
      supplierName: "Shree Trading Co",
      supplierPhone: "9876543210",
      invoiceNumber: "INV-2201",
      date: "2026-12-01",
      items: [{ name: "Rice 25kg", quantity: 2, price: 1200 }],
      taxAmount: 60,
      discountAmount: null,
      grandTotal: 2460,
    });
    expect(result.success).toBe(true);
  });

  it("accepts nulls for every field the model couldn't read, as long as items is present", () => {
    const result = purchaseExtractionSchema.safeParse({
      supplierName: null,
      supplierPhone: null,
      invoiceNumber: null,
      date: null,
      items: [],
      taxAmount: null,
      discountAmount: null,
      grandTotal: null,
    });
    expect(result.success).toBe(true);
  });

  it("rejects a response missing the items array entirely", () => {
    const result = purchaseExtractionSchema.safeParse({
      supplierName: "Shree Trading Co",
      supplierPhone: null,
      invoiceNumber: null,
      date: null,
      taxAmount: null,
      discountAmount: null,
      grandTotal: null,
    });
    expect(result.success).toBe(false);
  });

  it("rejects a malformed line item nested inside items", () => {
    const result = purchaseExtractionSchema.safeParse({
      supplierName: null,
      supplierPhone: null,
      invoiceNumber: null,
      date: null,
      items: [{ name: "Rice 25kg", quantity: "two", price: 1200 }],
      taxAmount: null,
      discountAmount: null,
      grandTotal: null,
    });
    expect(result.success).toBe(false);
  });
});

describe("bill-scan: expenseExtractionSchema", () => {
  it("accepts a minimal valid response (name + amount only)", () => {
    const result = expenseExtractionSchema.safeParse({
      name: "Electricity bill",
      vendorName: null,
      category: null,
      amount: 1540,
      date: null,
      paymentMethod: null,
      transactionReference: null,
    });
    expect(result.success).toBe(true);
  });

  it("rejects a negative amount", () => {
    const result = expenseExtractionSchema.safeParse({
      name: "Electricity bill",
      vendorName: null,
      category: null,
      amount: -100,
      date: null,
      paymentMethod: null,
      transactionReference: null,
    });
    expect(result.success).toBe(false);
  });

  it("rejects a missing name", () => {
    const result = expenseExtractionSchema.safeParse({
      amount: 100,
      vendorName: null,
      category: null,
      date: null,
      paymentMethod: null,
      transactionReference: null,
    });
    expect(result.success).toBe(false);
  });
});

describe("bill-scan: saleExtractionSchema", () => {
  it("accepts a response with multiple line items and no customer info", () => {
    const result = saleExtractionSchema.safeParse({
      customerName: null,
      customerPhone: null,
      date: "2026-12-05",
      items: [
        { name: "Cold Drink 500ml", quantity: 3, price: 40 },
        { name: "Chips", quantity: 1, price: 20 },
      ],
      paymentMethod: "CASH",
    });
    expect(result.success).toBe(true);
  });

  it("rejects when items is not an array", () => {
    const result = saleExtractionSchema.safeParse({
      customerName: null,
      customerPhone: null,
      date: null,
      items: null,
      paymentMethod: null,
    });
    expect(result.success).toBe(false);
  });
});
