/**
 * AI Bill Scan — upload a photo/screenshot of a bill and have Gemini read it
 * into structured fields, which the admin then reviews/edits in the normal
 * Purchase/Expense/Order form before saving (same human-in-the-loop shape as
 * the existing menu-import extract→commit flow). This module only extracts
 * and best-effort matches against existing Parties/Products — it never
 * creates or writes anything itself; the caller's existing
 * createPurchase/createExpense/order-create path does that, unchanged.
 */
import { GoogleGenAI, createUserContent, createPartFromBase64, Type } from "@google/genai";
import { z } from "zod";
import { db } from "@/lib/database/db";
import { caseInsensitive } from "@/lib/database/db-provider";
import { BillScanError } from "@/lib/middleware/api-utils";

export type BillScanCategory = "PURCHASE" | "EXPENSE" | "SALE";

// gemini-3.8-flash/3.7-flash/3.1-flash-lite all returned 503 "high demand"
// during testing (2026-12-07) — 3.5-flash-lite is the one confirmed working
// reliably for this image+JSON workload. Revisit if Google's availability
// changes; nothing else in this file is model-specific.
const MODEL = "gemini-3.5-flash-lite";

let cachedClient: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new BillScanError("AI bill scanning isn't set up yet — ask the shop owner to add a Gemini API key.");
  }
  if (!cachedClient) cachedClient = new GoogleGenAI({ apiKey });
  return cachedClient;
}

// ─── Per-category extraction shape ─────────────────────────────────────────
// Each category has a Zod schema (validates what Gemini actually returned)
// and a hand-written mirror as a Gemini responseSchema (constrains what it
// returns in the first place). Keep the two in sync when editing either.

export const lineItemExtractionSchema = z.object({
  name: z.string().min(1),
  quantity: z.number().positive(),
  price: z.number().nonnegative(),
});

const lineItemResponseSchema = {
  type: Type.OBJECT,
  properties: {
    name: { type: Type.STRING, description: "Product/item name exactly as printed on the bill" },
    quantity: { type: Type.NUMBER, description: "Quantity of this line item; 1 if not stated" },
    price: { type: Type.NUMBER, description: "Unit price for this item (not the line total)" },
  },
  required: ["name", "quantity", "price"],
};

export const purchaseExtractionSchema = z.object({
  supplierName: z.string().nullable(),
  supplierPhone: z.string().nullable(),
  invoiceNumber: z.string().nullable(),
  date: z.string().nullable(),
  items: z.array(lineItemExtractionSchema),
  taxAmount: z.number().nullable(),
  discountAmount: z.number().nullable(),
  grandTotal: z.number().nullable(),
});

export const expenseExtractionSchema = z.object({
  name: z.string().min(1),
  vendorName: z.string().nullable(),
  category: z.string().nullable(),
  amount: z.number().nonnegative(),
  date: z.string().nullable(),
  paymentMethod: z.string().nullable(),
  transactionReference: z.string().nullable(),
});

export const saleExtractionSchema = z.object({
  customerName: z.string().nullable(),
  customerPhone: z.string().nullable(),
  date: z.string().nullable(),
  items: z.array(lineItemExtractionSchema),
  paymentMethod: z.string().nullable(),
});

const CATEGORY_CONFIG = {
  PURCHASE: {
    zodSchema: purchaseExtractionSchema,
    prompt:
      "This image is a supplier purchase bill/invoice received by a shop (stock coming IN). " +
      "Read it and return JSON with: supplierName, supplierPhone (the seller/supplier issuing this bill, " +
      "not the buyer), invoiceNumber, date (ISO yyyy-mm-dd — assume the current year if no year is printed), " +
      "items (array of {name, quantity, price} — price is per-unit, not the line total), taxAmount, " +
      "discountAmount, grandTotal. Use null for any field you cannot determine from the image. Never invent " +
      "values that are not visibly printed on the bill.",
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        supplierName: { type: Type.STRING, nullable: true },
        supplierPhone: { type: Type.STRING, nullable: true },
        invoiceNumber: { type: Type.STRING, nullable: true },
        date: { type: Type.STRING, nullable: true },
        items: { type: Type.ARRAY, items: lineItemResponseSchema },
        taxAmount: { type: Type.NUMBER, nullable: true },
        discountAmount: { type: Type.NUMBER, nullable: true },
        grandTotal: { type: Type.NUMBER, nullable: true },
      },
      required: ["items"],
    },
  },
  EXPENSE: {
    zodSchema: expenseExtractionSchema,
    prompt:
      "This image is a business expense bill/receipt (rent, utilities, supplies, etc. — money going OUT, not " +
      "stock being purchased for resale). Read it and return JSON with: name (a short description of what this " +
      "expense is for, e.g. 'Electricity bill' or 'Office rent'), vendorName (who issued/was paid on this bill), " +
      "category (your best-guess label, e.g. 'Electricity', 'Rent', 'Internet'), amount (the total amount paid), " +
      "date (ISO yyyy-mm-dd — assume the current year if no year is printed), paymentMethod (e.g. CASH, UPI, " +
      "CARD, BANK_TRANSFER, CHEQUE — your best guess, or null), transactionReference (UPI/bank txn id or cheque " +
      "number if visible). Use null for any field you cannot determine. Never invent values not visibly printed.",
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING },
        vendorName: { type: Type.STRING, nullable: true },
        category: { type: Type.STRING, nullable: true },
        amount: { type: Type.NUMBER },
        date: { type: Type.STRING, nullable: true },
        paymentMethod: { type: Type.STRING, nullable: true },
        transactionReference: { type: Type.STRING, nullable: true },
      },
      required: ["name", "amount"],
    },
  },
  SALE: {
    zodSchema: saleExtractionSchema,
    prompt:
      "This image is a sales bill/invoice issued TO a customer (stock going OUT — a sale, not a purchase). Read " +
      "it and return JSON with: customerName, customerPhone (the buyer this bill was issued to), date (ISO " +
      "yyyy-mm-dd — assume the current year if no year is printed), items (array of {name, quantity, price} — " +
      "price is per-unit, not the line total), paymentMethod (e.g. CASH, UPI, CARD — your best guess, or null). " +
      "Use null for any field you cannot determine. Never invent values that are not visibly printed on the bill.",
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        customerName: { type: Type.STRING, nullable: true },
        customerPhone: { type: Type.STRING, nullable: true },
        date: { type: Type.STRING, nullable: true },
        items: { type: Type.ARRAY, items: lineItemResponseSchema },
        paymentMethod: { type: Type.STRING, nullable: true },
      },
      required: ["items"],
    },
  },
} as const;

async function extract<C extends BillScanCategory>(
  category: C,
  imageBuffer: Buffer,
  mimeType: string
): Promise<z.infer<(typeof CATEGORY_CONFIG)[C]["zodSchema"]>> {
  const ai = getClient();
  const { prompt, responseSchema, zodSchema } = CATEGORY_CONFIG[category];

  let text: string | undefined;
  try {
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: createUserContent([createPartFromBase64(imageBuffer.toString("base64"), mimeType), prompt]),
      config: { responseMimeType: "application/json", responseSchema },
    });
    text = response.text;
  } catch (err) {
    console.error("bill-scan: Gemini request failed", err);
    throw new BillScanError("Couldn't reach the AI service right now — please enter this bill manually.");
  }

  if (!text) {
    throw new BillScanError("Couldn't read this bill clearly — please enter it manually.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    console.error("bill-scan: Gemini response wasn't valid JSON", err, text);
    throw new BillScanError("Couldn't understand this bill's data — please enter it manually.");
  }

  const result = zodSchema.safeParse(parsed);
  if (!result.success) {
    console.error("bill-scan: Gemini response failed schema validation", result.error.issues, parsed);
    throw new BillScanError("Couldn't understand this bill's data — please enter it manually.");
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return result.data as any;
}

// ─── Matching against existing catalog data ────────────────────────────────
// Best-effort only: a miss just leaves the field unmatched for the admin to
// pick manually in the review step — never silently auto-creates a Party or
// Product.

async function matchParty(shopId: string, name: string | null, type: "SUPPLIER" | "CUSTOMER") {
  const trimmed = name?.trim();
  if (!trimmed) return null;
  return db.party.findFirst({
    where: { shopId, type, name: { contains: trimmed, ...caseInsensitive() } },
    select: { id: true, name: true, phone: true },
  });
}

async function matchProduct(shopId: string, name: string) {
  const trimmed = name.trim();
  if (!trimmed) return null;
  return db.product.findFirst({
    where: { shopId, name: { contains: trimmed, ...caseInsensitive() } },
    select: { id: true, name: true, unit: true, costPrice: true, price: true },
  });
}

export interface ScannedPurchase {
  supplier: { id: string; name: string; phone: string } | null;
  supplierNameRaw: string | null;
  invoiceNumber: string | null;
  date: string | null;
  items: Array<{
    scannedName: string;
    quantity: number;
    purchasePrice: number;
    matchedProduct: { id: string; name: string; unit: string | null } | null;
  }>;
  taxAmount: number | null;
  discountAmount: number | null;
  grandTotal: number | null;
}

export interface ScannedExpense {
  name: string;
  vendor: { id: string; name: string; phone: string } | null;
  vendorNameRaw: string | null;
  category: string | null;
  amount: number;
  date: string | null;
  paymentMethod: string | null;
  transactionReference: string | null;
}

export interface ScannedSale {
  customer: { id: string; name: string; phone: string } | null;
  customerNameRaw: string | null;
  customerPhoneRaw: string | null;
  date: string | null;
  items: Array<{
    scannedName: string;
    quantity: number;
    price: number;
    matchedProduct: { id: string; name: string } | null;
  }>;
  paymentMethod: string | null;
}

export type ScanResult =
  | { category: "PURCHASE"; data: ScannedPurchase }
  | { category: "EXPENSE"; data: ScannedExpense }
  | { category: "SALE"; data: ScannedSale };

export async function scanBill(
  shopId: string,
  category: BillScanCategory,
  imageBuffer: Buffer,
  mimeType: string
): Promise<ScanResult> {
  if (category === "PURCHASE") {
    const extracted = await extract("PURCHASE", imageBuffer, mimeType);
    const [supplier, items] = await Promise.all([
      matchParty(shopId, extracted.supplierName, "SUPPLIER"),
      Promise.all(
        extracted.items.map(async (item) => ({
          scannedName: item.name,
          quantity: item.quantity,
          purchasePrice: item.price,
          matchedProduct: await matchProduct(shopId, item.name).then((p) => (p ? { id: p.id, name: p.name, unit: p.unit } : null)),
        }))
      ),
    ]);
    return {
      category: "PURCHASE",
      data: {
        supplier: supplier ?? null,
        supplierNameRaw: extracted.supplierName,
        invoiceNumber: extracted.invoiceNumber,
        date: extracted.date,
        items,
        taxAmount: extracted.taxAmount,
        discountAmount: extracted.discountAmount,
        grandTotal: extracted.grandTotal,
      },
    };
  }

  if (category === "EXPENSE") {
    const extracted = await extract("EXPENSE", imageBuffer, mimeType);
    const vendor = await matchParty(shopId, extracted.vendorName, "SUPPLIER");
    return {
      category: "EXPENSE",
      data: {
        name: extracted.name,
        vendor: vendor ?? null,
        vendorNameRaw: extracted.vendorName,
        category: extracted.category,
        amount: extracted.amount,
        date: extracted.date,
        paymentMethod: extracted.paymentMethod,
        transactionReference: extracted.transactionReference,
      },
    };
  }

  const extracted = await extract("SALE", imageBuffer, mimeType);
  const [customer, items] = await Promise.all([
    matchParty(shopId, extracted.customerName, "CUSTOMER"),
    Promise.all(
      extracted.items.map(async (item) => ({
        scannedName: item.name,
        quantity: item.quantity,
        price: item.price,
        matchedProduct: await matchProduct(shopId, item.name).then((p) => (p ? { id: p.id, name: p.name } : null)),
      }))
    ),
  ]);
  return {
    category: "SALE",
    data: {
      customer: customer ?? null,
      customerNameRaw: extracted.customerName,
      customerPhoneRaw: extracted.customerPhone,
      date: extracted.date,
      items,
      paymentMethod: extracted.paymentMethod,
    },
  };
}
