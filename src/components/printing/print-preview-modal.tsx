"use client";

import { Printer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { BillDocument } from "@/components/printing/bill-document";
import type { PrintFormat } from "@/lib/types/print";
import type { BillOrderData, BillShopData } from "@/lib/hooks/use-bill-actions";

function getIsIosPwa() {
  if (typeof navigator === "undefined" || typeof window === "undefined") return false;
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) &&
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function PrintPreviewModal({
  open,
  onClose,
  order,
  shop,
  format,
}: {
  open: boolean;
  onClose: () => void;
  order: BillOrderData;
  shop: BillShopData;
  format: PrintFormat;
}) {
  const isIosPwa = getIsIosPwa();

  function handlePrint() {
    onClose();
    setTimeout(() => window.print(), 100);
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="flex flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl"
        style={{ maxHeight: "90dvh" }}
      >
        <DialogHeader className="flex shrink-0 flex-row items-center justify-between border-b px-4 py-3">
          <div>
            <DialogTitle className="flex items-center gap-2">
              <Printer className="size-4" /> Print Preview
            </DialogTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Review the bill before printing.
            </p>
          </div>
          <DialogClose
            render={<Button variant="ghost" size="icon-sm" aria-label="Close preview" />}
          >
            <X className="size-4" />
          </DialogClose>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-auto bg-muted/30 py-6">
          <div className="mx-auto w-fit shadow-lg">
            <BillDocument format={format} order={order} shop={shop} />
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2 border-t bg-background px-4 py-3">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          {isIosPwa ? (
            <p className="text-sm text-muted-foreground">
              Tap Share → Open in Safari to print.
            </p>
          ) : (
            <Button onClick={handlePrint} className="gap-1.5">
              <Printer className="size-4" /> Print
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
