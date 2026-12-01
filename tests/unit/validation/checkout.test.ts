import { describe, it, expect } from "vitest";
import { buildCheckoutSchema } from "@/lib/validation/checkout";

describe("validation/checkout: buildCheckoutSchema", () => {
  it("requires only what the options flag as required", () => {
    const schema = buildCheckoutSchema({
      requireCustomerName: true,
      requirePhone: true,
      requireTableNumber: false,
      requireDeliveryAddress: false,
    });
    expect(schema.safeParse({ customerName: "Asha", customerPhone: "9876543210" }).success).toBe(true);
    expect(schema.safeParse({ customerName: "", customerPhone: "9876543210" }).success).toBe(false);
  });

  it("allows every optional field to be omitted when nothing is required", () => {
    const schema = buildCheckoutSchema({
      requireCustomerName: false,
      requirePhone: false,
      requireTableNumber: false,
      requireDeliveryAddress: false,
    });
    expect(schema.safeParse({}).success).toBe(true);
  });

  it("requires a delivery address only when the shop requires it", () => {
    const schema = buildCheckoutSchema({
      requireCustomerName: false,
      requirePhone: false,
      requireTableNumber: false,
      requireDeliveryAddress: true,
    });
    expect(schema.safeParse({}).success).toBe(false);
    expect(schema.safeParse({ deliveryAddress: "221B Baker St" }).success).toBe(true);
  });

  it("requires a table number only when dine-in mode is on", () => {
    const schema = buildCheckoutSchema({
      requireCustomerName: false,
      requirePhone: false,
      requireTableNumber: true,
      requireDeliveryAddress: false,
    });
    expect(schema.safeParse({}).success).toBe(false);
    expect(schema.safeParse({ tableNumber: "T4" }).success).toBe(true);
  });
});
