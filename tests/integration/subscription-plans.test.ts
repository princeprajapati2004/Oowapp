import { describe, it, expect, afterEach } from "vitest";
import { db } from "@/lib/database/db";
import { TEST_BASE_URL } from "../constants";
import { cleanupTestPlan } from "../fixtures";

let createdPlanId: string | null = null;

afterEach(async () => {
  if (createdPlanId) {
    await cleanupTestPlan(createdPlanId);
    createdPlanId = null;
  }
});

describe("GET /api/subscription/plans", () => {
  it("lists an active, non-archived plan", async () => {
    const plan = await db.plan.create({
      data: { code: `TEST_${Date.now()}`, name: "Integration Test Plan", isActive: true, isArchived: false },
    });
    createdPlanId = plan.id;

    const res = await fetch(`${TEST_BASE_URL}/api/subscription/plans`);
    expect(res.status).toBe(200);
    const plans = (await res.json()) as Array<{ id: string; name: string }>;
    const found = plans.find((p) => p.id === plan.id);
    expect(found).toBeTruthy();
    expect(found?.name).toBe("Integration Test Plan");
  });

  it("excludes an archived plan", async () => {
    const plan = await db.plan.create({
      data: { code: `TEST_ARCHIVED_${Date.now()}`, name: "Archived Plan", isActive: true, isArchived: true },
    });
    createdPlanId = plan.id;

    const res = await fetch(`${TEST_BASE_URL}/api/subscription/plans`);
    const plans = (await res.json()) as Array<{ id: string }>;
    expect(plans.find((p) => p.id === plan.id)).toBeUndefined();
  });

  it("excludes an inactive plan", async () => {
    const plan = await db.plan.create({
      data: { code: `TEST_INACTIVE_${Date.now()}`, name: "Inactive Plan", isActive: false, isArchived: false },
    });
    createdPlanId = plan.id;

    const res = await fetch(`${TEST_BASE_URL}/api/subscription/plans`);
    const plans = (await res.json()) as Array<{ id: string }>;
    expect(plans.find((p) => p.id === plan.id)).toBeUndefined();
  });
});
