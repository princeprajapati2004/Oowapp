import { notFound } from "next/navigation";
import { getPublicShopBundle } from "@/lib/services/business/shop";
import { serializeProducts } from "@/lib/serialize";
import { resolveCustomerIdentity, resolveActiveTableSession } from "@/lib/services/orders/customer-order-session";
import { getShopRatingSummary } from "@/lib/services/loyalty/review";
import { db } from "@/lib/database/db";
import { CustomerMenu } from "@/components/customer/customer-menu";
import type { CustomerProduct } from "@/lib/types/customer";

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ table?: string }>;
}) {
  const [{ slug }, resolvedSearch] = await Promise.all([params, searchParams]);
  const shop = await getPublicShopBundle(slug);

  if (!shop) {
    notFound();
  }

  const prefilledTable = resolvedSearch.table?.trim() || undefined;
  // taxes carries Prisma Decimal fields and isn't needed here — the bill math
  // lives on the Current Order page (/order/[slug]/bill), which fetches its own copy.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { categories, products, taxes: _t, ...shopInfo } = shop;

  const shopRow = await db.shop.findUnique({ where: { slug }, select: { id: true } });

  const { customer } = shopRow
    ? await resolveCustomerIdentity(shopRow.id)
    : { customer: null };

  const activeSession = shopRow
    ? await resolveActiveTableSession({ shopId: shopRow.id, enableTableQr: shop.enableTableQr, tableNumber: prefilledTable })
    : null;

  const ratingSummary = shopRow ? await getShopRatingSummary(shopRow.id) : null;

  return (
    <CustomerMenu
      shop={shopInfo}
      categories={categories}
      products={serializeProducts(products) as CustomerProduct[]}
      prefilledTable={prefilledTable}
      customer={customer}
      activeSession={activeSession}
      ratingSummary={ratingSummary}
    />
  );
}
