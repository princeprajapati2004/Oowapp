import { NextResponse } from "next/server";
import { requireCustomerSession } from "@/lib/middleware/customer-session";
import { getWalletSummary } from "@/lib/services/payment/wallet";
import { serializeWalletTransactions } from "@/lib/serialize";
import { handleApiError } from "@/lib/middleware/api-utils";

export async function GET() {
  try {
    const session = await requireCustomerSession();
    const { balance, transactions } = await getWalletSummary(session.shopId, session.customerId);
    return NextResponse.json({ balance, transactions: serializeWalletTransactions(transactions) });
  } catch (error) {
    return handleApiError(error);
  }
}
