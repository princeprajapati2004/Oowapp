"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Eye } from "lucide-react";
import {
  PRINT_FORMATS,
  formatSupportsOrientation,
  formatIsCustomSize,
  type PrintFormat,
  type PrintOrientation,
} from "@/lib/types/print";
import { api, ApiError } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { ImageUploader } from "@/components/shared/image-uploader";
import { cn } from "@/lib/utils";

export type PrintSettingsValues = {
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

const FONT_SCALE_OPTIONS = [
  { value: 85, label: "Small" },
  { value: 100, label: "Normal" },
  { value: 115, label: "Large" },
];

const VISIBILITY_TOGGLES: { key: keyof PrintSettingsValues; label: string }[] = [
  { key: "printShowLogo", label: "Business logo" },
  { key: "printShowBusinessDetails", label: "Business address & phone" },
  { key: "printShowGstDetails", label: "GST details" },
  { key: "printShowCustomerDetails", label: "Customer details" },
];

const MM_PER_INCH = 25.4;

function mmToUnit(mm: number | null, unit: "mm" | "in"): string {
  if (mm == null) return "";
  return unit === "mm" ? String(Math.round(mm)) : String(Math.round((mm / MM_PER_INCH) * 100) / 100);
}

function unitToMm(raw: string, unit: "mm" | "in"): number | null {
  if (raw.trim() === "") return null;
  const num = Number(raw);
  if (Number.isNaN(num)) return null;
  return unit === "mm" ? num : Math.round(num * MM_PER_INCH * 100) / 100;
}

export function PrintSettingsForm({
  defaultValues,
  bare,
}: {
  defaultValues: PrintSettingsValues;
  bare?: boolean;
}) {
  const [values, setValues] = useState<PrintSettingsValues>(defaultValues);
  const [widthUnit, setWidthUnit] = useState<"mm" | "in">("mm");
  const [saving, setSaving] = useState(false);

  function set<K extends keyof PrintSettingsValues>(key: K, value: PrintSettingsValues[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  function selectFormat(format: PrintFormat) {
    setValues((prev) => ({
      ...prev,
      printFormat: format,
      // Give Custom size sensible starting dimensions the first time it's picked.
      printCustomWidthMm: format === "CUSTOM" ? (prev.printCustomWidthMm ?? 210) : prev.printCustomWidthMm,
      printCustomHeightMm: format === "CUSTOM" ? (prev.printCustomHeightMm ?? 297) : prev.printCustomHeightMm,
    }));
  }

  async function handleSave() {
    setSaving(true);
    try {
      await api.patch("/api/admin/business", { section: "print", ...values });
      toast.success("Print settings saved");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Failed to save print settings");
    } finally {
      setSaving(false);
    }
  }

  const resizable = formatSupportsOrientation(values.printFormat);
  const isCustom = formatIsCustomSize(values.printFormat);

  const formContent = (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <p className="text-sm font-medium">Paper size</p>
        <div className="max-h-72 space-y-1.5 overflow-auto pr-1">
          {PRINT_FORMATS.map((f) => (
            <label
              key={f.value}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-sm transition-colors min-h-11",
                values.printFormat === f.value ? "border-primary bg-primary/5" : "hover:bg-muted/40"
              )}
            >
              <input
                type="radio"
                name="printFormat"
                checked={values.printFormat === f.value}
                onChange={() => selectFormat(f.value)}
                className="accent-primary size-4 shrink-0"
              />
              <span className="font-medium">{f.label}</span>
            </label>
          ))}
        </div>
      </div>

      {isCustom && (
        <div className="space-y-2 rounded-lg border p-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium">Custom size</p>
            <div className="flex rounded-md border p-0.5 text-xs">
              {(["mm", "in"] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setWidthUnit(u)}
                  className={cn("rounded px-2 py-0.5", widthUnit === u ? "bg-primary text-primary-foreground" : "text-muted-foreground")}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Width</label>
              <Input
                type="number"
                min={1}
                value={mmToUnit(values.printCustomWidthMm, widthUnit)}
                onChange={(e) => set("printCustomWidthMm", unitToMm(e.target.value, widthUnit))}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Height</label>
              <Input
                type="number"
                min={1}
                value={mmToUnit(values.printCustomHeightMm, widthUnit)}
                onChange={(e) => set("printCustomHeightMm", unitToMm(e.target.value, widthUnit))}
              />
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium">Orientation</p>
          {!resizable && <p className="text-xs text-muted-foreground">Fixed for this layout</p>}
        </div>
        <div className="flex rounded-lg border p-0.5 text-xs">
          {(["PORTRAIT", "LANDSCAPE"] as const).map((o) => (
            <button
              key={o}
              type="button"
              disabled={!resizable}
              onClick={() => set("printOrientation", o)}
              className={cn(
                "rounded-md px-3 py-1 capitalize transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                values.printOrientation === o ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              )}
            >
              {o.toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium">Margin</p>
        <Input
          type="number"
          min={0}
          max={50}
          className="w-24"
          placeholder="Default"
          value={values.printMarginMm ?? ""}
          onChange={(e) => set("printMarginMm", e.target.value === "" ? null : Number(e.target.value))}
        />
      </div>

      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium">Font size</p>
        <div className="flex rounded-lg border p-0.5 text-xs">
          {FONT_SCALE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => set("printFontScale", opt.value)}
              className={cn(
                "rounded-md px-3 py-1 transition-colors",
                values.printFontScale === opt.value ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2 rounded-lg border p-3">
        <p className="text-sm font-medium">Show on invoice</p>
        {VISIBILITY_TOGGLES.map(({ key, label }) => (
          <div key={key} className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">{label}</span>
            <Switch checked={values[key] as boolean} onCheckedChange={(checked) => set(key, checked as PrintSettingsValues[typeof key])} />
          </div>
        ))}
      </div>

      <div className="space-y-1.5">
        <p className="text-sm font-medium">Terms &amp; conditions</p>
        <Textarea
          rows={3}
          value={values.printTermsAndConditions ?? ""}
          onChange={(e) => set("printTermsAndConditions", e.target.value || null)}
          placeholder="Shown at the bottom of every invoice, if set."
        />
      </div>

      <div className="space-y-1.5">
        <p className="text-sm font-medium">Signature</p>
        <Input
          value={values.printSignatureText ?? ""}
          onChange={(e) => set("printSignatureText", e.target.value || null)}
          placeholder="Authorized Signature"
        />
        <ImageUploader value={values.printSignatureImageUrl} onChange={(url) => set("printSignatureImageUrl", url)} shape="wide" label="Signature image (optional)" />
      </div>

      <p className="text-xs text-muted-foreground">
        This is the layout every &quot;Print Bill&quot; / &quot;Print&quot; action opens automatically — no need to pick a
        format each time.
      </p>

      <div className="flex flex-wrap gap-2">
        <Button onClick={handleSave} disabled={saving}>
          {saving ? "Saving…" : "Save print settings"}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="gap-1.5"
          onClick={() => window.open(`/admin/print-preview?format=${values.printFormat}`, "_blank")}
        >
          <Eye className="size-4" /> Preview
        </Button>
      </div>
    </div>
  );

  if (bare) return formContent;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Print settings</CardTitle>
        <CardDescription>Choose the default layout, paper size, and invoice content used by every &quot;Print Bill&quot; action.</CardDescription>
      </CardHeader>
      <CardContent>{formContent}</CardContent>
    </Card>
  );
}
