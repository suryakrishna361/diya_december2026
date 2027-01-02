import { Fragment, useState, useRef } from "react";
import { useRoute, Link } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Printer,
  Download,
  CheckCircle2,
  Package,
  Truck,
  AlertTriangle,
  Edit2,
  Phone,
  MessageCircle,
  MapPin,
  CreditCard,
  Info,
  Clock,
  XCircle,
  ChevronDown,
  Check,
  X,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { formatINR } from "@/lib/money";
import { parseApiDate } from "@/lib/date";
import { getRetailerOutstanding } from "@/services/ledger";
import { fetchRetailerCreditSummary, type RetailerCreditSummary } from "@/services/retailerCredit";
import {
  fetchOrderDetail,
  acceptOrder,
  rejectOrder,
  updateOrderStatus,
  editOrder,
  patchOrderCredit,
} from "@/services/order";
import { finalizeInvoice } from "@/services/invoice";
import { invalidateAfterMutation } from "@/lib/invalidate";
import { mapBackendOrderStatusToUi, wholesalerOrderUiStatusPillClass } from "@/lib/wholesalerOrderStatus";

// Format date
function formatDate(dateString: string | null): string {
  if (!dateString) return "";
  const d = parseApiDate(dateString);
  if (!d) return dateString;
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

// Format amount
function formatAmount(amount: number | null): string {
  return formatINR(amount ?? 0);
}

function paymentMethodDisplay(raw: unknown): string {
  const s = String(raw ?? "").trim();
  if (!s) return "—";
  const up = s.toUpperCase();
  const map: Record<string, string> = {
    UPI: "UPI",
    CASH: "Cash",
    NEFT: "NEFT",
    IMPS: "IMPS",
    CARD: "Card",
    CREDIT: "Credit",
  };
  return map[up] ?? s;
}

function wouldExceedRetailerCreditLimit(
  remainingCredit: number,
  summary: RetailerCreditSummary | undefined
): boolean {
  if (remainingCredit <= 0 || !summary) return false;
  const limit = Number(summary.creditLimit ?? 0);
  if (!Number.isFinite(limit) || limit <= 0) return false;
  const out = Number(summary.totalOutstanding ?? 0);
  if (!Number.isFinite(out)) return false;
  return out + remainingCredit > limit;
}

export default function OrderDetail() {
  const [match, params] = useRoute("/orders/:id");
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const orderId = params?.id || "";

  // Fetch order detail
  const { data: order, isLoading, error } = useQuery({
    queryKey: ["order-detail", orderId],
    queryFn: () => fetchOrderDetail(orderId),
    enabled: !!orderId,
    refetchOnMount: "always",
  });

  const retailerId = order?.retailer?.id ? String(order.retailer.id) : "";

  const { data: previousDue = 0 } = useQuery({
    queryKey: ["previous-due", retailerId, orderId],
    // Use ledger-based outstanding to match Khatabook + Retailer Profile.
    queryFn: () => getRetailerOutstanding(retailerId),
    enabled: !!retailerId && !!orderId,
    refetchOnMount: "always",
  });

  // Status mutations
  const [acceptOpen, setAcceptOpen] = useState(false);
  const [paymentMode, setPaymentMode] = useState<"CASH" | "UPI" | "CREDIT">("CASH");
  const [creditDays, setCreditDays] = useState<string>("");
  const [paidNow, setPaidNow] = useState<string>("");
  const [creditLimitConfirmOpen, setCreditLimitConfirmOpen] = useState(false);
  const pendingAcceptOptsRef = useRef<{ force: boolean; forceCredit: boolean }>({
    force: false,
    forceCredit: false,
  });

  const { data: acceptCreditSummary } = useQuery({
    queryKey: ["retailer-credit-summary", retailerId],
    queryFn: () => fetchRetailerCreditSummary(retailerId),
    enabled: acceptOpen && !!retailerId,
  });

  const acceptMutation = useMutation({
    mutationFn: (opts: { force: boolean; forceCredit?: boolean }) =>
      acceptOrder(orderId, {
        force: opts.force,
        forceCredit: opts.forceCredit ?? false,
        paymentMode,
        paidNow:
          paymentMode === "CREDIT"
            ? undefined
            : paidNow.trim() === ""
              ? undefined
              : Number(paidNow),
        creditDays: (() => {
          const total = Number((order as any)?.totalAmount ?? 0);
          const paid =
            paymentMode === "CREDIT"
              ? 0
              : Math.max(0, Math.min(total, Number(paidNow || 0)));
          const remaining =
            paymentMode === "CREDIT" ? total : Math.max(0, total - paid);
          if (paymentMode === "CREDIT") return Number(creditDays);
          return remaining > 0 ? Number(creditDays) : 0;
        })(),
      }),
    onSuccess: (data: any) => {
      setCreditLimitConfirmOpen(false);
      invalidateAfterMutation(queryClient, { orderId, retailerId });
      const retailerName = data?.retailerName;
      const whatsappSent = data?.whatsappSent;
      toast({
        title: "Order Approved",
        description: whatsappSent
          ? `WhatsApp notification sent to ${retailerName || "retailer"}`
          : "Order status has been updated.",
        className: "bg-green-50 border-green-200 text-green-800",
      });
      setAcceptOpen(false);
    },
    onError: (e: any) => {
      const msg = e?.response?.data?.message ?? e?.message ?? "";
      if (String(msg) === "CREDIT_LIMIT_EXCEEDED") {
        setCreditLimitConfirmOpen(true);
        return;
      }
      toast({
        title: "Failed to approve order",
        description: typeof msg === "string" && msg ? msg : "An error occurred",
        variant: "destructive",
      });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: () => rejectOrder(orderId),
    onSuccess: () => {
      invalidateAfterMutation(queryClient, { orderId, retailerId });
      toast({
        title: "Order Rejected",
        description: "Order has been rejected.",
        className: "bg-red-50 border-red-200 text-red-800",
      });
    },
    onError: (e: any) => {
      toast({
        title: "Failed to reject order",
        description: e?.response?.data?.message || e?.message || "An error occurred",
        variant: "destructive",
      });
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: (action: "packing" | "dispatch" | "deliver" | "complete") => 
      updateOrderStatus(orderId, action),
    onSuccess: (_, action) => {
      invalidateAfterMutation(queryClient, { orderId, retailerId });
      const actionNames: Record<string, string> = {
        packing: "Marked as Packed",
        dispatch: "Dispatched",
        deliver: "Delivered",
        complete: "Completed",
      };
      toast({
        title: `Order ${actionNames[action] || "Updated"}`,
        description: "Order status has been updated.",
      });
    },
    onError: (e: any) => {
      toast({
        title: "Failed to update order",
        description: e?.response?.data?.message || e?.message || "An error occurred",
        variant: "destructive",
      });
    },
  });

  const editOrderMutation = useMutation({
    mutationFn: (payload: { reason: string; items: Array<{ orderItemId: string; newQty?: number; newUnitPrice?: number }> }) =>
      editOrder(orderId, payload),
    onSuccess: () => {
      invalidateAfterMutation(queryClient, { orderId, retailerId });
      toast({
        title: "Order updated",
        description: "Changes saved successfully.",
        className: "bg-green-50 border-green-200 text-green-800",
      });
    },
    onError: (e: any) => {
      toast({
        title: "Failed to edit order",
        description: e?.response?.data?.message || e?.message || "An error occurred",
        variant: "destructive",
      });
    },
  });

  const [creditEditField, setCreditEditField] = useState<null | "days">(null);
  const [creditDaysDraft, setCreditDaysDraft] = useState("");
  const [creditSaving, setCreditSaving] = useState(false);

  const finalizeInvoiceMutation = useMutation({
    mutationFn: () => finalizeInvoice(orderId),
    onSuccess: () => {
      invalidateAfterMutation(queryClient, { orderId, retailerId });
      toast({
        title: "Invoice created successfully",
        description: "The invoice has been generated.",
        className: "bg-green-50 border-green-200 text-green-800",
      });
    },
    onError: (e: any) => {
      toast({
        title: "Failed to generate invoice",
        description: e?.response?.data?.message || e?.message || "An error occurred",
        variant: "destructive",
      });
    },
  });

  const handleApprove = () => setAcceptOpen(true);
  const handleReject = () => rejectMutation.mutate();
  const handlePack = () => updateStatusMutation.mutate("packing");
  const handleDispatch = () => updateStatusMutation.mutate("dispatch");
  const handleDeliver = () => updateStatusMutation.mutate("deliver");

  // ===== Edit modal state =====
  const [editOpen, setEditOpen] = useState(false);
  const [editReason, setEditReason] = useState("");
  const [editDraft, setEditDraft] = useState<Record<string, { qty: string; price: string }>>({});
  const [expandedItemIds, setExpandedItemIds] = useState<Set<string>>(new Set());

  const toggleItemExpand = (id: string) => {
    setExpandedItemIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-6 pb-12">
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="space-y-6 pb-12">
        <div className="flex flex-col items-center justify-center py-12">
          <AlertTriangle className="h-12 w-12 text-red-500 mb-4" />
          <h3 className="text-lg font-semibold text-gray-900">Error loading order</h3>
          <p className="text-gray-500 text-sm mt-1">
            {(error as any)?.response?.data?.message || (error as any)?.message || "Order not found"}
          </p>
          <Link href="/orders">
            <Button variant="outline" className="mt-4">Back to Orders</Button>
          </Link>
        </div>
      </div>
    );
  }

  const status = mapBackendOrderStatusToUi(order.status || "PLACED");
  const retailer = order.retailer;
  const retailerName = retailer?.shopName || retailer?.name || "Unknown Retailer";
  const retailerInitial = retailerName.charAt(0).toUpperCase();
  const retailerLocation = retailer 
    ? `${retailer.city || ""}${retailer.city && retailer.state ? ", " : ""}${retailer.state || ""}`.trim() || "Location not available"
    : "Location not available";
  const orderItems = order.items || [];
  const hasShortage = orderItems.some((it: any) => (it.orderedQty ?? 0) > (it.availableStock ?? 0));
  const placedDate = formatDate(order.placedAt);
  // Credit given is order-specific and simplified (full order total on CREDIT).
  const orderCreditDays = Number(order.creditDays ?? 0);
  const dueRaw = order.dueDate as string | null | undefined;
  const dueDateLabel =
    dueRaw && orderCreditDays > 0
      ? (parseApiDate(dueRaw) ?? new Date(dueRaw)).toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : orderCreditDays > 0 && order.placedAt
        ? new Date(
            (parseApiDate(order.placedAt) ?? new Date(order.placedAt)).getTime() + orderCreditDays * 86400000
          ).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })
        : "—";

  const canEditCredit =
    order.status !== "CANCELLED" && order.status !== "REJECTED";

  const nonEditableStatuses = new Set([
    "PACKING",
    "DISPATCHED",
    "DELIVERED",
    "INVOICED",
    "COMPLETED",
    "CANCELLED",
    "REJECTED",
  ]);

  const isAcceptedOrLater =
    order.status !== "PLACED" &&
    order.status !== "REJECTED" &&
    order.status !== "CANCELLED";

  const orderTotal = Number(order.totalAmount ?? 0);
  const paidAmount = Math.max(0, Number((order as any).paidAmount ?? 0));
  const unpaidAmount = Math.max(0, orderTotal - paidAmount);

  const hasRecordedPayment = paidAmount > 0;
  const canEditOrder = !nonEditableStatuses.has(order.status) && !hasRecordedPayment;

  const editDisabledReason = (() => {
    if (hasRecordedPayment) {
      return "Order cannot be edited after any payment has been recorded (partial or full).";
    }
    if (nonEditableStatuses.has(order.status)) {
      return "Order cannot be edited after it is packed.";
    }
    return "";
  })();

  const computedPaymentStatus = (() => {
    // Before wholesaler approval, never show PAID/UNPAID based on math.
    if (order.status === "PLACED") return "AWAITING_APPROVAL";
    if (order.status === "REJECTED" || order.status === "CANCELLED") return "UNPAID";
    if (paidAmount <= 0) return "UNPAID";
    if (unpaidAmount <= 0) return "PAID";
    return "PARTIALLY PAID";
  })();

  // For accept dialog calculations.
  // Empty paidNow in CASH/UPI mode = full payment (matches backend default when paidNow is null).
  // This prevents the credit-limit warning and "Credit Days required" from firing incorrectly
  // before the user has entered any amount (Bug #32).
  const paidNowNum =
    paymentMode === "CREDIT"
      ? 0
      : paidNow.trim() === ""
        ? orderTotal
        : Math.max(0, Math.min(orderTotal, Number(paidNow)));
  const remainingCredit =
    paymentMode === "CREDIT" ? orderTotal : Math.max(0, orderTotal - paidNowNum);

  // Current-order credit exposure (works for CREDIT and partial CASH/UPI acceptance)
  const creditGiven = Math.max(0, Number((order as any).creditGiven ?? 0));
  const creditGivenDisplay =
    order.status === "PLACED" ? 0 : Math.max(creditGiven, unpaidAmount > 0 ? unpaidAmount : 0);

  const dueDateLabelFinal = creditGivenDisplay > 0 ? dueDateLabel : "—";
  const paymentHistory = Array.isArray((order as any).paymentHistory) ? (order as any).paymentHistory : [];
  const paymentHistoryChronological = [...paymentHistory].sort((a: any, b: any) => {
    const ta = a?.createdAt ? (parseApiDate(a.createdAt)?.getTime() ?? 0) : 0;
    const tb = b?.createdAt ? (parseApiDate(b.createdAt)?.getTime() ?? 0) : 0;
    return ta - tb;
  });
  let cumulativeForHistory = 0;
  const paymentHistoryWithRemaining = paymentHistoryChronological.map((p: any, idx: number) => {
    const amt = Math.max(0, Number(p?.amount ?? 0));
    cumulativeForHistory += amt;
    const remainingAfter = Math.max(0, orderTotal - cumulativeForHistory);
    const dateLabel = p?.createdAt
      ? (parseApiDate(p.createdAt) ?? new Date(p.createdAt)).toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : "—";
    return {
      key: p?.id != null ? String(p.id) : `ph-${idx}`,
      amt,
      remainingAfter,
      dateLabel,
      methodLabel: paymentMethodDisplay(p?.paymentMethod),
    };
  });
  const lastPayment = paymentHistory.length ? paymentHistory[paymentHistory.length - 1] : null;
  const lastPaymentDateLabel =
    lastPayment?.createdAt
      ? (parseApiDate(lastPayment.createdAt) ?? new Date(lastPayment.createdAt)).toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : "—";

  async function saveCreditField(field: "days") {
    setCreditSaving(true);
    try {
      if (field === "days") {
        const d = parseInt(creditDaysDraft, 10);
        if (Number.isNaN(d) || d < 1) {
          toast({ title: "Credit days must be at least 1", variant: "destructive" });
          return;
        }
        await patchOrderCredit(orderId, { creditDays: d });
      } else {
        // credit amount is not editable anymore
        return;
      }
      invalidateAfterMutation(queryClient, { orderId, retailerId });
      setCreditEditField(null);
      toast({
        title: "Credit updated",
        className: "bg-green-50 border-green-200 text-green-800",
      });
    } catch (e: any) {
      toast({
        title: "Update failed",
        description: e?.response?.data?.message || e?.message,
        variant: "destructive",
      });
    } finally {
      setCreditSaving(false);
    }
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Back & Header */}
      <div className="flex items-center gap-2 text-gray-500 text-sm">
        <Link href="/orders" className="hover:text-primary flex items-center gap-1 transition-colors">
          <ArrowLeft className="h-4 w-4" /> Back to Orders
        </Link>
        <span>/</span>
        <span className="text-gray-900 font-medium">{order.orderNumber || "Order"}</span>
      </div>

      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-display font-bold text-gray-900">{order.orderNumber || orderId}</h1>
            <StatusBadge status={status} />
          </div>
          <p className="text-gray-500">{placedDate ? `Placed on ${placedDate}` : "Date not available"}</p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {status === "Pending" && (
            <>
              <Button 
                variant="outline" 
                className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
                onClick={handleReject}
                disabled={rejectMutation.isPending}
              >
                Reject Order
              </Button>
              <Dialog open={acceptOpen} onOpenChange={(open) => {
                setAcceptOpen(open);
              }}>
                <DialogTrigger asChild>
                  <Button 
                    className="bg-primary hover:bg-primary/90 text-white gap-2 shadow-sm shadow-orange-200" 
                    onClick={handleApprove}
                    disabled={acceptMutation.isPending}
                  >
                    <CheckCircle2 className="h-4 w-4" /> Approve Order
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-[520px] flex flex-col max-h-[90vh]">
                  <DialogHeader className="shrink-0">
                    <DialogTitle>Accept Order</DialogTitle>
                    <DialogDescription>
                      For CASH/UPI, enter how much was paid now. If partially paid, the remaining amount is treated as credit and needs credit days.
                    </DialogDescription>
                  </DialogHeader>

                  <div className="space-y-4 overflow-y-auto flex-1 pr-1">
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-gray-700">Payment Type</label>
                      <select
                        value={paymentMode}
                        onChange={(e) => setPaymentMode(e.target.value as any)}
                        className="w-full rounded-md border border-gray-200 bg-white px-3 py-2 text-sm"
                      >
                        <option value="CASH">Cash (Immediate)</option>
                        <option value="UPI">UPI (Immediate)</option>
                        <option value="CREDIT">Credit</option>
                      </select>
                      <p className="text-xs text-gray-500">
                        Credit days apply only to the remaining unpaid amount (if any).
                      </p>
                    </div>

                    {/* Exposure summary (shown only while accepting) */}
                    <div className="bg-gray-50 rounded-lg p-3 space-y-2 border border-gray-200">
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-500">Previous Due</span>
                        <span className="font-medium text-gray-900">{formatAmount(previousDue)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-500">This Order</span>
                        <span className="font-medium text-gray-900">{formatAmount(orderTotal)}</span>
                      </div>
                      <Separator className="bg-gray-200" />
                      <div className="flex justify-between text-sm pt-1">
                        <span className="font-bold text-gray-700">Total Exposure</span>
                        <span className="font-bold text-gray-900">
                          {formatAmount(Number(previousDue) + orderTotal)}
                        </span>
                      </div>
                    </div>

                    {paymentMode !== "CREDIT" && (
                      <div className="space-y-2">
                        <label className="text-sm font-medium text-gray-700">
                          Paid Now ({paymentMode})
                        </label>
                        <input
                          type="number"
                          min={0}
                          step={0.01}
                          value={paidNow}
                          onChange={(e) => setPaidNow(e.target.value)}
                          placeholder={`Up to ₹${orderTotal.toLocaleString("en-IN")}`}
                          className="w-full rounded-md border border-gray-200 bg-white px-3 py-2 text-sm"
                        />
                        <div className="rounded-md border border-gray-200 bg-gray-50 p-3 text-sm text-gray-700 space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-gray-600">Order Total</span>
                            <span className="font-medium">{formatAmount(orderTotal)}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-gray-600">Paid Now</span>
                            <span className="font-medium">{formatAmount(paidNowNum)}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-gray-600">Remaining (Credit)</span>
                            <span className="font-semibold">{formatAmount(remainingCredit)}</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {(paymentMode === "CREDIT" || remainingCredit > 0) && (
                      <div className="space-y-2">
                        <label className="text-sm font-medium text-gray-700">
                          Credit Days (required)
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={creditDays}
                          onChange={(e) => setCreditDays(e.target.value)}
                          className={`w-full rounded-md border bg-white px-3 py-2 text-sm ${creditDays !== "" && Number(creditDays) <= 0 ? "border-red-400 focus:ring-red-200" : "border-gray-200"}`}
                        />
                        {creditDays !== "" && Number(creditDays) <= 0 && (
                          <p className="text-xs text-red-600">Credit days must be at least 1.</p>
                        )}
                      </div>
                    )}

                    {paymentMode === "CREDIT" && (
                      <div className="rounded-md border border-gray-200 bg-gray-50 p-3 text-sm text-gray-700">
                        Credit amount is fixed to the order total.
                      </div>
                    )}

                    {hasShortage && (
                      <div className="flex items-start gap-2 rounded-md border border-yellow-200 bg-yellow-50 p-3 text-sm text-yellow-900">
                        <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                        <div>
                          <div className="font-semibold">Stock shortage detected</div>
                          <div className="text-xs text-yellow-800 mt-0.5">One or more items don't have enough stock. Use <strong>Accept (Override Stock)</strong> to approve anyway.</div>
                        </div>
                      </div>
                    )}

                    {wouldExceedRetailerCreditLimit(remainingCredit, acceptCreditSummary) && (
                      <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                        <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                        <div>
                          <div className="font-semibold">Credit limit may be exceeded</div>
                          <p className="text-xs text-amber-800 mt-1">
                            Outstanding after acceptance would exceed the configured credit limit for this retailer.
                            Confirm to proceed.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  <DialogFooter className="shrink-0 pt-2">
                    <Button variant="outline" onClick={() => setAcceptOpen(false)}>
                      Cancel
                    </Button>
                    {hasShortage ? (
                      // Stock shortage: normal accept will always fail — only offer force accept as primary
                      <Button
                        className="bg-primary hover:bg-primary/90 text-white"
                        disabled={acceptMutation.isPending || ((paymentMode === "CREDIT" || remainingCredit > 0) && Number(creditDays) <= 0)}
                        onClick={() => {
                          const opts = { force: true, forceCredit: false };
                          pendingAcceptOptsRef.current = opts;
                          if (wouldExceedRetailerCreditLimit(remainingCredit, acceptCreditSummary)) {
                            setCreditLimitConfirmOpen(true);
                            return;
                          }
                          acceptMutation.mutate(opts);
                        }}
                      >
                        Accept (Override Stock)
                      </Button>
                    ) : (
                      <Button
                        className="bg-primary hover:bg-primary/90 text-white"
                        disabled={
                          acceptMutation.isPending ||
                          ((paymentMode === "CREDIT" || remainingCredit > 0) && Number(creditDays) <= 0)
                        }
                        onClick={() => {
                          const opts = { force: false, forceCredit: false };
                          pendingAcceptOptsRef.current = opts;
                          if (wouldExceedRetailerCreditLimit(remainingCredit, acceptCreditSummary)) {
                            setCreditLimitConfirmOpen(true);
                            return;
                          }
                          acceptMutation.mutate(opts);
                        }}
                      >
                        Accept
                      </Button>
                    )}
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              <AlertDialog open={creditLimitConfirmOpen} onOpenChange={setCreditLimitConfirmOpen}>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Credit limit exceeded</AlertDialogTitle>
                    <AlertDialogDescription className="text-gray-700 sm:text-left">
                      Credit limit exceeded. Are you sure you want to continue accepting this order with extra credit?
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel type="button">Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      type="button"
                      className="bg-primary hover:bg-primary/90 text-primary-foreground"
                      onClick={(ev) => {
                        ev.preventDefault();
                        const p = pendingAcceptOptsRef.current;
                        setCreditLimitConfirmOpen(false);
                        acceptMutation.mutate({ force: p.force, forceCredit: true });
                      }}
                    >
                      Continue anyway
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </>
          )}

          {canEditOrder ? (
            <Dialog open={editOpen} onOpenChange={(open) => {
              setEditOpen(open);
              if (open) {
                // initialize draft from current items
                const next: Record<string, { qty: string; price: string }> = {};
                for (const it of orderItems) {
                  const id = it.orderItemId;
                  if (!id) continue;
                  next[id] = {
                    qty: String(it.orderedQty ?? 0),
                    price: String(it.unitPriceSnapshot ?? 0),
                  };
                }
                setEditDraft(next);
                setEditReason("");
              }
            }}>
              <DialogTrigger asChild>
                <Button variant="outline" className="gap-2">
                  <Edit2 className="h-4 w-4" /> Edit Order
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[720px]">
                <DialogHeader>
                  <DialogTitle>Edit Order</DialogTitle>
                  <DialogDescription>
                    Update quantities/prices. A reason is mandatory. Changes apply immediately (no retailer approval).
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700">Reason (required)</label>
                    <textarea
                      value={editReason}
                      onChange={(e) => setEditReason(e.target.value)}
                      placeholder="Why are you editing this order?"
                      className="w-full min-h-[80px] rounded-md border border-gray-200 bg-white p-3 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                    />
                  </div>

                  <div className="border rounded-lg overflow-hidden">
                    <div className="bg-gray-50 px-4 py-2 text-sm font-semibold text-gray-700">
                      Items
                    </div>
                    <div className="divide-y">
                      {orderItems.map((it: any) => {
                        const id = it.orderItemId;
                        const draft = id ? editDraft[id] : undefined;
                        return (
                          <div key={id ?? it.productNameSnapshot} className="p-4 space-y-2 sm:grid sm:grid-cols-12 sm:gap-3 sm:items-center sm:space-y-0">
                            <div className="sm:col-span-6">
                              <div className="font-medium text-gray-900">{it.productNameSnapshot}</div>
                              <div className="text-xs text-gray-500">{it.unitSnapshot || "pcs"}</div>
                            </div>
                            <div className="flex gap-2 sm:contents">
                              <div className="flex-1 sm:col-span-3">
                                <label className="block text-xs text-gray-500 mb-1">Qty</label>
                                <input
                                  type="number"
                                  min={1}
                                  value={draft?.qty ?? ""}
                                  onKeyDown={(e) => ["e", "E", "+", "-"].includes(e.key) && e.preventDefault()}
                                  onChange={(e) => {
                                    if (!id) return;
                                    setEditDraft((prev) => ({
                                      ...prev,
                                      [id]: { ...(prev[id] ?? { qty: "", price: "" }), qty: e.target.value },
                                    }));
                                  }}
                                  className="w-full rounded-md border border-gray-200 bg-white px-2 py-1 text-sm"
                                />
                              </div>
                              <div className="flex-1 sm:col-span-3">
                                <label className="block text-xs text-gray-500 mb-1">Unit Price</label>
                                <input
                                  type="number"
                                  min={0}
                                  step="0.01"
                                  value={draft?.price ?? ""}
                                  onKeyDown={(e) => ["e", "E", "+", "-"].includes(e.key) && e.preventDefault()}
                                  onChange={(e) => {
                                    if (!id) return;
                                    setEditDraft((prev) => ({
                                      ...prev,
                                      [id]: { ...(prev[id] ?? { qty: "", price: "" }), price: e.target.value },
                                    }));
                                  }}
                                  className="w-full rounded-md border border-gray-200 bg-white px-2 py-1 text-sm"
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <DialogFooter>
                  <Button variant="outline" onClick={() => setEditOpen(false)}>
                    Cancel
                  </Button>
                  <Button
                    className="bg-primary hover:bg-primary/90 text-white"
                    disabled={editOrderMutation.isPending || editReason.trim().length === 0}
                    onClick={() => {
                      const payloadItems = Object.entries(editDraft)
                        .map(([orderItemId, v]) => ({
                          orderItemId,
                          newQty: Number(v.qty),
                          newUnitPrice: Number(v.price),
                        }));
                      editOrderMutation.mutate(
                        { reason: editReason, items: payloadItems },
                        { onSuccess: () => setEditOpen(false) }
                      );
                    }}
                  >
                    Save Changes
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          ) : (
            <div className="flex flex-col gap-1 items-start">
              <Button variant="outline" className="gap-2" disabled title={editDisabledReason}>
                <Edit2 className="h-4 w-4" /> Edit Order
              </Button>
              {editDisabledReason ? (
                <p className="text-xs text-gray-500 max-w-sm leading-snug">{editDisabledReason}</p>
              ) : null}
            </div>
          )}
          
          {status === "Approved" && (
            <Button
              className="bg-purple-600 hover:bg-purple-700 text-white gap-2 shadow-sm"
              onClick={handlePack}
              disabled={updateStatusMutation.isPending}
            >
              <Package className="h-4 w-4" /> Mark as Packed
            </Button>
          )}

          {status === "Packed" && (
             <Button 
               className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2 shadow-sm"
               onClick={handleDispatch}
               disabled={updateStatusMutation.isPending}
             >
                <Truck className="h-4 w-4" /> Dispatch Order
             </Button>
          )}

          {status === "Out for Delivery" && (
             <Button 
               className="bg-green-600 hover:bg-green-700 text-white gap-2 shadow-sm"
               onClick={handleDeliver}
               disabled={updateStatusMutation.isPending}
             >
                <CheckCircle2 className="h-4 w-4" /> Mark Delivered
             </Button>
          )}

          {order.status === "DELIVERED" && !order.invoiceId && (
            <Button
              className="bg-primary hover:bg-primary/90 text-white gap-2 shadow-sm"
              onClick={() => finalizeInvoiceMutation.mutate()}
              disabled={finalizeInvoiceMutation.isPending}
            >
              <Printer className="h-4 w-4" /> Generate Invoice
            </Button>
          )}

          {order.invoiceId && (
            <Link href={`/invoices/${order.invoiceId}`}>
              <Button variant="outline" className="gap-2">
                <Printer className="h-4 w-4" /> View Invoice
              </Button>
            </Link>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Content - Order Items & Details */}
        <div className="lg:col-span-2 space-y-6">
          {/* Retailer Card */}
          <Card className="bg-white border-gray-200 shadow-sm">
            <CardContent className="p-6">
              <div className="flex flex-col sm:flex-row justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className="h-12 w-12 rounded-lg bg-gray-100 flex items-center justify-center text-xl font-bold text-gray-500">
                    {retailerInitial}
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-gray-900">{retailerName}</h3>
                    <p className="text-sm text-gray-500 flex items-center gap-1 mt-1">
                      <MapPin className="h-3.5 w-3.5" /> {retailerLocation}
                    </p>
                    {retailer?.phone && (
                      <div className="flex items-center gap-3 mt-3">
                        <Button variant="outline" size="sm" className="h-8 gap-2 text-xs" asChild>
                          <a href={`tel:${retailer.phone}`}>
                            <Phone className="h-3 w-3" /> Call
                          </a>
                        </Button>
                        <Button variant="outline" size="sm" className="h-8 gap-2 text-xs" asChild>
                          <a href={`https://wa.me/${retailer.phone.replace(/[^0-9]/g, "")}`} target="_blank" rel="noopener noreferrer">
                            <MessageCircle className="h-3 w-3" /> WhatsApp
                          </a>
                        </Button>
                        {retailer?.id && (
                          <Link href={`/retailers/${retailer.id}`}>
                            <Button variant="link" size="sm" className="h-8 text-xs px-0 ml-2">View Profile</Button>
                          </Link>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                
                <div className="bg-orange-50 rounded-xl p-4 border border-orange-100 min-w-[240px] space-y-3">
                  <p className="text-xs text-orange-800 font-medium flex items-center gap-1">
                    <AlertTriangle className="h-3 w-3 shrink-0" /> Unpaid Amount
                  </p>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between gap-2">
                      <span className="text-orange-800/80">Unpaid Amount</span>
                      <span className="font-bold text-orange-700">
                        {formatAmount(unpaidAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center gap-2">
                      <span className="text-orange-800/80">Credit given</span>
                      <span className="font-medium text-orange-900">{formatAmount(creditGivenDisplay)}</span>
                    </div>
                    <div className="flex justify-between items-center gap-2">
                      <span className="text-orange-800/80">Credit days</span>
                      {creditEditField === "days" ? (
                        <span className="flex items-center gap-1">
                          <Input
                            className="h-7 w-16 text-right text-sm border-orange-200"
                            type="number"
                            min={1}
                            value={creditDaysDraft}
                            onKeyDown={(e) => ["e", "E", "+", "-"].includes(e.key) && e.preventDefault()}
                            onChange={(e) => setCreditDaysDraft(e.target.value)}
                            autoFocus
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-green-700"
                            disabled={creditSaving}
                            onClick={() => saveCreditField("days")}
                          >
                            {creditSaving ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Check className="h-3.5 w-3.5" />
                            )}
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            disabled={creditSaving}
                            onClick={() => setCreditEditField(null)}
                          >
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 font-medium text-orange-900">
                          {creditGivenDisplay > 0 ? orderCreditDays : "—"}
                          {creditGivenDisplay > 0 && canEditCredit && (
                            <button
                              type="button"
                              className="p-0.5 rounded hover:bg-orange-100 text-orange-700"
                              aria-label="Edit credit days"
                              onClick={() => {
                                setCreditDaysDraft(String(orderCreditDays));
                                setCreditEditField("days");
                              }}
                            >
                              <Edit2 className="h-3 w-3" />
                            </button>
                          )}
                        </span>
                      )}
                    </div>
                    <div className="flex justify-between gap-2 pt-1 border-t border-orange-200/60">
                      <span className="text-orange-800/80">Due date</span>
                      <span className="font-medium text-orange-900">{dueDateLabelFinal}</span>
                    </div>
                  </div>
                  <p className="text-xs text-orange-600">
                    Payment: {computedPaymentStatus}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Order Items Table */}
          <Card className="bg-white border-gray-200 shadow-sm overflow-hidden">
            <CardHeader className="bg-gray-50 border-b border-gray-100 py-3">
              <CardTitle className="text-sm font-semibold text-gray-700">Order Items ({orderItems.length})</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-10" aria-hidden />
                    <TableHead>Product</TableHead>
                    <TableHead className="text-right min-w-[200px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orderItems.length > 0 ? (
                    orderItems.map((item: any, index: number) => {
                      const rowKey = String(item.orderItemId ?? `idx-${index}`);
                      const orderedQty = item.orderedQty ?? 0;
                      const available = item.availableStock ?? 0;
                      const shortage = orderedQty > available;
                      const unit = item.unitSnapshot || "pcs";
                      const name = item.productNameSnapshot || "Unknown Product";
                      const isOpen = expandedItemIds.has(rowKey);
                      return (
                        <Fragment key={rowKey}>
                          <TableRow
                            className="cursor-pointer hover:bg-muted/50"
                            onClick={() => toggleItemExpand(rowKey)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                toggleItemExpand(rowKey);
                              }
                            }}
                            tabIndex={0}
                            aria-expanded={isOpen}
                          >
                            <TableCell className="w-10 align-middle py-3">
                              <ChevronDown
                                className={cn(
                                  "h-4 w-4 text-gray-500 shrink-0 transition-transform duration-200",
                                  isOpen && "rotate-180"
                                )}
                                aria-hidden
                              />
                            </TableCell>
                            <TableCell className="align-middle">
                              <div className="font-medium text-gray-900 flex flex-wrap items-center gap-2">
                                <span>
                                  {name}{" "}
                                  <span className="text-gray-500 font-normal">({unit})</span>
                                </span>
                                {shortage && (
                                  <Badge
                                    variant="outline"
                                    className="bg-yellow-50 text-yellow-800 border-yellow-200 text-[10px]"
                                  >
                                    Short
                                  </Badge>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="text-right align-middle">
                              <div className="text-sm text-gray-600">
                                Qty: {orderedQty}
                                <span className="text-gray-300 mx-2">|</span>
                                Rate: {formatAmount(item.unitPriceSnapshot)}
                                <span className="text-gray-300 mx-2">|</span>
                                Total:{" "}
                                <span className="font-medium text-gray-900">
                                  {formatAmount(item.lineTotal)}
                                </span>
                              </div>
                            </TableCell>
                          </TableRow>
                          {isOpen && (
                            <TableRow className="bg-gray-50/80 hover:bg-gray-50/80 border-t border-gray-100">
                              <TableCell colSpan={3} className="py-3 px-4 pl-12">
                                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                                  Inventory
                                </p>
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-gray-700">
                                  <span>
                                    In Stock:{" "}
                                    <span className="font-medium text-gray-900">
                                      {item.currentStock ?? 0}
                                    </span>
                                  </span>
                                  <span className="text-gray-300">→</span>
                                  <span>
                                    After Approval:{" "}
                                    <span
                                      className={cn(
                                        "font-medium",
                                        shortage ? "text-yellow-800" : "text-gray-900"
                                      )}
                                    >
                                      {available}
                                    </span>
                                  </span>
                                </div>
                              </TableCell>
                            </TableRow>
                          )}
                        </Fragment>
                      );
                    })
                  ) : (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center text-gray-500 py-8">
                        No items found
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>

        {/* Right Content - Payment & Summary */}
        <div className="space-y-6">
          {/* Price Breakdown */}
          <Card className="bg-white border-gray-200 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Payment Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between text-sm text-gray-600">
                <span>Item Total</span>
                <span>{formatAmount(order.subtotal)}</span>
              </div>
              <div className="flex justify-between text-sm text-gray-600">
                <span>GST (5%)</span>
                <span>{formatAmount(order.taxAmount)}</span>
              </div>
              <div className="flex justify-between text-sm text-gray-600">
                <span>Delivery Charges</span>
                <span>{formatAmount(order.deliveryCharge)}</span>
              </div>
              <Separator />
              <div className="flex justify-between items-center pt-1">
                <span className="font-bold text-gray-900">Grand Total</span>
                <span className="font-display font-bold text-xl text-gray-900">{formatAmount(order.totalAmount)}</span>
              </div>

              {paidAmount > 0 && paymentHistory.length > 0 && (
                <div className="pt-3">
                  <Separator />
                  <div className="pt-3 space-y-2">
                    <p className="text-sm font-semibold text-gray-900">Payment History</p>
                    <div className="space-y-3 text-sm text-gray-700">
                      {paymentHistoryWithRemaining.map((row) => (
                        <div
                          key={row.key}
                          className="rounded-lg border border-gray-100 bg-gray-50/80 px-3 py-2.5"
                        >
                          <p className="font-medium text-gray-900">
                            {formatAmount(row.amt)} paid via {row.methodLabel} on {row.dateLabel}
                          </p>
                          <p className="mt-1 text-xs font-semibold text-gray-600">
                            {row.remainingAfter <= 0
                              ? "Fully Paid"
                              : `Remaining: ${formatAmount(row.remainingAfter)}`}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {order.invoiceId && (
                <Link href={`/invoices/${order.invoiceId}`}>
                  <Button variant="outline" className="w-full gap-2 mt-4">
                    <Download className="h-4 w-4" /> View Invoice
                  </Button>
                </Link>
              )}
            </CardContent>
          </Card>

          {/* Payment Status box removed from always-on order details view.
              (Shown only inside the Accept dialog while accepting an order.) */}

          {/* Payment reminder (never for rejected/cancelled/awaiting approval). */}
           {isAcceptedOrLater && computedPaymentStatus === "UNPAID" && unpaidAmount > 0 && order.totalAmount && order.totalAmount > 10000 && (
             <div className="bg-red-50 border border-red-100 rounded-xl p-4 flex items-start gap-3">
                <Info className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-red-800">Payment Reminder</p>
                  <p className="text-xs text-red-700 mt-1 leading-relaxed">
                    This order amount is {formatAmount(order.totalAmount)}. Ensure payment is collected.
                  </p>
                </div>
             </div>
           )}
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  return (
    <div className={cn(
      "px-3 py-1 rounded-full text-sm font-semibold border flex items-center gap-1.5",
      wholesalerOrderUiStatusPillClass(status)
    )}>
      {status === "Pending" && <Clock className="h-3.5 w-3.5" />}
      {status === "Approved" && <CheckCircle2 className="h-3.5 w-3.5" />}
      {status === "Packed" && <Package className="h-3.5 w-3.5" />}
      {status === "Out for Delivery" && <Truck className="h-3.5 w-3.5" />}
      {status === "Delivered" && <CheckCircle2 className="h-3.5 w-3.5" />}
      {(status === "Cancelled" || status === "Rejected") && <XCircle className="h-3.5 w-3.5" />}
      {status}
    </div>
  );
}
