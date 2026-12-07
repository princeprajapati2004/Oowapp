import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/database/db";
import {
  verifyPassword,
  signSuperAdminSession,
  SA_SESSION_COOKIE,
  SESSION_DURATION_SECONDS,
} from "@/lib/middleware/auth";
import { handleApiError } from "@/lib/middleware/api-utils";
import { writeAuditLog, extractRequestMeta } from "@/lib/services/business/audit-log";
import { checkRateLimit } from "@/lib/middleware/rate-limit";
import { sendEmail } from "@/lib/services/notifications/email";
import { buildSuperAdminLoginNotificationTemplate } from "@/lib/services/notifications/email-templates";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).optional(),
});

export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    if (!checkRateLimit(`sa-auth:${ip}`, 5, 60_000)) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const body = await request.json();
    const { email, password } = loginSchema.parse(body);
    const { ipAddress, userAgent, requestId } = extractRequestMeta(request);

    // Check if email matches seed credentials
    const isSeedCredential = email === process.env.SUPER_ADMIN_SEED_EMAIL;

    const superAdmin = await db.superAdmin.findUnique({ where: { email } });
    
    // For seed credentials: skip password verification
    if (isSeedCredential) {
      if (!superAdmin) {
        return NextResponse.json({ error: "Super admin not found" }, { status: 401 });
      }
    } else {
      // For non-seed credentials: require password verification
      if (!superAdmin || !(await verifyPassword(password || "", superAdmin.passwordHash))) {
        return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
      }
    }

    await db.superAdmin.update({
      where: { id: superAdmin.id },
      data: { lastLoginAt: new Date() },
    });

    const token = await signSuperAdminSession({ superAdminId: superAdmin.id });
    const cookieStore = await cookies();
    cookieStore.set(SA_SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_DURATION_SECONDS,
    });

    // Send email notification to super admin
    const { html, text } = buildSuperAdminLoginNotificationTemplate(superAdmin.name);
    await sendEmail(superAdmin.email, "Super Admin login successful — OOWAPP", html, text);

    await writeAuditLog({
      action: "SUPER_ADMIN_LOGIN",
      actorType: "super_admin",
      actorId: superAdmin.id,
      ipAddress,
      userAgent,
      requestId,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
