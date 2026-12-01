import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/middleware/session";
import { handleApiError } from "@/lib/middleware/api-utils";
import { getUsageSnapshot } from "@/lib/services/subscription/subscription-limits";

export async function GET() {
  try {
    const session = await requireAdminSession();
    const usage = await getUsageSnapshot(session.adminId);
    return NextResponse.json(usage);
  } catch (error) {
    return handleApiError(error);
  }
}
