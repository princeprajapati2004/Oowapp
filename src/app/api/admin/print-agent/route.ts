import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/middleware/session";
import { handleApiError } from "@/lib/middleware/api-utils";
import { getAgentsForShop } from "@/lib/services/print/print-agent";

export async function GET() {
  try {
    const session = await requireAdminSession();
    const agents = await getAgentsForShop(session.shopId);
    return NextResponse.json(agents);
  } catch (error) {
    return handleApiError(error);
  }
}
