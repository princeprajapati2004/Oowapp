import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/middleware/session";
import { assertFeatureEnabled } from "@/lib/services/business/feature-permission";
import { handleApiError } from "@/lib/middleware/api-utils";
import { couponSchema } from "@/lib/validation/coupon";
import { listCoupons, createCoupon } from "@/lib/services/pricing/coupon";
import { serializeCoupons, serializeCoupon } from "@/lib/serialize";

export async function GET() {
  try {
    const session = await requireAdminSession();
    await assertFeatureEnabled(session.shopId, "coupons");
    const coupons = await listCoupons(session.shopId);
    return NextResponse.json(serializeCoupons(coupons));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireAdminSession({ requireActiveSubscription: true });
    await assertFeatureEnabled(session.shopId, "coupons");
    const body = await request.json();
    const input = couponSchema.parse(body);
    const coupon = await createCoupon(session.shopId, input);
    return NextResponse.json(serializeCoupon(coupon), { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
