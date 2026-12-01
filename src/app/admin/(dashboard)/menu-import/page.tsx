import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/middleware/session";
import { getShopById } from "@/lib/services/business/shop";
import { listCategories } from "@/lib/services/catalog/category";
import { MenuImportManager } from "@/components/admin/menu-import-manager";

export default async function MenuImportPage() {
  const session = await getAdminSession();
  if (!session) redirect("/login");

  const [shop, categories] = await Promise.all([
    getShopById(session.shopId),
    listCategories(session.shopId),
  ]);

  return (
    <MenuImportManager categories={categories} currency={shop.currency} businessType={shop.businessType} />
  );
}
