import { describe, it, expect } from "vitest";
import { isDeliveryFirst, isFoodBusiness, businessTypeCopy } from "@/lib/config/business-types";

describe("business-types: isDeliveryFirst", () => {
  it("is true for retail-style businesses", () => {
    expect(isDeliveryFirst("GROCERY")).toBe(true);
    expect(isDeliveryFirst("ELECTRONICS")).toBe(true);
  });

  it("is false for food businesses", () => {
    expect(isDeliveryFirst("RESTAURANT")).toBe(false);
    expect(isDeliveryFirst("CAFE")).toBe(false);
  });
});

describe("business-types: isFoodBusiness", () => {
  it("is true for restaurant/cafe/bakery", () => {
    expect(isFoodBusiness("RESTAURANT")).toBe(true);
    expect(isFoodBusiness("CAFE")).toBe(true);
    expect(isFoodBusiness("BAKERY")).toBe(true);
  });

  it("is false for non-food businesses", () => {
    expect(isFoodBusiness("GROCERY")).toBe(false);
    expect(isFoodBusiness("OTHER")).toBe(false);
  });
});

describe("business-types: businessTypeCopy", () => {
  it("uses table/menu/cart wording for a food business", () => {
    const copy = businessTypeCopy("RESTAURANT");
    expect(copy.locationFieldLabel).toBe("Table Number");
    expect(copy.menuLabel).toBe("Menu");
    expect(copy.addToCartLabel).toBe("Add to Cart");
    expect(copy.catalogueGroupLabel).toBe("Menu");
  });

  it("uses delivery/product/catalogue wording for a retail business", () => {
    const copy = businessTypeCopy("ELECTRONICS");
    expect(copy.locationFieldLabel).toBe("Delivery Address");
    expect(copy.menuLabel).toBe("Products");
    expect(copy.addToCartLabel).toBe("Add to Order");
    expect(copy.catalogueGroupLabel).toBe("Catalogue");
  });
});
