import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/middleware/session";
import { handleApiError } from "@/lib/middleware/api-utils";
import { getShopById, updateShopSettings } from "@/lib/services/business/shop";
import { assertFeatureEnabled } from "@/lib/services/business/feature-permission";
import {
  businessInfoSchema,
  paymentSettingsSchema,
  paymentGatewaySchema,
  orderSettingsSchema,
  menuSettingsSchema,
  restaurantSettingsSchema,
  notificationSettingsSchema,
  billNumberingSchema,
  billNumberResetSchema,
  printSettingsSchema,
  autoPrintSettingsSchema,
} from "@/lib/validation/shop-settings";

export async function GET() {
  try {
    const session = await requireAdminSession();
    const shop = await getShopById(session.shopId);
    return NextResponse.json(shop);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireAdminSession();
    const { section, ...rest } = await request.json();

    let data;
    if (section === "business") data = businessInfoSchema.parse(rest);
    else if (section === "payment") data = paymentSettingsSchema.parse(rest);
    else if (section === "payment_gateway") {
      await assertFeatureEnabled(session.shopId, "customer_payment_gateway");
      data = paymentGatewaySchema.parse(rest);
    } else if (section === "orders") data = orderSettingsSchema.parse(rest);
    else if (section === "restaurant") {
      const parsed = restaurantSettingsSchema.parse(rest);
      data = {
        enableTableQr: parsed.enableTableQr,
        tableNames: JSON.stringify(parsed.tableNames),
        orderMode: parsed.orderMode,
      };
    } else if (section === "menu") data = menuSettingsSchema.parse(rest);
    else if (section === "notifications") {
      // Partial, unlike most other sections — lets the notification bell's
      // quick sound-mute toggle PATCH just { notificationSoundEnabled }
      // without needing to also know/resend the two push-preference booleans.
      data = notificationSettingsSchema.partial().parse(rest);
    } else if (section === "billNumbering") {
      const parsed = billNumberingSchema.parse(rest);
      data = { billNumberPrefix: parsed.billNumberPrefix || "" };
    } else if (section === "billNumberReset") {
      data = billNumberResetSchema.parse(rest);
    } else if (section === "print") {
      data = printSettingsSchema.parse(rest);
    } else if (section === "autoPrint") {
      data = autoPrintSettingsSchema.parse(rest);
    } else return NextResponse.json({ error: "Unknown settings section" }, { status: 400 });

    const shop = await updateShopSettings(session.shopId, data);
    return NextResponse.json(shop);
  } catch (error) {
    return handleApiError(error);
  }
}
