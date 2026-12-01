import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/middleware/session";
import { getShopById } from "@/lib/services/business/shop";
import { CashbackReportView } from "@/components/admin/reports/cashback/cashback-report-view";

export default async function CashbackReportPage() {
  const session = await getAdminSession();
  if (!session) redirect("/login");

  const shop = await getShopById(session.shopId);

  return (
    <CashbackReportView
      shop={{
        businessName: shop.businessName,
        address: shop.address,
        gstNumber: shop.gstNumber,
        phone: shop.phone,
      }}
    />
  );
}
