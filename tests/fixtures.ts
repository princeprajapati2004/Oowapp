import { db } from "@/lib/database/db";
import { signSession, hashPassword } from "@/lib/middleware/auth";
import { slugify, randomSuffix } from "@/lib/utils/slugify";

/**
 * Creates a fresh Admin + Shop pair for one test. No Subscription row is
 * created on purpose — getCurrentSubscription() falls back to a virtual
 * 15-day TRIAL for admins with none (see subscription.ts), which is exactly
 * what a just-signed-up admin looks like, so this is the realistic default
 * rather than a shortcut.
 */
export async function createTestAdminAndShop(shopOverrides: Partial<{ saveOrdersToDb: boolean }> = {}) {
  const suffix = randomSuffix(8);
  const admin = await db.admin.create({
    data: {
      email: `test-admin-${suffix}@example.test`,
      emailVerified: true,
    },
  });
  const shop = await db.shop.create({
    data: {
      adminId: admin.id,
      slug: slugify(`test-shop-${suffix}`),
      businessName: `Test Shop ${suffix}`,
      whatsappNumber: "919999999999",
      ...shopOverrides,
    },
  });
  return { admin, shop };
}

export async function createTestCategory(shopId: string, name = "Test Category") {
  return db.category.create({ data: { shopId, name } });
}

export async function createTestProduct(shopId: string, categoryId: string, overrides: Partial<{ name: string; price: number }> = {}) {
  return db.product.create({
    data: {
      shopId,
      categoryId,
      name: overrides.name ?? "Test Product",
      price: overrides.price ?? 100,
    },
  });
}

export async function sessionCookieFor(adminId: string, shopId: string) {
  const token = await signSession({ adminId, shopId });
  return `session=${token}`;
}

/**
 * Deletes everything created for one admin, by the explicit id captured at
 * creation time — never a "most recent row" heuristic. Cascades (shop,
 * category, product, order, ...) are all onDelete: Cascade from Admin/Shop
 * in schema.prisma, so deleting the Admin is sufficient.
 */
export async function cleanupTestAdmin(adminId: string) {
  await db.admin.delete({ where: { id: adminId } }).catch(() => {
    // Already deleted by the test itself (e.g. an account-deletion flow) — fine.
  });
}

export async function cleanupTestPlan(planId: string) {
  await db.plan.delete({ where: { id: planId } }).catch(() => {});
}

/**
 * Super Admin is the one role in this app still using password auth (every
 * other role is OTP-only — see auth.ts), so it's the only login flow an E2E
 * test can drive through the real browser form instead of injecting a
 * cookie. Returns the plaintext password alongside the row since the hash
 * is one-way.
 */
export async function createTestSuperAdmin() {
  const suffix = randomSuffix(8);
  const password = `Test-${suffix}-Pw1`;
  const superAdmin = await db.superAdmin.create({
    data: {
      email: `test-sa-${suffix}@example.test`,
      passwordHash: await hashPassword(password),
      name: `Test Super Admin ${suffix}`,
    },
  });
  return { superAdmin, password };
}

export async function cleanupTestSuperAdmin(id: string) {
  await db.superAdmin.delete({ where: { id } }).catch(() => {});
}
