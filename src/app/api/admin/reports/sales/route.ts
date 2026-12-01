import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/middleware/session";
import { handleApiError } from "@/lib/middleware/api-utils";
import { assertFeatureEnabled } from "@/lib/services/business/feature-permission";
import { resolveDateRange } from "@/lib/utils/date-range";
import { getSalesReportSummary, listSalesReportRows, type SalesReportFilters } from "@/lib/services/reports/sales-report";

export async function GET(request: Request) {
  try {
    const session = await requireAdminSession();
    await assertFeatureEnabled(session.shopId, "advanced_reports");
    const { searchParams } = new URL(request.url);

    const fromParam = searchParams.get("from");
    const toParam = searchParams.get("to");
    if (!fromParam || !toParam) {
      return NextResponse.json({ error: "from and to date parameters are required" }, { status: 400 });
    }
    const range = resolveDateRange(fromParam, toParam);

    const filters: SalesReportFilters = {
      from: range.from,
      to: range.to,
      search: searchParams.get("search") || undefined,
      paymentStatus: searchParams.get("paymentStatus") || undefined,
      orderStatus: searchParams.get("orderStatus") || undefined,
      paymentMethod: searchParams.get("paymentMethod") || undefined,
    };

    const all = searchParams.get("all") === "true";
    const page = Math.max(1, Number(searchParams.get("page") ?? 1));
    const pageSize = Math.min(Number(searchParams.get("pageSize") ?? 25), 100);

    const [summary, { rows, total, truncated }] = await Promise.all([
      getSalesReportSummary(session.shopId, filters),
      listSalesReportRows(session.shopId, filters, all ? { all: true } : { page, pageSize }),
    ]);

    return NextResponse.json({
      summary,
      rows,
      total,
      truncated,
      page,
      pageSize,
      range: { from: range.from.toISOString(), to: range.to.toISOString(), label: range.label },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
