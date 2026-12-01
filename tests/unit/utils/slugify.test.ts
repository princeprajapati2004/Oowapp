import { describe, it, expect } from "vitest";
import { slugify, randomSuffix } from "@/lib/utils/slugify";

describe("slugify: slugify", () => {
  it("lowercases and hyphenates spaces", () => {
    expect(slugify("The Spice Route Cafe")).toBe("the-spice-route-cafe");
  });

  it("strips punctuation/special characters", () => {
    expect(slugify("Joe's Pizza & Grill!")).toBe("joes-pizza-grill");
  });

  it("collapses repeated whitespace/hyphens into one", () => {
    expect(slugify("Too   Many   Spaces")).toBe("too-many-spaces");
    expect(slugify("already--hyphenated")).toBe("already-hyphenated");
  });

  it("trims leading/trailing hyphens produced by leading/trailing punctuation", () => {
    expect(slugify("  -Leading and Trailing-  ")).toBe("leading-and-trailing");
  });

  it("keeps numbers", () => {
    expect(slugify("Shop 24x7")).toBe("shop-24x7");
  });
});

describe("slugify: randomSuffix", () => {
  it("defaults to a 4-character suffix", () => {
    expect(randomSuffix()).toHaveLength(4);
  });

  it("respects a custom length", () => {
    expect(randomSuffix(8)).toHaveLength(8);
  });

  it("only produces base36 characters", () => {
    expect(randomSuffix(6)).toMatch(/^[0-9a-z]+$/);
  });
});
