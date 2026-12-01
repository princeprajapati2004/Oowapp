import { redirect } from "next/navigation";
import Link from "next/link";
import { Table2 } from "lucide-react";
import { getAdminSession } from "@/lib/middleware/session";
import { getShopById } from "@/lib/services/business/shop";
import { db } from "@/lib/database/db";
import { buildTableBoard } from "@/lib/services/orders/table-session";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { TablesBoard } from "@/components/admin/tables-board";

export default async function TablesPage() {
  const session = await getAdminSession();
  if (!session) redirect("/login");

  const shop = await getShopById(session.shopId);

  if (!shop.enableTableQr) {
    return (
      <div className="flex h-[60vh] items-center justify-center px-4">
        <EmptyState
          icon={Table2}
          title="Table QR ordering is off"
          description='Enable "Table QR ordering" in Settings → Restaurant settings to start using the Tables board.'
          action={
            <Button render={<Link href="/admin/settings" />}>
              Go to Settings
            </Button>
          }
        />
      </div>
    );
  }

  const configuredTables: string[] = shop.tableNames ? JSON.parse(shop.tableNames) : [];
  const [taxRows, openSessions, tableStates] = await Promise.all([
    db.tax.findMany({ where: { shopId: shop.id, isEnabled: true } }),
    db.tableSession.findMany({
      where: { shopId: shop.id, status: { in: ["ACTIVE", "AWAITING_PAYMENT"] } },
      include: {
        orders: {
          where: { status: { not: "CANCELLED" } },
          include: { items: { include: { product: { select: { categoryId: true } } } } },
        },
      },
    }),
    db.tableState.findMany({ where: { shopId: shop.id } }),
  ]);
  const taxes = taxRows.map((t: (typeof taxRows)[number]) => ({ ...t, value: Number(t.value) }));

  const board = buildTableBoard(
    configuredTables,
    openSessions.map((s: (typeof openSessions)[number]) => ({
      id: s.id,
      tableNumber: s.tableNumber,
      status: s.status,
      createdAt: s.createdAt,
      billRequestedAt: s.billRequestedAt,
      customerName: s.customerName,
      guestCount: s.guestCount,
      paidAmount: s.paidAmount,
      orders: s.orders.map((o: (typeof s.orders)[number]) => ({
        status: o.status,
        items: o.items.map((item: (typeof o.items)[number]) => ({
          productId: item.productId,
          name: item.name,
          price: item.price,
          quantity: item.quantity,
          categoryId: item.product?.categoryId,
        })),
      })),
    })),
    taxes,
    tableStates.map((s: (typeof tableStates)[number]) => ({ tableNumber: s.tableNumber, state: s.state, note: s.note }))
  );

  return <TablesBoard initialTables={board} currency={shop.currency} />;
}
