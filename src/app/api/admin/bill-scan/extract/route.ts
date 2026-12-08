import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/middleware/session";
import { handleApiError } from "@/lib/middleware/api-utils";
import { MAX_IMAGE_SIZE, sniffImageType, uploadImageToCloudinary } from "@/lib/services/image-upload";
import { scanBill, type BillScanCategory } from "@/lib/services/bill-scan/bill-scan";

const CATEGORIES: BillScanCategory[] = ["PURCHASE", "EXPENSE", "SALE"];

export async function POST(request: Request) {
  try {
    // New paid AI activity, same gate as manual order creation.
    const session = await requireAdminSession({ requireActiveSubscription: true });
    const formData = await request.formData();
    const file = formData.get("file");
    const category = formData.get("category");

    if (typeof category !== "string" || !CATEGORIES.includes(category as BillScanCategory)) {
      return NextResponse.json({ error: "Invalid bill category" }, { status: 400 });
    }
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }
    if (!file.type.startsWith("image/")) {
      return NextResponse.json({ error: "Only image files are allowed" }, { status: 400 });
    }
    if (file.size > MAX_IMAGE_SIZE) {
      return NextResponse.json({ error: "Image must be smaller than 4MB" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const sniffedType = sniffImageType(buffer);
    if (!sniffedType) {
      return NextResponse.json(
        { error: "File content doesn't match a supported image format (JPEG, PNG, GIF, WEBP)" },
        { status: 400 }
      );
    }

    const [uploadResult, scanResult] = await Promise.all([
      uploadImageToCloudinary(buffer, `shops/${session.shopId}/bill-scans`),
      scanBill(session.shopId, category as BillScanCategory, buffer, sniffedType),
    ]);

    return NextResponse.json({ imageUrl: uploadResult.secure_url, ...scanResult });
  } catch (error) {
    return handleApiError(error);
  }
}
