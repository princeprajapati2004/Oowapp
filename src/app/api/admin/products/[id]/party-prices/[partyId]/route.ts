import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/middleware/session";
import { handleApiError } from "@/lib/middleware/api-utils";
import { removePartyPrice } from "@/lib/services/purchasing/party-pricing";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string; partyId: string }> }
) {
  try {
    const session = await requireAdminSession({ requireActiveSubscription: true });
    const { id, partyId } = await params;
    await removePartyPrice(session.shopId, id, partyId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
