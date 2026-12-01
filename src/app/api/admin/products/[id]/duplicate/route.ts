import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/middleware/session";
import { handleApiError } from "@/lib/middleware/api-utils";
import { duplicateProduct } from "@/lib/services/catalog/product";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAdminSession({ requireActiveSubscription: true });
    const { id } = await params;
    const product = await duplicateProduct(session.shopId, id);
    return NextResponse.json(product, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
