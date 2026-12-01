import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { formatDistanceToNow, formatDate, formatOrderDateParts } from "@/lib/utils/date";

describe("date: formatDistanceToNow", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-15T12:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("formats a past time in hours", () => {
    const twoHoursAgo = new Date("2026-06-15T10:00:00Z");
    expect(formatDistanceToNow(twoHoursAgo)).toBe("2 hours ago");
  });

  it("formats a future time", () => {
    const inThreeDays = new Date("2026-06-18T12:00:00Z");
    expect(formatDistanceToNow(inThreeDays)).toBe("in 3 days");
  });

  it("formats a just-now timestamp in seconds", () => {
    const fiveSecondsAgo = new Date("2026-06-15T11:59:55Z");
    expect(formatDistanceToNow(fiveSecondsAgo)).toBe("5 seconds ago");
  });
});

describe("date: formatDate", () => {
  it("formats as DD Mon YYYY", () => {
    expect(formatDate(new Date("2026-08-12T10:00:00Z"))).toBe("12 Aug 2026");
  });

  it("accepts a date string", () => {
    expect(formatDate("2026-01-05T00:00:00Z")).toBe("05 Jan 2026");
  });
});

describe("date: formatOrderDateParts", () => {
  it("formats the date and weekday/time in IST regardless of input timezone", () => {
    const result = formatOrderDateParts(new Date("2026-08-12T03:30:00Z"));
    expect(result.date).toBe("Aug 12, 2026");
    expect(result.dayTime).toBe("Wednesday • 09:00 AM");
  });
});
