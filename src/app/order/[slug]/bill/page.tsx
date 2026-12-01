import { notFound } from "next/navigation";
import { getPublicShopBundle } from "@/lib/services/business/shop";
import { serializeTaxes } from "@/lib/serialize";
import { resolveCustomerIdentity, resolveActiveTableSession } from "@/lib/services/orders/customer-order-session";
import { db } from "@/lib/database/db";
import { CurrentOrderPage } from "@/components/customer/current-order-page";
import type { CustomerTax } from "@/lib/types/customer";

export default async function BillPage({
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
  // categories/products carry Prisma Decimal price fields which can't cross
  // the Server->Client boundary — dropped here; menu page serializes and forwards them.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { categories: _c, products: _p, taxes, ...shopInfo } = shop;

  const shopRow = await db.shop.findUnique({ where: { slug }, select: { id: true } });

  const { customer, verifiedPhone } = shopRow
    ? await resolveCustomerIdentity(shopRow.id)
    : { customer: null, verifiedPhone: null };

  const activeSession = shopRow
    ? await resolveActiveTableSession({ shopId: shopRow.id, enableTableQr: shop.enableTableQr, tableNumber: prefilledTable })
    : null;

  return (
    <CurrentOrderPage
      shop={shopInfo}
      taxes={serializeTaxes(taxes) as CustomerTax[]}
      prefilledTable={prefilledTable}
      customer={customer}
      activeSession={activeSession}
      verifiedPhone={verifiedPhone}
    />
  );
}
