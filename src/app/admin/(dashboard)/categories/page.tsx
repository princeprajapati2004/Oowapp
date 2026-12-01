import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/middleware/session";
import { listCategories } from "@/lib/services/catalog/category";
import { CategoriesManager } from "@/components/admin/categories-manager";

export default async function CategoriesPage() {
  const session = await getAdminSession();
  if (!session) redirect("/login");

  const categories = await listCategories(session.shopId);

  return <CategoriesManager initialCategories={categories} />;
}
