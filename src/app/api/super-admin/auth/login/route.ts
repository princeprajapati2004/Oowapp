import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/database/db";
import {
  verifyPassword,
  signSuperAdminSession,
  SA_SESSION_COOKIE,
  SESSION_DURATION_SECONDS,
  hashPassword,
} from "@/lib/middleware/auth";
import { handleApiError } from "@/lib/middleware/api-utils";
import { writeAuditLog, extractRequestMeta } from "@/lib/services/business/audit-log";
import { checkRateLimit } from "@/lib/middleware/rate-limit";
import { sendEmail } from "@/lib/services/notifications/email";
import { buildSuperAdminLoginNotificationTemplate } from "@/lib/services/notifications/email-templates";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().optional(),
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

    // Check if this is the seed credential email from .env
    const seedEmail = process.env.SUPER_ADMIN_SEED_EMAIL;
    const seedPassword = process.env.SUPER_ADMIN_SEED_PASSWORD;
    const isSeedCredential = email === seedEmail;

    let superAdmin;

    if (isSeedCredential) {
      // For seed credentials: validate against .env, no database check needed
      if (!password || password !== seedPassword) {
        return NextResponse.json({ error: "Invalid password" }, { status: 401 });
      }

      // Check if super admin exists in database
      superAdmin = await db.superAdmin.findUnique({ where: { email } });

      // If not in database yet, create it
      if (!superAdmin) {
        const hashedPassword = await hashPassword(seedPassword);
        superAdmin = await db.superAdmin.create({
          data: {
            email,
            passwordHash: hashedPassword,
            name: "Super Admin",
          },
        });
      }
    } else {
      // For non-seed credentials: check database with password verification
      superAdmin = await db.superAdmin.findUnique({ where: { email } });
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

