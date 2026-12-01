import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/middleware/session";
import { listProducts } from "@/lib/services/catalog/product";
import { listCategories } from "@/lib/services/catalog/category";
import { getShopById } from "@/lib/services/business/shop";
import { getOrCreateItemSettings } from "@/lib/services/catalog/item-settings";
import { serializeProductsWithCost } from "@/lib/serialize";
import { ProductsManager } from "@/components/admin/products-manager";

export default async function ProductsPage() {
  const session = await getAdminSession();
  if (!session) redirect("/login");

  const [products, categories, shop, itemSettings] = await Promise.all([
    listProducts(session.shopId),
    listCategories(session.shopId),
    getShopById(session.shopId),
    getOrCreateItemSettings(session.shopId),
  ]);

  return (
    <ProductsManager
      initialProducts={serializeProductsWithCost(products)}
      categories={categories}
      currency={shop.currency}
      itemSettings={itemSettings}
    />
  );
}
