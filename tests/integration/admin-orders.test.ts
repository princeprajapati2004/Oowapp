import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { db } from "@/lib/database/db";
import { TEST_BASE_URL } from "../constants";
import { createTestAdminAndShop, createTestCategory, createTestProduct, sessionCookieFor, cleanupTestAdmin } from "../fixtures";

describe("Admin orders API", () => {
  let adminId: string;
  let shopId: string;
  let categoryId: string;
  let productId: string;
  let cookie: string;

  beforeAll(async () => {
    const { admin, shop } = await createTestAdminAndShop();
    adminId = admin.id;
    shopId = shop.id;
    const category = await createTestCategory(shopId);
    categoryId = category.id;
    const product = await createTestProduct(shopId, categoryId, { name: "Masala Chai", price: 20 });
    productId = product.id;
    cookie = await sessionCookieFor(adminId, shopId);
  });

  afterAll(async () => {
    await cleanupTestAdmin(adminId);
  });

  describe("authentication", () => {
    it("rejects a request with no session cookie", async () => {
      const res = await fetch(`${TEST_BASE_URL}/api/admin/orders`);
      expect(res.status).toBe(401);
    });

    it("rejects a forged/garbage session cookie", async () => {
      const res = await fetch(`${TEST_BASE_URL}/api/admin/orders`, {
        headers: { cookie: "session=not-a-real-jwt" },
      });
      expect(res.status).toBe(401);
    });

    it("accepts a valid session cookie", async () => {
      const res = await fetch(`${TEST_BASE_URL}/api/admin/orders`, { headers: { cookie } });
      expect(res.status).toBe(200);
    });
  });

  describe("order creation", () => {
    it("rejects an order with no items", async () => {
      const res = await fetch(`${TEST_BASE_URL}/api/admin/orders`, {
        method: "POST",
        headers: { cookie, "content-type": "application/json" },
        body: JSON.stringify({ items: [] }),
      });
      expect(res.status).toBe(400);
    });

    it("creates a manual order and persists the correct bill total", async () => {
      const res = await fetch(`${TEST_BASE_URL}/api/admin/orders`, {
        method: "POST",
        headers: { cookie, "content-type": "application/json" },
        body: JSON.stringify({
          paymentMethod: "CASH",
          items: [{ productId, name: "Masala Chai", price: 20, quantity: 3, categoryId }],
        }),
      });
      expect(res.status).toBe(201);
      const body = (await res.json()) as { orderId: string; billNumber: string };
      expect(body.orderId).toBeTruthy();

      const stored = await db.order.findUnique({ where: { id: body.orderId } });
      expect(stored).toBeTruthy();
      expect(Number(stored!.subtotal)).toBe(60); // 20 * 3
      expect(Number(stored!.grandTotal)).toBe(60); // no taxes configured
      expect(stored!.status).toBe("PENDING");
    });
  });

  describe("order listing and status transitions", () => {
    let orderId: string;

    beforeAll(async () => {
      const res = await fetch(`${TEST_BASE_URL}/api/admin/orders`, {
        method: "POST",
        headers: { cookie, "content-type": "application/json" },
        body: JSON.stringify({
          paymentMethod: "CASH",
          items: [{ productId, name: "Masala Chai", price: 20, quantity: 1, categoryId }],
        }),
      });
      const body = (await res.json()) as { orderId: string };
      orderId = body.orderId;
    });

    it("appears in the shop's order list", async () => {
      const res = await fetch(`${TEST_BASE_URL}/api/admin/orders`, { headers: { cookie } });
      const body = (await res.json()) as { orders: Array<{ id: string }> };
      expect(body.orders.some((o) => o.id === orderId)).toBe(true);
    });

    it("allows the valid next status transition (PENDING -> CONFIRMED)", async () => {
      const res = await fetch(`${TEST_BASE_URL}/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { cookie, "content-type": "application/json" },
        body: JSON.stringify({ action: "status", status: "CONFIRMED" }),
      });
      expect(res.status).toBe(200);
      const stored = await db.order.findUnique({ where: { id: orderId } });
      expect(stored!.status).toBe("CONFIRMED");
    });

    it("rejects a skip-ahead status transition (CONFIRMED -> DELIVERED)", async () => {
      const res = await fetch(`${TEST_BASE_URL}/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { cookie, "content-type": "application/json" },
        body: JSON.stringify({ action: "status", status: "DELIVERED" }),
      });
      expect(res.status).toBe(409);
      const stored = await db.order.findUnique({ where: { id: orderId } });
      expect(stored!.status).toBe("CONFIRMED"); // unchanged
    });
  });

  describe("cross-tenant isolation", () => {
    it("can't see or modify another shop's order", async () => {
      const other = await createTestAdminAndShop();
      try {
        const createRes = await fetch(`${TEST_BASE_URL}/api/admin/orders`, {
          method: "POST",
          headers: { cookie, "content-type": "application/json" },
          body: JSON.stringify({
            paymentMethod: "CASH",
            items: [{ productId, name: "Masala Chai", price: 20, quantity: 1, categoryId }],
          }),
        });
        const { orderId } = (await createRes.json()) as { orderId: string };

        const otherCookie = await sessionCookieFor(other.admin.id, other.shop.id);
        const patchRes = await fetch(`${TEST_BASE_URL}/api/admin/orders/${orderId}`, {
          method: "PATCH",
          headers: { cookie: otherCookie, "content-type": "application/json" },
          body: JSON.stringify({ action: "status", status: "CONFIRMED" }),
        });
        expect(patchRes.status).toBe(404);
      } finally {
        await cleanupTestAdmin(other.admin.id);
      }
    });
  });
});
