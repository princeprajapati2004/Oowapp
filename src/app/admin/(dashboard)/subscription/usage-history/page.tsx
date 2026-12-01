import { requireAdminSession } from "@/lib/middleware/session";
import { UsageHistoryPageClient } from "@/components/admin/subscription/usage-history-page-client";

export default async function UsageHistoryPage() {
  await requireAdminSession();
  return <UsageHistoryPageClient />;
}
