import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/middleware/session";
import { assertFeatureEnabled } from "@/lib/services/business/feature-permission";
import { handleApiError } from "@/lib/middleware/api-utils";
import { getExpenseQuickTotals } from "@/lib/services/purchasing/expense";

export async function GET() {
  try {
    const session = await requireAdminSession();
    await assertFeatureEnabled(session.shopId, "expenses");
    const totals = await getExpenseQuickTotals(session.shopId);
    return NextResponse.json(totals);
  } catch (error) {
    return handleApiError(error);
  }
}
