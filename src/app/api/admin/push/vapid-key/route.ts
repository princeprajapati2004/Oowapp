import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/middleware/session";
import { handleApiError } from "@/lib/middleware/api-utils";

export async function GET() {
  try {
    await requireAdminSession();
    const publicKey = process.env.VAPID_PUBLIC_KEY ?? null;
    return NextResponse.json({ publicKey });
  } catch (error) {
    return handleApiError(error);
  }
}
