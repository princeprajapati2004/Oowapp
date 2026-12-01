import { describe, it, expect } from "vitest";
import { productSchema, productPatchSchema } from "@/lib/validation/product";

const validProduct = {
  name: "Masala Chai",
  price: 20,
  categoryId: "cat-1",
};

describe("validation/product: productSchema", () => {
  it("accepts a minimal valid product", () => {
    expect(productSchema.safeParse(validProduct).success).toBe(true);
  });

  it("rejects an empty name", () => {
    expect(productSchema.safeParse({ ...validProduct, name: "" }).success).toBe(false);
  });

  it("rejects a non-positive price", () => {
    expect(productSchema.safeParse({ ...validProduct, price: 0 }).success).toBe(false);
    expect(productSchema.safeParse({ ...validProduct, price: -5 }).success).toBe(false);
  });

  it("requires a categoryId", () => {
    expect(productSchema.safeParse({ ...validProduct, categoryId: "" }).success).toBe(false);
  });

  it("rejects a negative cost price", () => {
    expect(productSchema.safeParse({ ...validProduct, costPrice: -1 }).success).toBe(false);
  });

  it("requires an offer value once an offer type is set", () => {
    const result = productSchema.safeParse({ ...validProduct, offerType: "PERCENTAGE" });
    expect(result.success).toBe(false);
  });

  it("rejects a percentage offer above 100%", () => {
    const result = productSchema.safeParse({ ...validProduct, offerType: "PERCENTAGE", offerValue: 150 });
    expect(result.success).toBe(false);
  });

  it("accepts a valid flat offer", () => {
    const result = productSchema.safeParse({ ...validProduct, offerType: "FLAT", offerValue: 5 });
    expect(result.success).toBe(true);
  });
});

describe("validation/product: productPatchSchema", () => {
  it("accepts a single-field partial update", () => {
    expect(productPatchSchema.safeParse({ isAvailable: false }).success).toBe(true);
  });

  it("still enforces the offer-value-required rule when offerType is included in the patch", () => {
    expect(productPatchSchema.safeParse({ offerType: "FLAT" }).success).toBe(false);
  });

  it("accepts an empty patch", () => {
    expect(productPatchSchema.safeParse({}).success).toBe(true);
  });
});
