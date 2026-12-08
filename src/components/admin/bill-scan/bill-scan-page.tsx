"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Receipt, Wallet, ShoppingBag, Upload, Loader2, ChevronLeft, ImageIcon, Plus, Trash2, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ReportPageHeader } from "@/components/admin/reports/report-page-header";
import { PurchaseForm, type PurchaseScanPrefill } from "@/components/admin/purchases/purchase-form";
import {
  ExpenseFormFields,
  DEFAULT_EXPENSE_FORM,
  validateExpenseForm,
  type ExpenseFormData,
  type Vendor,
} from "@/components/admin/expense-form";
import { EXPENSE_CATEGORIES, EXPENSE_PAYMENT_METHODS } from "@/lib/validation/expense";
import { api, ApiError } from "@/lib/api-client";

type Category = "PURCHASE" | "EXPENSE" | "SALE";

interface Product {
  id: string;
  name: string;
  unit: string | null;
  costPrice: number | null;
}
interface Supplier {
  id: string;
  name: string;
  phone: string;
  gstNumber: string | null;
}

interface ScannedPurchaseData {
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
}

interface ScannedExpenseData {
  name: string;
  vendor: { id: string; name: string; phone: string } | null;
  category: string | null;
  amount: number;
  date: string | null;
  paymentMethod: string | null;
  transactionReference: string | null;
}

interface ScannedSaleData {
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
}

type ScanResponse =
  | { imageUrl: string; category: "PURCHASE"; data: ScannedPurchaseData }
  | { imageUrl: string; category: "EXPENSE"; data: ScannedExpenseData }
  | { imageUrl: string; category: "SALE"; data: ScannedSaleData };

const CATEGORIES: { value: Category; label: string; description: string; icon: LucideIcon }[] = [
  {
    value: "PURCHASE",
    label: "Purchase Bill",
    description: "Seller / product bill — stock you received from a supplier",
    icon: ShoppingBag,
  },
  {
    value: "EXPENSE",
    label: "Expense Bill",
    description: "Rent, electricity, and other business spend",
    icon: Wallet,
  },
  {
    value: "SALE",
    label: "Sales Bill",
    description: "Buyer bill — a bill you issued to a customer",
    icon: Receipt,
  },
];

export function BillScanPage({
  products,
  parties,
  suppliers,
}: {
  products: Product[];
  parties: Vendor[];
  suppliers: Supplier[];
}) {
  const [step, setStep] = useState<"category" | "upload" | "review">("category");
  const [category, setCategory] = useState<Category | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [result, setResult] = useState<ScanResponse | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function chooseCategory(c: Category) {
    setCategory(c);
    setStep("upload");
  }

  function onFileSelected(f: File | undefined) {
    if (!f) return;
    setFile(f);
    setPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(f);
    });
  }

  function backToCategory() {
    setStep("category");
    setCategory(null);
    setFile(null);
    setPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }

  async function handleScan() {
    if (!category || !file) return;
    setExtracting(true);
    try {
      const formData = new FormData();
      formData.append("category", category);
      formData.append("file", file);
      const res = await fetch("/api/admin/bill-scan/extract", { method: "POST", body: formData });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? "Couldn't read this bill — please try another photo.");
      setResult(body as ScanResponse);
      setStep("review");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't read this bill");
    } finally {
      setExtracting(false);
    }
  }

  if (step === "review" && result) {
    if (result.category === "PURCHASE") {
      const prefill: PurchaseScanPrefill = {
        billImageUrl: result.imageUrl,
        supplierId: result.data.supplier?.id,
        supplierNameRaw: result.data.supplierNameRaw,
        invoiceNumber: result.data.invoiceNumber,
        purchaseDate: result.data.date,
        items: result.data.items.map((item) => ({
          productId: item.matchedProduct?.id,
          quantity: item.quantity,
          purchasePrice: item.purchasePrice,
          scannedName: item.scannedName,
        })),
      };
      return <PurchaseForm products={products} suppliers={suppliers} initialScan={prefill} />;
    }
    if (result.category === "EXPENSE") {
      return <ScannedExpenseReview parties={parties} data={result.data} imageUrl={result.imageUrl} />;
    }
    return <ScannedSaleReview data={result.data} imageUrl={result.imageUrl} />;
  }

  return (
    <div className="max-w-2xl space-y-5">
      <ReportPageHeader
        title="Scan Bill"
        description="Upload a photo or screenshot of a bill and let AI fill in the entry for you."
      />

      {step === "category" ? (
        <div className="space-y-2.5">
          {CATEGORIES.map((c) => {
            const Icon = c.icon;
            return (
              <button
                key={c.value}
                type="button"
                onClick={() => chooseCategory(c.value)}
                className="flex min-h-11 w-full items-center gap-3 rounded-xl border bg-card px-4 py-3.5 text-left transition-colors hover:bg-muted/50 active:bg-muted"
              >
                <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10">
                  <Icon className="size-5 text-primary" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{c.label}</p>
                  <p className="text-xs text-muted-foreground">{c.description}</p>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="space-y-4">
          <Button variant="ghost" size="sm" className="gap-1.5 -ml-2" onClick={backToCategory}>
            <ChevronLeft className="size-4" /> Change category
          </Button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => onFileSelected(e.target.files?.[0])}
          />

          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="Selected bill" className="max-h-80 w-full rounded-lg border object-contain" />
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex h-48 w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed text-muted-foreground hover:bg-muted/40"
            >
              <ImageIcon className="size-8" />
              <span className="text-sm">Tap to take a photo or choose an image</span>
            </button>
          )}

          <div className="flex gap-2">
            {preview ? (
              <Button variant="outline" onClick={() => fileInputRef.current?.click()} disabled={extracting}>
                Choose another
              </Button>
            ) : null}
            <Button className="flex-1 gap-2" disabled={!file || extracting} onClick={handleScan}>
              {extracting ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Reading bill…
                </>
              ) : (
                <>
                  <Upload className="size-4" /> Scan with AI
                </>
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Expense review ─────────────────────────────────────────────────────────

function ScannedExpenseReview({
  parties,
  data,
  imageUrl,
}: {
  parties: Vendor[];
  data: ScannedExpenseData;
  imageUrl: string;
}) {
  const router = useRouter();
  const knownCategories = EXPENSE_CATEGORIES as readonly string[];
  const matchedCategory = data.category && knownCategories.includes(data.category) ? data.category : null;
  const matchedPaymentMethod =
    data.paymentMethod && (EXPENSE_PAYMENT_METHODS as readonly string[]).includes(data.paymentMethod.toUpperCase())
      ? data.paymentMethod.toUpperCase()
      : "CASH";

  const [form, setForm] = useState<ExpenseFormData>(() => ({
    ...DEFAULT_EXPENSE_FORM,
    name: data.name || DEFAULT_EXPENSE_FORM.name,
    category: matchedCategory ?? (data.category ? "__custom__" : DEFAULT_EXPENSE_FORM.category),
    customCategory: matchedCategory ? "" : data.category ?? "",
    amount: data.amount ? String(data.amount) : "",
    date: data.date ? data.date.slice(0, 10) : DEFAULT_EXPENSE_FORM.date,
    paymentMethod: matchedPaymentMethod,
    transactionReference: data.transactionReference ?? "",
    partyId: data.vendor?.id ?? "",
  }));
  const [errors, setErrors] = useState<Partial<Record<keyof ExpenseFormData, string>>>({});
  const [saving, setSaving] = useState(false);

  function onChange<K extends keyof ExpenseFormData>(key: K, value: ExpenseFormData[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  }

  async function handleSave() {
    const validated = validateExpenseForm(form);
    if (validated.errors) {
      setErrors(validated.errors);
      return;
    }
    setSaving(true);
    try {
      await api.post("/api/admin/expenses", { ...validated.input, billImageUrl: imageUrl });
      toast.success("Expense recorded");
      router.push("/admin/expenses");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to record expense");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-md space-y-4">
      <ReportPageHeader title="New Expense" description="Record a business expense." />
      <a
        href={imageUrl}
        target="_blank"
        rel="noreferrer"
        className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground hover:bg-muted/60"
      >
        <ImageIcon className="size-3.5 shrink-0" />
        Pre-filled from a scanned bill — fields below were read by AI, please check them. View scanned image.
      </a>
      <ExpenseFormFields form={form} errors={errors} parties={parties} onChange={onChange} />
      <Button className="h-11 w-full" disabled={saving} onClick={handleSave}>
        {saving ? "Saving…" : "Add Expense"}
      </Button>
    </div>
  );
}

// ─── Sale (buyer bill) review ───────────────────────────────────────────────

interface SaleItemRow {
  name: string;
  quantity: string;
  price: string;
  productId?: string;
}

const SALE_PAYMENT_METHODS = [
  { value: "CASH", label: "Cash" },
  { value: "UPI", label: "UPI" },
  { value: "CARD", label: "Card" },
  { value: "ONLINE", label: "Online Payment" },
];

function ScannedSaleReview({ data, imageUrl }: { data: ScannedSaleData; imageUrl: string }) {
  const router = useRouter();
  const [customerName, setCustomerName] = useState(data.customer?.name ?? data.customerNameRaw ?? "");
  const [customerPhone, setCustomerPhone] = useState(data.customer?.phone ?? data.customerPhoneRaw ?? "");
  const [items, setItems] = useState<SaleItemRow[]>(() =>
    data.items.length
      ? data.items.map((item) => ({
          name: item.matchedProduct?.name ?? item.scannedName,
          quantity: String(item.quantity || 1),
          price: String(item.price || ""),
          productId: item.matchedProduct?.id,
        }))
      : [{ name: "", quantity: "1", price: "" }]
  );
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [submitting, setSubmitting] = useState(false);

  function updateItem(index: number, patch: Partial<SaleItemRow>) {
    setItems((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }
  function addRow() {
    setItems((prev) => [...prev, { name: "", quantity: "1", price: "" }]);
  }
  function removeRow(index: number) {
    setItems((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
  }

  const grandTotal = items.reduce((sum, row) => sum + (Number(row.quantity) || 0) * (Number(row.price) || 0), 0);

  async function handleSubmit() {
    const validItems = items.filter((row) => row.name.trim() && Number(row.quantity) > 0);
    if (validItems.length === 0) {
      toast.error("Add at least one item");
      return;
    }
    setSubmitting(true);
    try {
      const order = await api.post<{ id: string }>("/api/admin/orders", {
        customerName: customerName || undefined,
        customerPhone: customerPhone || undefined,
        paymentMethod,
        items: validItems.map((row) => ({
          productId: row.productId,
          name: row.name.trim(),
          price: Number(row.price) || 0,
          quantity: Number(row.quantity),
          categoryId: "",
        })),
        notes: "Created from AI Bill Scan",
        billImageUrl: imageUrl,
      });
      toast.success("Sale recorded");
      router.push(`/admin/orders/${order.id}`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to record sale");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-5">
      <ReportPageHeader title="New Sale" description="Record a bill issued to a customer." />
      <a
        href={imageUrl}
        target="_blank"
        rel="noreferrer"
        className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground hover:bg-muted/60"
      >
        <ImageIcon className="size-3.5 shrink-0" />
        Pre-filled from a scanned bill — fields below were read by AI, please check them. View scanned image.
      </a>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Customer name (optional)</Label>
          <Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="h-10" />
        </div>
        <div className="space-y-1.5">
          <Label>Customer phone (optional)</Label>
          <Input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className="h-10" />
        </div>
      </div>

      <div className="space-y-2">
        <Label>Items</Label>
        <div className="space-y-2">
          {items.map((row, index) => (
            <div key={index} className="grid grid-cols-1 gap-2 rounded-lg p-3 ring-1 ring-foreground/10 sm:grid-cols-[2fr_1fr_1fr_auto]">
              <Input
                placeholder="Item name"
                value={row.name}
                onChange={(e) => updateItem(index, { name: e.target.value })}
                className="h-10"
              />
              <Input
                type="number"
                min="1"
                placeholder="Qty"
                value={row.quantity}
                onChange={(e) => updateItem(index, { quantity: e.target.value })}
                className="h-10"
              />
              <Input
                type="number"
                min="0"
                step="0.01"
                placeholder="Price/unit"
                value={row.price}
                onChange={(e) => updateItem(index, { price: e.target.value })}
                className="h-10"
              />
              <Button variant="ghost" size="icon" onClick={() => removeRow(index)} aria-label="Remove item">
                <Trash2 className="size-4" />
              </Button>
            </div>
          ))}
        </div>
        <Button variant="outline" size="sm" className="gap-1.5" onClick={addRow}>
          <Plus className="size-3.5" />
          Add Item
        </Button>
      </div>

      <div className="space-y-1.5">
        <Label>Payment method</Label>
        <div className="flex gap-2">
          {SALE_PAYMENT_METHODS.map((m) => (
            <Button
              key={m.value}
              type="button"
              variant={paymentMethod === m.value ? "default" : "outline"}
              size="sm"
              onClick={() => setPaymentMethod(m.value)}
            >
              {m.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between rounded-lg p-4 ring-1 ring-foreground/10">
        <span className="text-base font-semibold">Total</span>
        <span className="text-base font-semibold">{grandTotal.toFixed(2)}</span>
      </div>

      <Button className="h-11 w-full" disabled={submitting} onClick={handleSubmit}>
        {submitting ? "Saving…" : "Record Sale"}
      </Button>
    </div>
  );
}
