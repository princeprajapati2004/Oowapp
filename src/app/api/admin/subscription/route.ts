import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/middleware/session";
import { handleApiError } from "@/lib/middleware/api-utils";
import { getSubscriptionSummaryForBusiness } from "@/lib/services/subscription/subscription";
import { resolveFeatures } from "@/lib/services/business/feature-permission";

export async function GET() {
  try {
    const session = await requireAdminSession();
    const [summary, features] = await Promise.all([
      getSubscriptionSummaryForBusiness(session.adminId),
      resolveFeatures(session.shopId),
    ]);

    const enabledFeatures = Object.entries(features)
      .filter(([, enabled]) => enabled)
      .map(([key]) => key);

    return NextResponse.json({ ...summary, enabledFeatures });
  } catch (error) {
    return handleApiError(error);
  }
}
