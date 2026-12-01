import { redirect } from "next/navigation";
import { ChefHat } from "lucide-react";
import { getAdminSession } from "@/lib/middleware/session";
import { getShopById } from "@/lib/services/business/shop";
import { db } from "@/lib/database/db";
import { toOrderEvent } from "@/lib/server/order-events";
import { EmptyState } from "@/components/shared/empty-state";
import { KitchenDisplay } from "@/components/admin/kitchen-display";

export default async function KitchenPage() {
  const session = await getAdminSession();
  if (!session) redirect("/login");

  const shop = await getShopById(session.shopId);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const shopAny = shop as any;
  if (!shop.saveOrdersToDb && shopAny.orderMode !== "DIRECT") {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <EmptyState
          icon={ChefHat}
          title="Order history is off"
          description='Enable "Direct Dashboard Ordering" or turn on "Save orders to database" in Settings to use the kitchen display.'
        />
      </div>
    );
  }

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [orders, completedToday] = await Promise.all([
    db.order.findMany({
      where: { shopId: session.shopId, status: { in: ["PENDING", "CONFIRMED", "PREPARING", "READY"] } },
      orderBy: { createdAt: "asc" },
      include: { items: true },
    }),
    db.order.findMany({
      where: { shopId: session.shopId, status: "COMPLETED", createdAt: { gte: startOfToday } },
      orderBy: { createdAt: "desc" },
      include: { items: true },
      take: 100,
    }),
  ]);

  return (
    <KitchenDisplay
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      initialOrders={(orders as any[]).map(toOrderEvent)}
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      completedToday={(completedToday as any[]).map(toOrderEvent)}
      shopName={shop.businessName}
      notificationSoundEnabled={shop.notificationSoundEnabled}
    />
  );
}
