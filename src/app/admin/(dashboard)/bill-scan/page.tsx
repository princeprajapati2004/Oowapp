import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/middleware/session";
import { listProducts } from "@/lib/services/catalog/product";
import { listPartiesForPicker } from "@/lib/services/purchasing/party";
import { listSuppliersForPicker } from "@/lib/services/purchasing/purchase";
import { BillScanPage } from "@/components/admin/bill-scan/bill-scan-page";

export default async function AdminBillScanPage() {
  const session = await getAdminSession();
  if (!session) redirect("/login");

  const [products, parties, suppliers] = await Promise.all([
    listProducts(session.shopId),
    listPartiesForPicker(session.shopId),
    listSuppliersForPicker(session.shopId),
  ]);

  return (
    <BillScanPage
      products={products.map((p: (typeof products)[number]) => ({
        id: p.id,
        name: p.name,
        unit: p.unit,
        costPrice: p.costPrice != null ? Number(p.costPrice) : null,
      }))}
      parties={parties}
      suppliers={suppliers}
    />
  );
}
