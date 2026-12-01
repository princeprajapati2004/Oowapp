import { execFileSync } from "node:child_process";
import {
  TEST_DATABASE_URL,
  TEST_JWT_SECRET,
  TEST_CUSTOMER_JWT_SECRET,
  TEST_STAFF_JWT_SECRET,
  TEST_SA_JWT_SECRET,
} from "../constants";

// Playwright's spec-file loader can't import src/generated/prisma/client.ts
// directly (import.meta, ESM-only) — see tests/e2e/fixtures-cli.ts's header
// comment. This shells out to that CLI (via tsx, a genuine ESM runner) for
// every fixture operation instead.
function callFixtureCli<T>(command: string, args: Record<string, unknown> = {}): T {
  // Base64, not a raw JSON string — on Windows, execFileSync needs
  // shell:true to resolve the `npx` shim, and cmd.exe strips the quotes out
  // of a JSON arg before it reaches the script. Base64 has no characters
  // cmd.exe treats specially.
  const argsB64 = Buffer.from(JSON.stringify(args), "utf8").toString("base64");
  const output = execFileSync("npx", ["tsx", "tests/e2e/fixtures-cli.ts", command, argsB64], {
    cwd: process.cwd(),
    shell: process.platform === "win32",
    env: {
      ...process.env,
      DATABASE_URL: TEST_DATABASE_URL,
      JWT_SECRET: TEST_JWT_SECRET,
      CUSTOMER_JWT_SECRET: TEST_CUSTOMER_JWT_SECRET,
      STAFF_JWT_SECRET: TEST_STAFF_JWT_SECRET,
      SA_JWT_SECRET: TEST_SA_JWT_SECRET,
    },
    encoding: "utf8",
  });
  return JSON.parse(output) as T;
}

export function createTestAdminAndShop(shopOverrides: Partial<{ saveOrdersToDb: boolean }> = {}) {
  return callFixtureCli<{ admin: { id: string; email: string }; shop: { id: string; slug: string } }>(
    "createTestAdminAndShop",
    { shopOverrides }
  );
}

export function createTestCategory(shopId: string, name?: string) {
  return callFixtureCli<{ id: string }>("createTestCategory", { shopId, name });
}

export function createTestProduct(
  shopId: string,
  categoryId: string,
  overrides: Partial<{ name: string; price: number }> = {}
) {
  return callFixtureCli<{ id: string; name: string }>("createTestProduct", { shopId, categoryId, overrides });
}

export function sessionCookieFor(adminId: string, shopId: string) {
  return callFixtureCli<string>("sessionCookieFor", { adminId, shopId });
}

export function cleanupTestAdmin(adminId: string) {
  callFixtureCli("cleanupTestAdmin", { adminId });
}

export function createTestSuperAdmin() {
  return callFixtureCli<{ superAdmin: { id: string; email: string }; password: string }>("createTestSuperAdmin");
}

export function cleanupTestSuperAdmin(id: string) {
  callFixtureCli("cleanupTestSuperAdmin", { id });
}
