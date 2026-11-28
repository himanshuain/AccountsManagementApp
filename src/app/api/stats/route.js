import { NextResponse } from "next/server";
import { getServerClient, isSupabaseConfigured } from "@/lib/supabase";
import { isTransactionInPeriod } from "@/lib/transaction-amounts";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * GET /api/stats
 * Returns compact balance, activity, and spending summaries for the home page:
 * - Total pending amount owed to suppliers (You owe)
 * - Total pending amount owed by customers (Owed to you)
 * - Counts of suppliers and customers
 */
export async function GET() {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        { success: false, error: "Database not configured" },
        { status: 500 }
      );
    }

    const supabase = getServerClient();

    // Run all queries in parallel for better performance
    const [supplierCountResult, customerCountResult, supplierRowsResult, customerRowsResult] =
      await Promise.all([
        // Count suppliers
        supabase.from("suppliers").select("*", { count: "exact", head: true }),

        // Count customers
        supabase.from("customers").select("*", { count: "exact", head: true }),

        // Fetch only the fields needed to summarize supplier balances and activity.
        supabase
          .from("transactions")
          .select("supplier_id, amount, paid_amount, payments, payment_status, date"),

        // Fetch only the fields needed to summarize customer balances and activity.
        supabase
          .from("udhar")
          .select(
            "customer_id, date, amount, cash_amount, online_amount, paid_amount, paid_cash, paid_online, payment_status"
          ),
      ]);

    // Handle errors
    if (supplierCountResult.error) {
      console.error("Failed to count suppliers:", supplierCountResult.error);
    }
    if (customerCountResult.error) {
      console.error("Failed to count customers:", customerCountResult.error);
    }
    if (supplierRowsResult.error) {
      console.error("Failed to summarize supplier transactions:", supplierRowsResult.error);
    }
    if (customerRowsResult.error) {
      console.error("Failed to summarize customer udhar:", customerRowsResult.error);
    }

    const supplierSummaryById = {};
    const supplierPurchaseStatsByPeriod = Object.fromEntries(
      ["all", "1month", "3months", "6months", "1year"].map(period => [
        period,
        { totalPurchase: 0, totalPaid: 0, transactionCount: 0 },
      ])
    );
    let totalSupplierPending = 0;

    for (const row of supplierRowsResult.data || []) {
      const supplierId = row.supplier_id;
      const totalAmount = Number(row.amount) || 0;
      const paymentsTotal = Array.isArray(row.payments)
        ? row.payments.reduce((sum, payment) => sum + (Number(payment.amount) || 0), 0)
        : 0;
      const paidAmountFromField = Number(row.paid_amount) || 0;
      const paidAmount = paidAmountFromField > 0 ? paidAmountFromField : paymentsTotal;

      if (supplierId) {
        const summary = (supplierSummaryById[supplierId] ||= {
          pendingAmount: 0,
          lastActivity: null,
        });
        if (!summary.lastActivity || String(row.date || "") > summary.lastActivity) {
          summary.lastActivity = row.date || null;
        }
        if (row.payment_status !== "paid") {
          const pending = Math.max(0, totalAmount - paidAmountFromField);
          summary.pendingAmount += pending;
          totalSupplierPending += pending;
        }
      } else if (row.payment_status !== "paid") {
        totalSupplierPending += Math.max(0, totalAmount - paidAmountFromField);
      }

      const transaction = {
        date: row.date,
        amount: totalAmount,
        paidAmount,
        payments: row.payments || [],
      };
      for (const [period, periodStats] of Object.entries(supplierPurchaseStatsByPeriod)) {
        if (period !== "all" && !isTransactionInPeriod(transaction, period)) continue;
        periodStats.totalPurchase += totalAmount;
        periodStats.totalPaid += paidAmount;
        periodStats.transactionCount += 1;
      }
    }

    const customerSummaryById = {};
    let totalCustomerPending = 0;
    for (const u of customerRowsResult.data || []) {
      const totalAmount =
        Number(u.amount) || (Number(u.cash_amount) || 0) + (Number(u.online_amount) || 0);
      const paidAmount =
        Number(u.paid_amount) || (Number(u.paid_cash) || 0) + (Number(u.paid_online) || 0);
      const pending = u.payment_status === "paid" ? 0 : Math.max(0, totalAmount - paidAmount);
      totalCustomerPending += pending;

      if (!u.customer_id) continue;
      const summary = (customerSummaryById[u.customer_id] ||= {
        pendingAmount: 0,
        lastActivity: null,
      });
      summary.pendingAmount += pending;
      if (!summary.lastActivity || String(u.date || "") > summary.lastActivity) {
        summary.lastActivity = u.date || null;
      }
    }

    return NextResponse.json(
      {
        success: true,
        data: {
          supplierCount: supplierCountResult.count || 0,
          customerCount: customerCountResult.count || 0,
          totalSupplierPending,
          totalCustomerPending,
          supplierSummaryById,
          customerSummaryById,
          supplierPurchaseStatsByPeriod,
        },
      },
      {
        headers: {
          "Cache-Control": "no-cache, no-store, must-revalidate",
          Pragma: "no-cache",
        },
      }
    );
  } catch (error) {
    console.error("Stats API error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
