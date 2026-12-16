"use client";

/**
 * Print / Download PDF / Share handlers for an order's bill — a single
 * shared implementation so every place that needs to print/share/export an
 * order's bill calls the exact same, already-working window.print() /
 * jsPDF / Web Share logic instead of duplicating it.
 */
import { useState } from "react";
import { toast } from "sonner";
import { STATUS_LABELS, type OrderStatus } from "@/lib/status/order-status";
import { formatCurrency } from "@/lib/utils/currency";
import { deriveBillFigures, isOrderPaid } from "@/lib/utils/bill-figures";
import { formatSupportsOrientation, resolvePaperGeometry, type PrintFormat, type PrintOrientation } from "@/lib/types/print";

const MM_TO_PT = 2.834645669;

// PDF export has always rendered as a Style-1-shaped invoice regardless of
// the shop's selected template (there is no dedicated PDF renderer per
// style) — this stays true. What this fixes is page SIZE: formats that are
// genuinely size variants of that same Style-1 structure (the resizable
// family + A3) now export at their real paper size/orientation instead of
// always A4; thermal and Style 2-4 — which need a fundamentally different
// layout to match their on-screen design — keep exporting as the A4 PDF
// they always have, since that's a from-scratch renderer per style, not a
// paper-size fix.
function pdfPageGeometryMm(shop: Pick<BillShopData, "printFormat" | "printOrientation" | "printMarginMm" | "printCustomWidthMm" | "printCustomHeightMm">) {
  const usesSelectedSize = formatSupportsOrientation(shop.printFormat) || shop.printFormat === "A3";
  if (!usesSelectedSize) return { widthMm: 210, heightMm: 297, marginMm: 10 };
  const g = resolvePaperGeometry(shop.printFormat, shop);
  return { widthMm: g.widthMm, heightMm: g.heightMm ?? 297, marginMm: g.marginMm };
}
import type { AdminOrderEventOrder } from "@/lib/server/order-events";

export { isOrderPaid };

export type TaxLine = { id: string; name: string; amount: number };

export type BillOrderItem = {
  id: string;
  name: string;
  price: number;
  quantity: number;
  lineTotal: number;
};

export type BillOrderData = {
  id: string;
  billNumber: string;
  tokenNumber?: number | null;
  customerName: string | null;
  customerPhone: string | null;
  tableNumber: string | null;
  deliveryAddress: string | null;
  notes: string | null;
  subtotal: number;
  taxTotal: number;
  grandTotal: number;
  taxBreakdown: TaxLine[];
  status: OrderStatus;
  paymentMethod?: string | null;
  paymentStatus?: string | null;
  paidAmount?: number | null;
  transactionReference?: string | null;
  cancelReason?: string | null;
  cancelledAt?: string | null;
  discountType: string | null;
  discountValue: number | null;
  discountReason: string | null;
  discountedTotal: number | null;
  createdAt: string;
  items: BillOrderItem[];
  statusEvents?: { status: string; changedAt: string }[];
};

export type BillShopData = {
  slug?: string;
  businessName: string;
  logoUrl: string | null;
  address: string | null;
  phone: string | null;
  whatsappNumber: string;
  gstNumber: string | null;
  currency: string;
  upiId: string | null;
  acceptCash: boolean;
  bankAccountNumber: string | null;
  bankName: string | null;
  bankIfsc: string | null;
  paymentQrImageUrl: string | null;
  paymentDisplayName: string | null;
  enableTableNumber: boolean;
  enableOrderBarcodeLabels: boolean;
  printFormat: PrintFormat;
  printOrientation: PrintOrientation;
  printMarginMm: number | null;
  printCustomWidthMm: number | null;
  printCustomHeightMm: number | null;
  printFontScale: number;
  printShowLogo: boolean;
  printShowBusinessDetails: boolean;
  printShowGstDetails: boolean;
  printShowCustomerDetails: boolean;
  printTermsAndConditions: string | null;
  printSignatureText: string | null;
  printSignatureImageUrl: string | null;
};

// Shared AdminOrderEventOrder -> BillOrderData mapping — every screen that
// prints/downloads/shares a bill (Order Detail, Cash Counter) must build the
// exact same shape from the exact same source fields, or they'd risk
// diverging on which fields matter to a receipt.
export function toBillOrderData(order: AdminOrderEventOrder): BillOrderData {
  return {
    id: order.id,
    billNumber: order.billNumber,
    tokenNumber: order.tokenNumber,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    tableNumber: order.tableNumber,
    deliveryAddress: order.deliveryAddress,
    notes: order.notes,
    subtotal: order.subtotal,
    taxTotal: order.taxTotal,
    grandTotal: order.grandTotal,
    taxBreakdown: (order.taxBreakdown as BillOrderData["taxBreakdown"]) ?? [],
    status: order.status as OrderStatus,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    paidAmount: order.paidAmount,
    transactionReference: order.transactionReference,
    cancelReason: order.cancelReason,
    cancelledAt: order.cancelledAt,
    discountType: order.discountType,
    discountValue: order.discountValue,
    discountReason: order.discountReason,
    discountedTotal: order.discountedTotal,
    createdAt: order.createdAt,
    items: order.items,
  };
}

export function useBillActions(order: BillOrderData, shop: BillShopData) {
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const taxBreakdown = order.taxBreakdown;
  const { finalTotal, discountAmt, orderType, isPaid } = deriveBillFigures(order);

  function print() {
    window.print();
  }

  async function share() {
    const summary = `Invoice ${order.billNumber} — ${shop.businessName}\nTotal: ${formatCurrency(finalTotal, shop.currency)}\nThank you for your business!`;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: `Invoice ${order.billNumber}`, text: summary });
      } catch {
        // user cancelled the native share sheet — not an error
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(summary);
      toast.success("Invoice summary copied to clipboard");
    } catch {
      toast.error("Sharing isn't supported on this browser");
    }
  }

  async function downloadPdf() {
    setDownloadingPdf(true);
    try {
      const { jsPDF } = await import("jspdf");
      const geom = pdfPageGeometryMm(shop);
      const doc = new jsPDF({ unit: "pt", format: [geom.widthMm * MM_TO_PT, geom.heightMm * MM_TO_PT] });
      const pageW = doc.internal.pageSize.getWidth();
      const margin = geom.marginMm * MM_TO_PT;
      const contentW = pageW - margin * 2;
      const fontScale = shop.printFontScale / 100;
      const fs = (size: number) => size * fontScale;
      let y = margin;

      if (shop.printShowLogo && shop.logoUrl) {
        try {
          const resp = await fetch(shop.logoUrl);
          const blob = await resp.blob();
          const dataUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.readAsDataURL(blob);
          });
          const logoSize = 56;
          doc.addImage(dataUrl, "WEBP", (pageW - logoSize) / 2, y, logoSize, logoSize);
          y += logoSize + 10;
        } catch {
          // Skip logo on error
        }
      }

      doc.setFontSize(fs(20));
      doc.setFont("helvetica", "bold");
      doc.setTextColor(20, 20, 20);
      doc.text(shop.businessName, pageW / 2, y, { align: "center" });
      y += 22;

      doc.setFontSize(fs(8.5));
      doc.setFont("helvetica", "normal");
      doc.setTextColor(100, 100, 100);
      if (shop.printShowBusinessDetails && shop.address) {
        const addrLines = doc.splitTextToSize(shop.address, contentW * 0.7);
        doc.text(addrLines, pageW / 2, y, { align: "center" });
        y += addrLines.length * 12;
      }
      if (shop.printShowBusinessDetails) {
        const contactParts: string[] = [];
        if (shop.phone) contactParts.push(`Tel: ${shop.phone}`);
        if (shop.whatsappNumber && shop.whatsappNumber !== shop.phone) {
          contactParts.push(`WhatsApp: ${shop.whatsappNumber}`);
        }
        if (contactParts.length) {
          doc.text(contactParts.join("  |  "), pageW / 2, y, { align: "center" });
          y += 12;
        }
      }
      if (shop.printShowGstDetails && shop.gstNumber) {
        doc.text(`GSTIN: ${shop.gstNumber}`, pageW / 2, y, { align: "center" });
        y += 12;
      }
      y += 6;

      doc.setFontSize(fs(13));
      doc.setFont("helvetica", "bold");
      doc.setTextColor(20, 20, 20);
      doc.text("INVOICE", pageW / 2, y, { align: "center" });
      y += 16;

      doc.setDrawColor(200, 200, 200);
      doc.line(margin, y, pageW - margin, y);
      y += 14;

      doc.setFontSize(fs(8.5));
      doc.setFont("helvetica", "normal");
      doc.setTextColor(80, 80, 80);

      const createdAt = new Date(order.createdAt);
      const dateStr = createdAt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
      const timeStr = createdAt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });

      const leftX = margin;
      const rightX = pageW / 2 + 10;

      const showCustomer = shop.printShowCustomerDetails && (order.customerName || order.customerPhone);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(20, 20, 20);
      doc.text("Invoice Details", leftX, y);
      if (showCustomer) {
        doc.text("Customer", rightX, y);
      }
      y += 13;
      doc.setFont("helvetica", "normal");
      doc.setTextColor(80, 80, 80);

      doc.text(`Bill No: ${order.billNumber}${order.tokenNumber ? ` · Token #${order.tokenNumber}` : ""}`, leftX, y);
      if (showCustomer && order.customerName) doc.text(order.customerName, rightX, y);
      y += 12;

      doc.text(`Date: ${dateStr}`, leftX, y);
      if (showCustomer && order.customerPhone) doc.text(`Ph: ${order.customerPhone}`, rightX, y);
      y += 12;

      doc.text(`Time: ${timeStr}`, leftX, y);
      y += 12;

      doc.setTextColor(20, 20, 20);
      const statusLabel = STATUS_LABELS[order.status] ?? order.status;
      doc.text(`Status: ${statusLabel}`, leftX, y);
      if (shop.enableTableNumber && order.tableNumber) {
        doc.text(`Table: ${order.tableNumber}`, rightX, y);
      }
      y += 12;
      doc.text(`Order type: ${orderType}`, leftX, y);
      if (order.paymentMethod) {
        doc.text(isPaid ? "Paid" : "Payment pending", rightX, y);
      }
      y += 12;
      if (!shop.enableTableNumber && order.deliveryAddress) {
        doc.text(`Address: ${order.deliveryAddress}`, leftX, y);
        y += 12;
      }
      if (order.notes) {
        doc.setTextColor(100, 100, 100);
        const noteLines = doc.splitTextToSize(`Note: ${order.notes}`, contentW);
        doc.text(noteLines, leftX, y);
        y += noteLines.length * 12;
      }

      y += 6;
      doc.setDrawColor(200, 200, 200);
      doc.line(margin, y, pageW - margin, y);
      y += 12;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(fs(8.5));
      doc.setTextColor(20, 20, 20);
      const col = {
        item: margin,
        qty: margin + contentW * 0.48,
        price: margin + contentW * 0.62,
        total: pageW - margin,
      };

      doc.text("Item", col.item, y);
      doc.text("Qty", col.qty, y, { align: "center" });
      doc.text("Unit Price", col.price, y, { align: "right" });
      doc.text("Amount", col.total, y, { align: "right" });
      y += 5;

      doc.setDrawColor(200, 200, 200);
      doc.line(margin, y, pageW - margin, y);
      y += 10;

      doc.setFont("helvetica", "normal");
      doc.setTextColor(40, 40, 40);
      order.items.forEach((item) => {
        const nameLines = doc.splitTextToSize(item.name, contentW * 0.45);
        const rowH = Math.max(nameLines.length * 12, 14);
        doc.text(nameLines, col.item, y);
        doc.text(String(item.quantity), col.qty, y, { align: "center" });
        doc.text(formatCurrency(item.price, shop.currency), col.price, y, { align: "right" });
        doc.text(formatCurrency(item.lineTotal, shop.currency), col.total, y, { align: "right" });
        y += rowH;
      });

      y += 4;
      doc.setDrawColor(200, 200, 200);
      doc.line(margin, y, pageW - margin, y);
      y += 12;

      const totalLabelX = pageW - margin - 170;
      const totalValueX = pageW - margin;

      function totalRow(label: string, value: string, bold = false, color?: [number, number, number]) {
        doc.setFont("helvetica", bold ? "bold" : "normal");
        doc.setFontSize(fs(bold ? 10 : 8.5));
        if (color) doc.setTextColor(...color);
        else doc.setTextColor(80, 80, 80);
        doc.text(label, totalLabelX, y);
        doc.text(value, totalValueX, y, { align: "right" });
        if (color) doc.setTextColor(80, 80, 80);
        y += bold ? 15 : 13;
      }

      totalRow("Subtotal", formatCurrency(order.subtotal, shop.currency));

      taxBreakdown.forEach((line) => {
        totalRow(line.name, formatCurrency(line.amount, shop.currency));
      });

      if (order.discountType && discountAmt > 0) {
        const discLabel = order.discountType === "PERCENTAGE" ? `Discount (${order.discountValue}%)` : "Discount";
        totalRow(discLabel, `−${formatCurrency(discountAmt, shop.currency)}`, false, [16, 130, 90]);
      }

      y += 2;
      doc.setDrawColor(200, 200, 200);
      doc.line(totalLabelX, y, pageW - margin, y);
      y += 8;

      totalRow("Grand Total", formatCurrency(finalTotal, shop.currency), true, [20, 20, 20]);

      if (order.paymentMethod) {
        const paidAmount = order.paidAmount ?? (isPaid ? finalTotal : 0);
        totalRow("Amount Paid", formatCurrency(paidAmount, shop.currency));
        if (!isPaid) {
          totalRow("Balance Due", formatCurrency(Math.max(0, finalTotal - paidAmount), shop.currency), false, [180, 120, 10]);
        }
      }

      y += 10;
      doc.setDrawColor(200, 200, 200);
      doc.line(margin, y, pageW - margin, y);
      y += 14;

      const hasPayment = shop.upiId || shop.bankAccountNumber || shop.acceptCash || shop.paymentQrImageUrl;
      if (hasPayment) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(fs(9));
        doc.setTextColor(20, 20, 20);
        doc.text("Payment Information", margin, y);
        y += 13;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(fs(8.5));
        doc.setTextColor(80, 80, 80);

        if (shop.upiId) {
          const payeeName = shop.paymentDisplayName || shop.businessName;
          doc.text(`Pay to: ${payeeName}`, margin, y);
          y += 12;
          doc.text(`UPI: ${shop.upiId}`, margin, y);
          y += 12;
        }
        if (shop.bankAccountNumber) {
          doc.text(
            `Bank: ${shop.bankName ?? ""} | A/C: ${shop.bankAccountNumber}${shop.bankIfsc ? ` | IFSC: ${shop.bankIfsc}` : ""}`,
            margin,
            y
          );
          y += 12;
        }
        if (shop.acceptCash) {
          doc.text("Cash accepted", margin, y);
          y += 12;
        }

        if (shop.paymentQrImageUrl) {
          try {
            const resp = await fetch(shop.paymentQrImageUrl);
            const blob = await resp.blob();
            const dataUrl = await new Promise<string>((resolve) => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result as string);
              reader.readAsDataURL(blob);
            });
            const qrSize = 80;
            doc.addImage(dataUrl, "PNG", (pageW - qrSize) / 2, y, qrSize, qrSize);
            y += qrSize + 10;
          } catch {
            // skip
          }
        }

        y += 4;
        doc.setDrawColor(200, 200, 200);
        doc.line(margin, y, pageW - margin, y);
        y += 14;
      }

      if (shop.printTermsAndConditions) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(fs(8));
        doc.setTextColor(60, 60, 60);
        doc.text("Terms & Conditions", margin, y);
        y += 11;
        doc.setFont("helvetica", "normal");
        doc.setTextColor(100, 100, 100);
        const termsLines = doc.splitTextToSize(shop.printTermsAndConditions, contentW);
        doc.text(termsLines, margin, y);
        y += termsLines.length * 10 + 8;
      }

      if (shop.printSignatureText || shop.printSignatureImageUrl) {
        const sigWidth = 160;
        const sigX = pageW - margin - sigWidth;
        if (shop.printSignatureImageUrl) {
          try {
            const resp = await fetch(shop.printSignatureImageUrl);
            const blob = await resp.blob();
            const dataUrl = await new Promise<string>((resolve) => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result as string);
              reader.readAsDataURL(blob);
            });
            doc.addImage(dataUrl, "PNG", sigX + sigWidth / 2 - 30, y, 60, 30);
            y += 34;
          } catch {
            // skip
          }
        } else {
          y += 20;
        }
        doc.setDrawColor(150, 150, 150);
        doc.line(sigX, y, sigX + sigWidth, y);
        y += 10;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(fs(8));
        doc.setTextColor(100, 100, 100);
        doc.text(shop.printSignatureText || "Authorized Signature", sigX + sigWidth / 2, y, { align: "center" });
        y += 14;
      }

      doc.setFontSize(fs(10));
      doc.setFont("helvetica", "bold");
      doc.setTextColor(60, 60, 60);
      doc.text("Thank you for your business!", pageW / 2, y, { align: "center" });
      y += 14;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(fs(8));
      doc.setTextColor(120, 120, 120);
      doc.text(shop.businessName, pageW / 2, y, { align: "center" });
      if (shop.phone) {
        y += 11;
        doc.text(shop.phone, pageW / 2, y, { align: "center" });
      }

      doc.save(`invoice-${order.billNumber}.pdf`);
      toast.success("Invoice downloaded");
    } catch {
      toast.error("Failed to generate PDF");
    } finally {
      setDownloadingPdf(false);
    }
  }

  return { print, share, downloadPdf, downloadingPdf, isPaid, orderType, finalTotal, discountAmt };
}
