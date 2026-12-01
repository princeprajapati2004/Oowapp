import { test, expect } from "@playwright/test";
import {
  createTestAdminAndShop,
  createTestCategory,
  createTestProduct,
  sessionCookieFor,
  cleanupTestAdmin,
  createTestSuperAdmin,
  cleanupTestSuperAdmin,
} from "./fixture-client";
import { TEST_BASE_URL } from "../constants";

test.describe("Public pages render", () => {
  test("landing page renders", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Oowapp/i);
  });

  test("login page renders the email-entry step", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
    await expect(page.locator("#email")).toBeVisible();
    await expect(page.getByRole("button", { name: "Send code" })).toBeVisible();
  });

  test("super-admin login page renders", async ({ page }) => {
    await page.goto("/super-admin/login");
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
  });
});

test.describe("Admin auth guard", () => {
  test("an unauthenticated visit to the orders dashboard redirects to login", async ({ page }) => {
    await page.goto("/admin/orders");
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe("Super Admin login (the one role with real password auth — see Docs/TESTING.md)", () => {
  let superAdminId: string;
  let password: string;
  let email: string;

  test.beforeAll(async () => {
    const { superAdmin, password: pw } = await createTestSuperAdmin();
    superAdminId = superAdmin.id;
    email = superAdmin.email;
    password = pw;
  });

  test.afterAll(async () => {
    await cleanupTestSuperAdmin(superAdminId);
  });

  test("logs in with real credentials and reaches the dashboard", async ({ page }) => {
    await page.goto("/super-admin/login");
    await page.locator('input[type="email"]').fill(email);
    await page.locator('input[type="password"]').fill(password);
    await page.getByRole("button", { name: /log in|sign in/i }).click();
    await expect(page).toHaveURL(/\/super-admin$/);
    await expect(page.getByText("Total Businesses")).toBeVisible();
  });

  test("rejects the wrong password", async ({ page }) => {
    await page.goto("/super-admin/login");
    await page.locator('input[type="email"]').fill(email);
    await page.locator('input[type="password"]').fill("definitely-wrong-password");
    await page.getByRole("button", { name: /log in|sign in/i }).click();
    await expect(page).toHaveURL(/\/super-admin\/login/);
  });
});

test.describe("Customer menu page", () => {
  let adminId: string;
  let shopSlug: string;
  let productName: string;

  test.beforeAll(async () => {
    const { admin, shop } = await createTestAdminAndShop();
    adminId = admin.id;
    shopSlug = shop.slug;
    const category = await createTestCategory(shop.id, "E2E Category");
    productName = "E2E Masala Chai";
    await createTestProduct(shop.id, category.id, { name: productName, price: 25 });
  });

  test.afterAll(async () => {
    await cleanupTestAdmin(adminId);
  });

  test("shows the shop's menu with the seeded product", async ({ page }) => {
    await page.goto(`/order/${shopSlug}`);
    await expect(page.getByText(productName)).toBeVisible();
  });
});

test.describe("Authenticated admin orders view (session cookie injected directly — business-admin login is OTP-only, see Docs/TESTING.md)", () => {
  let adminId: string;
  let shopId: string;
  let billNumber: string;
  let cookieToken: string;

  test.beforeAll(async () => {
    // saveOrdersToDb defaults to false (Order.saveOrdersToDb in schema.prisma)
    // — explicitly enabled so the dashboard shows the orders list instead of
    // the "Order history is off" empty state.
    const { admin, shop } = await createTestAdminAndShop({ saveOrdersToDb: true });
    adminId = admin.id;
    shopId = shop.id;
    const category = await createTestCategory(shopId);
    const product = await createTestProduct(shopId, category.id, { name: "E2E Product", price: 50 });

    const cookie = await sessionCookieFor(adminId, shopId);
    cookieToken = cookie.split("=")[1];

    const res = await fetch(`${TEST_BASE_URL}/api/admin/orders`, {
      method: "POST",
      headers: { cookie, "content-type": "application/json" },
      body: JSON.stringify({
        paymentMethod: "CASH",
        items: [{ productId: product.id, name: product.name, price: 50, quantity: 1, categoryId: category.id }],
      }),
    });
    const body = (await res.json()) as { billNumber: string };
    billNumber = body.billNumber;
  });

  test.afterAll(async () => {
    await cleanupTestAdmin(adminId);
  });

  test("admin can see the seeded order in the dashboard orders list", async ({ page, context }) => {
    await context.addCookies([{ name: "session", value: cookieToken, url: TEST_BASE_URL }]);
    await page.goto("/admin/orders");
    // Not getByText(billNumber) — a short bill number like "1" also matches
    // the notification bell's unread-count badge. font-mono is the bill
    // number's own distinguishing class (see order-card.tsx).
    await expect(page.locator("p.font-mono", { hasText: billNumber })).toBeVisible();
  });
});
