import { describe, it, expect } from "vitest";
import { resolveSellingPrice, applyOffer } from "@/lib/services/pricing/pricing";
import type { PartyCategory } from "@/generated/prisma/enums";

describe("pricing: resolveSellingPrice", () => {
  const product = { price: 100, wholesalePrice: 80 };

  it("falls back to the base price when nothing special applies", () => {
    expect(resolveSellingPrice(product)).toEqual({ price: 100, source: "BASE" });
  });

  it("prefers a party override price above everything else", () => {
    expect(resolveSellingPrice(product, { partyOverridePrice: 60, partyCategory: "WHOLESALE" })).toEqual({
      price: 60,
      source: "PARTY",
    });
  });

  it("uses wholesale price for a WHOLESALE party when set", () => {
    expect(resolveSellingPrice(product, { partyCategory: "WHOLESALE" })).toEqual({ price: 80, source: "WHOLESALE" });
  });

  it("falls back to base price for a WHOLESALE party when no wholesale price is set", () => {
    expect(resolveSellingPrice({ price: 100, wholesalePrice: null }, { partyCategory: "WHOLESALE" })).toEqual({
      price: 100,
      source: "BASE",
    });
  });

  it("ignores wholesale price for a non-WHOLESALE party category", () => {
    const retail: PartyCategory = "RETAIL";
    expect(resolveSellingPrice(product, { partyCategory: retail })).toEqual({ price: 100, source: "BASE" });
  });
});

describe("pricing: applyOffer", () => {
  it("returns the base price unchanged when there is no offer", () => {
    expect(applyOffer(200, null, null)).toEqual({ originalPrice: 200, discountAmount: 0, finalPrice: 200 });
  });

  it("applies a percentage offer", () => {
    expect(applyOffer(200, "PERCENTAGE", 10)).toEqual({ originalPrice: 200, discountAmount: 20, finalPrice: 180 });
  });

  it("applies a flat offer", () => {
    expect(applyOffer(200, "FLAT", 30)).toEqual({ originalPrice: 200, discountAmount: 30, finalPrice: 170 });
  });

  it("clamps a flat offer larger than the base price to never go negative", () => {
    expect(applyOffer(50, "FLAT", 500)).toEqual({ originalPrice: 50, discountAmount: 50, finalPrice: 0 });
  });

  it("treats a zero or missing offer value as no offer", () => {
    expect(applyOffer(100, "FLAT", 0)).toEqual({ originalPrice: 100, discountAmount: 0, finalPrice: 100 });
    expect(applyOffer(100, "PERCENTAGE", undefined)).toEqual({ originalPrice: 100, discountAmount: 0, finalPrice: 100 });
  });

  it("never produces a negative discount from a negative offer value", () => {
    const result = applyOffer(100, "FLAT", -20);
    expect(result.discountAmount).toBeGreaterThanOrEqual(0);
  });
});
