import { describe, it, expect } from "vitest";
import { formatCurrency, currencySymbol } from "@/lib/utils/currency";

describe("currency: formatCurrency", () => {
  it("formats INR with 2 decimal places by default", () => {
    expect(formatCurrency(1234.5)).toBe("₹1,234.50");
  });

  it("accepts a numeric string", () => {
    expect(formatCurrency("99.9")).toBe("₹99.90");
  });

  it("falls back to 0 for a non-finite amount", () => {
    expect(formatCurrency(NaN)).toBe("₹0.00");
    expect(formatCurrency("not-a-number")).toBe("₹0.00");
  });

  it("formats USD using the US locale grouping", () => {
    expect(formatCurrency(1234.5, "USD")).toBe("$1,234.50");
  });
});

describe("currency: currencySymbol", () => {
  it("returns the correct symbol per currency", () => {
    expect(currencySymbol("INR")).toBe("₹");
    expect(currencySymbol("USD")).toBe("$");
  });

  it("defaults to INR's symbol for an unknown currency's locale, using the given code", () => {
    expect(currencySymbol()).toBe("₹");
  });
});
