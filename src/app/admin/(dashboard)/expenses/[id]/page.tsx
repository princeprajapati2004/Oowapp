import { notFound, redirect } from "next/navigation";
import { getAdminSession } from "@/lib/middleware/session";
import { getShopById } from "@/lib/services/business/shop";
import { getExpense } from "@/lib/services/purchasing/expense";
import { listPartiesForPicker } from "@/lib/services/purchasing/party";
import { NotFoundError } from "@/lib/middleware/api-utils";
import { ExpenseDetail } from "@/components/admin/expense-detail";
import type { Expense } from "@/components/admin/expense-form";

export default async function ExpenseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getAdminSession();
  if (!session) redirect("/login");

  const { id } = await params;

  let expense;
  try {
    expense = await getExpense(session.shopId, id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }

  const [shop, parties] = await Promise.all([
    getShopById(session.shopId),
    listPartiesForPicker(session.shopId),
  ]);

  return <ExpenseDetail initialExpense={expense as Expense} parties={parties} currency={shop.currency} />;
}
