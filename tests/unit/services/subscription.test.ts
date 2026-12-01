import { describe, it, expect } from "vitest";
import {
  addDurationDays,
  computeDaysRemaining,
  computeGraceDaysRemaining,
  computeDisplayStatus,
  isAccessGranting,
  type DisplayStatus,
} from "@/lib/services/subscription/subscription";

describe("subscription: addDurationDays", () => {
  it("adds 15 days for FIFTEEN_DAYS", () => {
    const start = new Date("2026-01-01T00:00:00Z");
    expect(addDurationDays(start, "FIFTEEN_DAYS").toISOString()).toBe("2026-01-16T00:00:00.000Z");
  });

  it("adds 30 days for ONE_MONTH", () => {
    const start = new Date("2026-01-01T00:00:00Z");
    expect(addDurationDays(start, "ONE_MONTH").toISOString()).toBe("2026-01-31T00:00:00.000Z");
  });

  it("adds 365 days for TWELVE_MONTHS", () => {
    const start = new Date("2026-01-01T00:00:00Z");
    expect(addDurationDays(start, "TWELVE_MONTHS").toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });

  it("does not advance the date for CUSTOM (caller supplies endDate explicitly)", () => {
    const start = new Date("2026-01-01T00:00:00Z");
    expect(addDurationDays(start, "CUSTOM").toISOString()).toBe(start.toISOString());
  });
});

describe("subscription: computeDaysRemaining", () => {
  it("returns null when there is no endDate", () => {
    expect(computeDaysRemaining(null)).toBeNull();
  });

  it("returns a positive count for a future endDate", () => {
    const now = new Date("2026-01-01T00:00:00Z");
    const end = new Date("2026-01-11T00:00:00Z");
    expect(computeDaysRemaining(end, now)).toBe(10);
  });

  it("returns a negative count for a past endDate", () => {
    const now = new Date("2026-01-11T00:00:00Z");
    const end = new Date("2026-01-01T00:00:00Z");
    expect(computeDaysRemaining(end, now)).toBe(-10);
  });
});

describe("subscription: computeGraceDaysRemaining", () => {
  it("returns null outside of the GRACE status", () => {
    expect(computeGraceDaysRemaining("ACTIVE", 5, 3)).toBeNull();
    expect(computeGraceDaysRemaining("GRACE", 5, null)).toBeNull();
  });

  it("returns the days left in the grace window", () => {
    // 3 days past expiry (daysRemaining = -3), 5-day grace window -> 2 days left
    expect(computeGraceDaysRemaining("GRACE", 5, -3)).toBe(2);
  });

  it("never returns a negative number", () => {
    expect(computeGraceDaysRemaining("GRACE", 2, -10)).toBe(0);
  });
});

describe("subscription: computeDisplayStatus", () => {
  it("returns SUSPENDED/CANCELLED as-is regardless of dates", () => {
    expect(computeDisplayStatus({ status: "SUSPENDED", endDate: null, gracePeriodDays: 0 })).toBe("SUSPENDED");
    expect(computeDisplayStatus({ status: "CANCELLED", endDate: new Date(), gracePeriodDays: 0 })).toBe("CANCELLED");
  });

  it("returns ACTIVE when there's plenty of time left", () => {
    const now = new Date("2026-01-01T00:00:00Z");
    const endDate = new Date("2026-02-01T00:00:00Z");
    expect(computeDisplayStatus({ status: "ACTIVE", endDate, gracePeriodDays: 0 }, now)).toBe("ACTIVE");
  });

  it("returns TRIAL instead of ACTIVE when the underlying status is TRIAL", () => {
    const now = new Date("2026-01-01T00:00:00Z");
    const endDate = new Date("2026-02-01T00:00:00Z");
    expect(computeDisplayStatus({ status: "TRIAL", endDate, gracePeriodDays: 0 }, now)).toBe("TRIAL");
  });

  it("returns EXPIRING_SOON within the warning window", () => {
    const now = new Date("2026-01-01T00:00:00Z");
    const endDate = new Date("2026-01-05T00:00:00Z"); // 4 days left
    expect(computeDisplayStatus({ status: "ACTIVE", endDate, gracePeriodDays: 0 }, now)).toBe("EXPIRING_SOON");
  });

  it("returns GRACE just after expiry when a grace period is configured", () => {
    const now = new Date("2026-01-05T00:00:00Z");
    const endDate = new Date("2026-01-01T00:00:00Z"); // 4 days past expiry
    expect(computeDisplayStatus({ status: "ACTIVE", endDate, gracePeriodDays: 7 }, now)).toBe("GRACE");
  });

  it("returns EXPIRED once past the grace window", () => {
    const now = new Date("2026-01-20T00:00:00Z");
    const endDate = new Date("2026-01-01T00:00:00Z"); // 19 days past expiry
    expect(computeDisplayStatus({ status: "ACTIVE", endDate, gracePeriodDays: 7 }, now)).toBe("EXPIRED");
  });

  it("returns EXPIRED when the stored status is already EXPIRED, even with no grace period", () => {
    const now = new Date("2026-01-01T00:00:00Z");
    expect(computeDisplayStatus({ status: "EXPIRED", endDate: null, gracePeriodDays: 0 }, now)).toBe("EXPIRED");
  });
});

describe("subscription: isAccessGranting", () => {
  it.each<[DisplayStatus, boolean]>([
    ["ACTIVE", true],
    ["TRIAL", true],
    ["EXPIRING_SOON", true],
    ["GRACE", true],
    ["EXPIRED", false],
    ["SUSPENDED", false],
    ["CANCELLED", false],
  ])("isAccessGranting(%s) === %s", (status, expected) => {
    expect(isAccessGranting(status)).toBe(expected);
  });
});
