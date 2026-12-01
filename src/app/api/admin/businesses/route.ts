import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/middleware/session";
import { handleApiError } from "@/lib/middleware/api-utils";
import { addBusinessSchema } from "@/lib/validation/business";
import { createShopForAdmin, listShopsForAdmin } from "@/lib/services/business/shop";
import { checkSubscriptionLimit, assertLimitNotExceededInTx } from "@/lib/services/subscription/subscription-limits";
import { recordFeatureUsage } from "@/lib/services/subscription/subscription-usage";
import { db } from "@/lib/database/db";
import { writeAuditLog, extractRequestMeta } from "@/lib/services/business/audit-log";
import type { Prisma } from "@/generated/prisma/client";

export async function GET() {
  try {
    const session = await requireAdminSession();
    const shops = await listShopsForAdmin(session.adminId);
    return NextResponse.json({ shops });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireAdminSession({ requireActiveSubscription: true });
    const { limit, planName } = await checkSubscriptionLimit(session.adminId, "BUSINESSES", 1);
    const body = await request.json();
    const input = addBusinessSchema.parse(body);
    const { ipAddress, userAgent, requestId } = extractRequestMeta(request);

    // Recheck atomically, immediately before the insert — see the matching
    // comment in api/admin/products/route.ts.
    const shop = await db.$transaction(async (tx: Prisma.TransactionClient) => {
      await assertLimitNotExceededInTx(tx, session.adminId, "BUSINESSES", limit, planName, 1, (tx) =>
        tx.shop.count({ where: { adminId: session.adminId } })
      );
      return createShopForAdmin(session.adminId, input, tx);
    });
    await db.admin.update({
      where: { id: session.adminId },
      data: { lastActiveShopId: shop.id },
    });

    await writeAuditLog({
      action: "SHOP_CREATED",
      actorType: "admin",
      actorId: session.adminId,
      targetType: "shop",
      targetId: shop.id,
      shopId: shop.id,
      ipAddress,
      userAgent,
      requestId,
    });

    recordFeatureUsage({
      shopId: shop.id,
      adminId: session.adminId,
      featureKey: "branches",
      action: "CREATE",
      actorType: "admin",
      actorId: session.adminId,
      relatedRecordId: shop.id,
    });

    return NextResponse.json({ shop });
  } catch (error) {
    return handleApiError(error);
  }
}
