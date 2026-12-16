import type { PrintFormat, PrintOrientation } from "@/generated/prisma/client";

export type { PrintFormat, PrintOrientation };

export const PRINT_FORMATS: { value: PrintFormat; label: string; group: string }[] = [
  { value: "THERMAL_58", label: "2 Inch Thermal", group: "Thermal" },
  { value: "THERMAL_80", label: "3 Inch Thermal", group: "Thermal" },
  { value: "A4_STYLE_1", label: "A4 — Style 1 · Professional Invoice", group: "A4" },
  { value: "A4_STYLE_2", label: "A4 — Style 2 · Modern Restaurant Bill", group: "A4" },
  { value: "A4_STYLE_3", label: "A4 — Style 3 · Detailed Tax Invoice", group: "A4" },
  { value: "A4_STYLE_4", label: "A4 — Style 4 · Simple Receipt", group: "A4" },
  { value: "A5", label: "A5 · 148 × 210 mm", group: "Standard sizes" },
  { value: "A6", label: "A6 · 105 × 148 mm", group: "Standard sizes" },
  { value: "LETTER", label: "Letter · 8.5 × 11 in", group: "Standard sizes" },
  { value: "LEGAL", label: "Legal · 8.5 × 14 in", group: "Standard sizes" },
  { value: "A3", label: "A3 · Large Format", group: "Large format" },
  { value: "CUSTOM", label: "Custom size", group: "Custom" },
];

export function printFormatLabel(format: PrintFormat): string {
  return PRINT_FORMATS.find((f) => f.value === format)?.label ?? format;
}

// The "resizable" family: all render through A4Style1Invoice parametrized to
// a widthMm/heightMm, so orientation/custom-size settings only apply here.
// Styles 2-4, A3, and thermal keep their original fixed, non-parametrized
// markup (see print spec decision log) — selecting landscape or a custom
// size has no effect for those formats.
const RESIZABLE_FORMATS = new Set<PrintFormat>(["A4_STYLE_1", "A5", "A6", "LETTER", "LEGAL", "CUSTOM"]);

export function formatSupportsOrientation(format: PrintFormat): boolean {
  return RESIZABLE_FORMATS.has(format);
}

export function formatIsCustomSize(format: PrintFormat): boolean {
  return format === "CUSTOM";
}

// Base portrait dimensions in mm. Thermal has no fixed height — `null` means
// "auto" (the roll just ends where the receipt ends).
const BASE_SIZE_MM: Record<PrintFormat, { widthMm: number; heightMm: number | null }> = {
  THERMAL_58: { widthMm: 58, heightMm: null },
  THERMAL_80: { widthMm: 80, heightMm: null },
  A4_STYLE_1: { widthMm: 210, heightMm: 297 },
  A4_STYLE_2: { widthMm: 210, heightMm: 297 },
  A4_STYLE_3: { widthMm: 210, heightMm: 297 },
  A4_STYLE_4: { widthMm: 210, heightMm: 297 },
  A5: { widthMm: 148, heightMm: 210 },
  A6: { widthMm: 105, heightMm: 148 },
  LETTER: { widthMm: 215.9, heightMm: 279.4 },
  LEGAL: { widthMm: 215.9, heightMm: 355.6 },
  A3: { widthMm: 297, heightMm: 420 },
  CUSTOM: { widthMm: 210, heightMm: 297 }, // fallback when custom dims aren't set yet
};

// This format's own historical fixed margin/padding — used whenever the
// shop hasn't set an explicit printMarginMm override.
const DEFAULT_MARGIN_MM: Record<PrintFormat, number> = {
  THERMAL_58: 2,
  THERMAL_80: 3,
  A4_STYLE_1: 10,
  A4_STYLE_2: 10,
  A4_STYLE_3: 10,
  A4_STYLE_4: 14,
  A5: 8,
  A6: 5,
  LETTER: 10,
  LEGAL: 10,
  A3: 12,
  CUSTOM: 10,
};

export type PrintGeometrySettings = {
  printOrientation: PrintOrientation;
  printMarginMm: number | null;
  printCustomWidthMm: number | null;
  printCustomHeightMm: number | null;
};

export type PaperGeometry = {
  widthMm: number;
  heightMm: number | null;
  marginMm: number;
};

/** Resolves the actual paper geometry a format will render at, applying custom size and orientation only where they're meaningful. */
export function resolvePaperGeometry(format: PrintFormat, settings: PrintGeometrySettings): PaperGeometry {
  const base = BASE_SIZE_MM[format];
  let widthMm = base.widthMm;
  let heightMm = base.heightMm;

  if (format === "CUSTOM") {
    widthMm = settings.printCustomWidthMm ?? base.widthMm;
    heightMm = settings.printCustomHeightMm ?? base.heightMm;
  }

  if (settings.printOrientation === "LANDSCAPE" && formatSupportsOrientation(format) && heightMm != null) {
    [widthMm, heightMm] = [heightMm, widthMm];
  }

  const marginMm = settings.printMarginMm ?? DEFAULT_MARGIN_MM[format];

  return { widthMm, heightMm, marginMm };
}

// One @page rule per format — injected by BillDocument right before print.
// Always explicit mm pairs rather than CSS size keywords (A6 has no
// standard keyword, and keyword browser support is inconsistent) — this
// also makes orientation a plain width/height swap, already done by
// resolvePaperGeometry above.
export function printFormatPageCss(format: PrintFormat, settings: PrintGeometrySettings): string {
  const g = resolvePaperGeometry(format, settings);
  const size = g.heightMm == null ? `${g.widthMm}mm auto` : `${g.widthMm}mm ${g.heightMm}mm`;
  return `@page { size: ${size}; margin: ${g.marginMm}mm; }`;
}
