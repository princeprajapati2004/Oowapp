import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/middleware/session";
import { assertFeatureEnabled } from "@/lib/services/business/feature-permission";
import { handleApiError } from "@/lib/middleware/api-utils";
import { expenseSchema } from "@/lib/validation/expense";
import { updateExpense, deleteExpense } from "@/lib/services/purchasing/expense";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAdminSession({ requireActiveSubscription: true });
    await assertFeatureEnabled(session.shopId, "expenses");
    const { id } = await params;

    const body = await request.json();
    const input = expenseSchema.partial().parse(body);

    const expense = await updateExpense(session.shopId, id, input);

    return NextResponse.json(expense);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAdminSession({ requireActiveSubscription: true });
    await assertFeatureEnabled(session.shopId, "expenses");
    const { id } = await params;

    await deleteExpense(session.shopId, id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
