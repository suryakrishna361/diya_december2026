import { useState } from "react";
import { useRoute, Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, FileText, ShoppingBag, CheckCircle2, Plus } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { fetchRetailerStatement } from "@/services/khatabook";
import { cn } from "@/lib/utils";
import { formatINR } from "@/lib/money";
import { parseApiDate } from "@/lib/date";
import { AddPaymentModal } from "@/components/payments/AddPaymentModal";

function formatDate(dateStr: string) {
  const d = parseApiDate(dateStr);
  if (!d) return dateStr;
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

type LedgerLine = {
  date: string;
  description: string;
  type: string;
  amount: number;
  runningBalance: number;
  orderId?: string;
  orderNumber?: string;
  orderDate?: string;
  paymentMethod?: string;
  paymentDate?: string;
  informational: boolean;
};

// Build a merged view: each DEBIT absorbs its ORDER_PAYMENT_INFO sibling (same orderId).
// ORDER_PAYMENT_INFO entries that have no matching DEBIT are also suppressed — they are
// audit records, not meaningful ledger events for the wholesaler.
type MergedLine =
  | { kind: "order"; debit: LedgerLine; upfront: LedgerLine | null }
  | { kind: "payment"; credit: LedgerLine };

function mergeLines(raw: LedgerLine[]): MergedLine[] {
  // newest-first
  const lines = [...raw].reverse();

  // index all ORDER_PAYMENT_INFO by orderId so we can attach them to their DEBIT
  const infoByOrderId = new Map<string, LedgerLine>();
  for (const l of lines) {
    if (l.informational && l.orderId) {
      infoByOrderId.set(l.orderId, l);
    }
  }

  const merged: MergedLine[] = [];
  for (const l of lines) {
    if (l.informational) continue; // handled via infoByOrderId
    const t = (l.type || "").toUpperCase();
    if (t === "DEBIT") {
      const upfront = l.orderId ? (infoByOrderId.get(l.orderId) ?? null) : null;
      merged.push({ kind: "order", debit: l, upfront });
    } else {
      merged.push({ kind: "payment", credit: l });
    }
  }
  return merged;
}

function OrderCard({ debit, upfront }: { debit: LedgerLine; upfront: LedgerLine | null }) {
  const creditAmt = Number(debit.amount ?? 0);
  const upfrontAmt = upfront ? Number(upfront.amount ?? 0) : 0;
  const totalOrderAmt = creditAmt + upfrontAmt;
  const balance = Number(debit.runningBalance ?? 0);

  return (
    <Card className="bg-white border-amber-100 shadow-sm hover:shadow-md transition-all">
      <CardContent className="p-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <div className="mt-0.5 shrink-0 h-8 w-8 rounded-full bg-amber-50 flex items-center justify-center">
            <ShoppingBag className="h-4 w-4 text-amber-600" />
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-gray-900 text-sm">
              {debit.orderNumber ? `Order #${debit.orderNumber}` : "Order"}
            </p>
            {upfrontAmt > 0 ? (
              <p className="text-sm text-gray-500 mt-0.5">
                {formatINR(upfrontAmt)} collected at acceptance
                {upfront?.paymentMethod ? ` · ${upfront.paymentMethod}` : ""}
                {" · "}
                <span className="text-amber-700 font-medium">{formatINR(creditAmt)} on credit</span>
              </p>
            ) : (
              <p className="text-sm text-amber-700 font-medium mt-0.5">
                Full amount on credit
              </p>
            )}
            <p className="text-xs text-gray-400 mt-1">{formatDate(debit.date)}</p>
          </div>
        </div>
        <div className="text-left sm:text-right shrink-0 pl-11 sm:pl-0">
          <p className="text-lg font-bold text-amber-700">
            {upfrontAmt > 0 ? `${formatINR(totalOrderAmt)} total` : formatINR(creditAmt)}
          </p>
          <p className="text-xs text-gray-500 mt-0.5">Balance: {formatINR(balance)}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function PaymentCard({ credit }: { credit: LedgerLine }) {
  const amt = Number(credit.amount ?? 0);
  const balance = Number(credit.runningBalance ?? 0);
  const method = credit.paymentMethod;

  return (
    <Card className="bg-white border-green-100 shadow-sm hover:shadow-md transition-all">
      <CardContent className="p-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <div className="mt-0.5 shrink-0 h-8 w-8 rounded-full bg-green-50 flex items-center justify-center">
            <CheckCircle2 className="h-4 w-4 text-green-600" />
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-gray-900 text-sm">Payment Received</p>
            <p className="text-sm text-gray-500 mt-0.5">
              {method ? `Via ${method}` : "Recorded payment"}
              {credit.orderNumber ? ` · Order #${credit.orderNumber}` : ""}
            </p>
            <p className="text-xs text-gray-400 mt-1">{formatDate(credit.date)}</p>
          </div>
        </div>
        <div className="text-left sm:text-right shrink-0 pl-11 sm:pl-0">
          <p className="text-lg font-bold text-green-600">−{formatINR(amt)}</p>
          <p className="text-xs text-gray-500 mt-0.5">Balance: {formatINR(balance)}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function LedgerList({ ledger }: { ledger: LedgerLine[] }) {
  const merged = mergeLines(ledger);
  if (!merged.length) {
    return (
      <Card className="bg-white border-gray-200 shadow-sm">
        <CardContent className="p-8 text-center">
          <FileText className="h-12 w-12 text-gray-200 mx-auto mb-3" />
          <h3 className="text-lg font-medium text-gray-900">No transactions yet</h3>
          <p className="text-gray-500 text-sm mt-1">No transactions yet with this retailer.</p>
        </CardContent>
      </Card>
    );
  }
  return (
    <div className="space-y-3">
      {merged.map((m, i) =>
        m.kind === "order" ? (
          <OrderCard key={i} debit={m.debit} upfront={m.upfront} />
        ) : (
          <PaymentCard key={i} credit={m.credit} />
        )
      )}
    </div>
  );
}

export default function RetailerStatementPage() {
  const [, params] = useRoute("/khatabook/:retailerId");
  const retailerId = params?.retailerId ?? "";
  const [addPaymentOpen, setAddPaymentOpen] = useState(false);

  const { data: statement, isLoading, error } = useQuery({
    queryKey: ["retailer-statement", retailerId],
    queryFn: () => fetchRetailerStatement(retailerId),
    enabled: !!retailerId,
  });

  if (!retailerId) {
    return (
      <div className="space-y-6">
        <p className="text-gray-500">Invalid retailer.</p>
        <Link href="/khatabook">
          <span className="text-primary hover:underline">Back to Khatabook</span>
        </Link>
      </div>
    );
  }

  const outstanding = Number(statement?.totalOutstanding ?? 0);

  return (
    <div className="space-y-6">
      {/* Back link */}
      <div className="flex items-center gap-2 text-sm text-gray-500">
        <Link href="/khatabook" className="hover:text-primary flex items-center gap-1 transition-colors">
          <ArrowLeft className="h-4 w-4" /> Back to Khatabook
        </Link>
        {statement?.retailerName && (
          <>
            <span>/</span>
            <span className="text-gray-900 font-medium">{statement.retailerName}</span>
          </>
        )}
      </div>

      {isLoading && (
        <>
          <Skeleton className="h-10 w-64" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Skeleton className="h-24 rounded-lg" />
            <Skeleton className="h-24 rounded-lg" />
            <Skeleton className="h-24 rounded-lg" />
          </div>
          <div className="space-y-3">
            <Skeleton className="h-20 w-full rounded-lg" />
            <Skeleton className="h-20 w-full rounded-lg" />
            <Skeleton className="h-20 w-full rounded-lg" />
          </div>
        </>
      )}

      {error && (
        <Card className="border-gray-200 shadow-sm bg-white">
          <CardContent className="p-6 text-center">
            <p className="text-gray-600">Could not load statement. The retailer may not be connected.</p>
            <Link href="/khatabook">
              <span className="text-primary hover:underline text-sm mt-2 inline-block">Back to Khatabook</span>
            </Link>
          </CardContent>
        </Card>
      )}

      {!isLoading && !error && statement && (
        <>
          {/* Summary card */}
          <Card className="bg-white border-gray-200 shadow-sm overflow-hidden">
            <CardContent className="p-6">
              <div className="flex items-start justify-between gap-4 mb-5">
                <h1 className="text-2xl font-display font-bold text-gray-900">
                  {statement.retailerName || "Retailer"}
                </h1>
                {outstanding > 0 && (
                  <Button
                    size="sm"
                    className="bg-primary hover:bg-primary/90 text-white shadow-sm shrink-0"
                    onClick={() => setAddPaymentOpen(true)}
                  >
                    <Plus className="h-4 w-4 mr-1" /> Record Payment
                  </Button>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 bg-gray-50 rounded-xl border border-gray-100">
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">
                    Outstanding
                  </p>
                  <p className={cn("text-2xl font-display font-bold", outstanding < 0 ? "text-green-600" : "text-gray-900")}>
                    {outstanding < 0
                      ? `Credit: ${formatINR(Math.abs(outstanding))}`
                      : formatINR(outstanding)}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">
                    {outstanding < 0 ? "Advance credit held" : "Amount yet to be collected"}
                  </p>
                </div>
                <div className="p-4 bg-gray-50 rounded-xl border border-gray-100">
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">
                    Overdue
                  </p>
                  {Number(statement.overdueDays ?? 0) === 0 ? (
                    <p className="text-lg font-semibold text-green-600">On Time</p>
                  ) : (
                    <p className="text-lg font-semibold text-red-600">
                      {statement.overdueDays} days overdue
                    </p>
                  )}
                </div>
                <div className="p-4 bg-gray-50 rounded-xl border border-gray-100">
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">
                    Total Orders
                  </p>
                  <p className="text-2xl font-display font-bold text-gray-900">
                    {(statement.ledger as LedgerLine[])?.filter(
                      (l: LedgerLine) => !l.informational && l.type?.toUpperCase() === "DEBIT"
                    ).length ?? 0}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Ledger list */}
          <div>
            <h2 className="text-lg font-semibold text-gray-900 mb-3">Transaction History</h2>
            <LedgerList ledger={statement.ledger as LedgerLine[]} />
          </div>
        </>
      )}

      <AddPaymentModal
        open={addPaymentOpen}
        onClose={() => setAddPaymentOpen(false)}
        initialRetailerId={retailerId}
      />
    </div>
  );
}
