import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/middleware/session";
import { handleApiError } from "@/lib/middleware/api-utils";
import { partySchema } from "@/lib/validation/party";
import { listPartiesWithBalances, createParty } from "@/lib/services/purchasing/party";
import { recordFeatureUsage } from "@/lib/services/subscription/subscription-usage";

export async function GET() {
  try {
    const session = await requireAdminSession();
    const parties = await listPartiesWithBalances(session.shopId);
    return NextResponse.json(parties);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireAdminSession({ requireActiveSubscription: true });
    const body = await request.json();
    const input = partySchema.parse(body);
    const party = await createParty(session.shopId, input);
    recordFeatureUsage({
      shopId: session.shopId,
      adminId: session.adminId,
      featureKey: "customers",
      action: "CREATE",
      actorType: "admin",
      actorId: session.adminId,
      relatedRecordId: party.id,
    });
    return NextResponse.json(party, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
