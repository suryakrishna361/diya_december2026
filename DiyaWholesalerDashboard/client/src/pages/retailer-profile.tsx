import { useState, useEffect, useCallback, useRef } from "react";
import { useRoute, Link, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Phone,
  MessageCircle,
  MapPin,
  TrendingUp,
  AlertTriangle,
  FileText,
  Package,
  Ban,
  UserMinus,
  Clock,
  CheckCircle2,
  Truck,
  XCircle,
  Banknote,
  Bell,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import {
  fetchRetailerCreditSummary,
  patchRetailerCreditLimit,
  patchRetailerGstNumber,
  blockRetailer,
  unblockRetailer,
  removeRetailerFromList,
} from "@/services/retailerCredit";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import api from "@/lib/axios";
import { fetchOrders, OrderListItem } from "@/services/order";
import { fetchRetailerStatement } from "@/services/khatabook";
import { AddPaymentModal } from "@/components/payments/AddPaymentModal";
import { RetailerTierBadge } from "@/components/retailers/RetailerTierBadge";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { invalidateAfterMutation } from "@/lib/invalidate";
import { formatINR } from "@/lib/money";
import { parseApiDate } from "@/lib/date";
import {
  normalizeWholesalerOrderListItem,
  wholesalerOrderUiStatusPillClass,
} from "@/lib/wholesalerOrderStatus";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

function formatAmount(n: number) {
  return formatINR(n);
}

function formatDate(dateStr: string) {
  const d = parseApiDate(dateStr);
  if (!d) return dateStr;
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  return `${day}/${month}/${d.getFullYear()}`;
}

function connectionStatusBadgeClass(status: string) {
  if (status === "BLOCKED") {
    return "bg-amber-50 text-amber-800 border-amber-200";
  }
  if (status === "REMOVED") {
    return "bg-gray-100 text-gray-700 border-gray-200";
  }
  return "bg-green-50 text-green-800 border-green-200";
}

function connectionStatusLabel(status: string) {
  if (status === "BLOCKED") return "Blocked";
  if (status === "REMOVED") return "Removed";
  return "Active";
}

function orderStatusIcon(uiStatus: string) {
  switch (uiStatus) {
    case "Pending":
      return Clock;
    case "Approved":
      return CheckCircle2;
    case "Packed":
      return Package;
    case "Out for Delivery":
      return Truck;
    case "Delivered":
      return CheckCircle2;
    case "Cancelled":
    case "Rejected":
      return XCircle;
    default:
      return AlertTriangle;
  }
}

export default function RetailerProfile() {
  const [match, params] = useRoute("/retailers/:id");
  const retailerId = params?.id ?? "";
  const [, setLocation] = useLocation();
  const [addPaymentOpen, setAddPaymentOpen] = useState(false);
  const [creditLimitInput, setCreditLimitInput] = useState("");
  const [gstNumberInput, setGstNumberInput] = useState("");

  const [sendingReminder, setSendingReminder] = useState(false);

  // WhatsApp notification settings state
  const [notifSettings, setNotifSettings] = useState({
    paymentReminderEnabled: true,
    paymentReminderDaysBefore: 3,
    overdueAlertEnabled: true,
    overdueAlertDaysAfter: 1,
  });
  const [blockDialogOpen, setBlockDialogOpen] = useState(false);
  const [removeDialogOpen, setRemoveDialogOpen] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data, isLoading } = useQuery({
    queryKey: ["retailer-credit", retailerId],
    queryFn: () => fetchRetailerCreditSummary(retailerId),
    enabled: !!retailerId,
    refetchOnMount: "always",
  });

  useEffect(() => {
    if (data == null) return;
    const v = data.creditLimit;
    setCreditLimitInput(
      v != null && v !== undefined && Number(v) >= 0 ? String(Number(v)) : ""
    );
    setGstNumberInput(data.gstNumber ?? "");
  }, [retailerId, data?.creditLimit, data?.gstNumber]);

  const saveCreditMutation = useMutation({
    mutationFn: () => {
      const trimmed = creditLimitInput.trim();
      if (trimmed === "") {
        return patchRetailerCreditLimit(retailerId, null);
      }
      const n = Number(trimmed);
      if (!Number.isFinite(n) || n < 0) {
        return Promise.reject(new Error("Enter a valid non-negative amount"));
      }
      return patchRetailerCreditLimit(retailerId, n);
    },
    onSuccess: () => {
      invalidateAfterMutation(queryClient, { retailerId });
      toast({
        title: "Credit limit updated",
        className: "bg-green-50 border-green-200 text-green-800",
      });
    },
    onError: (err: Error) => {
      toast({
        title: "Could not update credit limit",
        description: err?.message,
        variant: "destructive",
      });
    },
  });

  const saveGstMutation = useMutation({
    mutationFn: () => patchRetailerGstNumber(retailerId, gstNumberInput.trim() || null),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["retailer-credit", retailerId] });
      toast({ title: "GST number saved" });
    },
    onError: (err: any) => {
      toast({
        title: "Could not save GST number",
        description: err?.response?.data?.message || err?.message,
        variant: "destructive",
      });
    },
  });

  // Fetch and save notification settings
  useQuery({
    queryKey: ["retailer-notif-settings", retailerId],
    queryFn: async () => {
      const res = await api.get(`/wholesaler/retailers/${retailerId}/notification-settings`);
      setNotifSettings(res.data);
      return res.data;
    },
    enabled: !!retailerId,
  });

  const saveNotifMutation = useMutation({
    mutationFn: () => api.put(`/wholesaler/retailers/${retailerId}/notification-settings`, notifSettings),
    onSuccess: () => toast({ title: "Notification settings saved", className: "bg-green-50 border-green-200 text-green-800" }),
    onError: (err: any) => toast({ title: "Could not save settings", description: err?.response?.data?.message || err?.message, variant: "destructive" }),
  });

  const connectionStatus = data?.connectionStatus ?? "APPROVED";
  const isActive = connectionStatus === "APPROVED";
  const isBlocked = connectionStatus === "BLOCKED";
  const isRemoved = connectionStatus === "REMOVED";

  const blockMutation = useMutation({
    mutationFn: () => blockRetailer(retailerId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["retailer-credit", retailerId] });
      queryClient.invalidateQueries({ queryKey: ["wholesaler-connections"] });
      invalidateAfterMutation(queryClient, { retailerId });
      setBlockDialogOpen(false);
      toast({ title: "Retailer blocked", description: "They can no longer place new orders." });
    },
    onError: (err: any) => {
      toast({
        title: "Could not block retailer",
        description: err?.response?.data?.message || err?.message,
        variant: "destructive",
      });
    },
  });

  const unblockMutation = useMutation({
    mutationFn: () => unblockRetailer(retailerId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["retailer-credit", retailerId] });
      queryClient.invalidateQueries({ queryKey: ["wholesaler-connections"] });
      invalidateAfterMutation(queryClient, { retailerId });
      toast({ title: "Retailer unblocked", description: "They can place orders again." });
    },
    onError: (err: any) => {
      toast({
        title: "Could not unblock retailer",
        description: err?.response?.data?.message || err?.message,
        variant: "destructive",
      });
    },
  });

  const removeMutation = useMutation({
    mutationFn: () => removeRetailerFromList(retailerId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["wholesaler-connections"] });
      queryClient.invalidateQueries({ queryKey: ["retailer-credit", retailerId] });
      invalidateAfterMutation(queryClient, { retailerId });
      setRemoveDialogOpen(false);
      toast({
        title: "Retailer removed from list",
        description: "Historical orders and payments are unchanged.",
      });
      setLocation("/retailers");
    },
    onError: (err: any) => {
      toast({
        title: "Could not remove retailer",
        description: err?.response?.data?.message || err?.message,
        variant: "destructive",
      });
    },
  });

  const pageSize = 20;
  const [retailerOrders, setRetailerOrders] = useState<OrderListItem[]>([]);
  const [retailerOrdersLoading, setRetailerOrdersLoading] = useState(false);
  const [retailerOrdersLoadingMore, setRetailerOrdersLoadingMore] = useState(false);
  const [retailerOrdersHasMore, setRetailerOrdersHasMore] = useState(false);
  const retailerOrdersLastPageRef = useRef(-1);
  const retailerOrdersLoadingMoreRef = useRef(false);
  const retailerOrdersAppendNewRef = useRef(0);

  const loadRetailerOrders = useCallback(
    async (opts: { reset: boolean; pageOverride?: number }) => {
      if (!retailerId) return;
      try {
        if (opts.reset) {
          setRetailerOrdersLoading(true);
          setRetailerOrders([]);
          retailerOrdersLastPageRef.current = -1;
        } else {
          if (retailerOrdersLoadingMoreRef.current) return;
          retailerOrdersLoadingMoreRef.current = true;
          setRetailerOrdersLoadingMore(true);
        }

        const nextPage = opts.reset
          ? (opts.pageOverride ?? 0)
          : opts.pageOverride !== undefined
            ? opts.pageOverride
            : retailerOrdersLastPageRef.current + 1;

        const raw = await fetchOrders(
          undefined,
          undefined,
          undefined,
          undefined,
          retailerId,
          nextPage,
          pageSize
        );
        const arr = Array.isArray(raw) ? raw : [];
        const batch = arr.map((o: unknown) =>
          normalizeWholesalerOrderListItem(o as Record<string, unknown>)
        );

        setRetailerOrders((prev) => {
          if (opts.reset) {
            retailerOrdersAppendNewRef.current = batch.length;
            return batch;
          }
          const seen = new Set(prev.map((x) => x.id).filter(Boolean));
          let newItems = 0;
          const merged = [...prev];
          for (const o of batch) {
            if (o.id && !seen.has(o.id)) {
              seen.add(o.id);
              merged.push(o);
              newItems++;
            }
          }
          retailerOrdersAppendNewRef.current = newItems;
          return merged;
        });

        const newItems = retailerOrdersAppendNewRef.current;
        const batchFull = arr.length === pageSize;
        if (!opts.reset && batchFull && newItems === 0) {
          setRetailerOrdersHasMore(false);
        } else {
          setRetailerOrdersHasMore(batchFull);
        }
        retailerOrdersLastPageRef.current = nextPage;
      } catch (e) {
        console.error(e);
        if (opts.reset) {
          setRetailerOrders([]);
          setRetailerOrdersHasMore(false);
        }
      } finally {
        retailerOrdersLoadingMoreRef.current = false;
        setRetailerOrdersLoading(false);
        setRetailerOrdersLoadingMore(false);
      }
    },
    [retailerId, pageSize]
  );

  useEffect(() => {
    if (!retailerId) return;
    setRetailerOrdersHasMore(false);
    void loadRetailerOrders({ reset: true, pageOverride: 0 });
  }, [retailerId, loadRetailerOrders]);

  const { data: statement, isLoading: statementLoading } = useQuery({
    queryKey: ["retailer-statement", retailerId],
    queryFn: () => fetchRetailerStatement(retailerId),
    enabled: !!retailerId,
    refetchOnMount: "always",
  });

  const shopDisplayName = (data?.shopName?.trim() || data?.retailerName?.trim() || "Retailer");
  const ownerDisplayName =
    data?.proprietorName?.trim() ||
    data?.retailerName?.trim() ||
    shopDisplayName;
  const headerTitle = shopDisplayName;
  const initials = ownerDisplayName.slice(0, 2).toUpperCase();
  const locationLine =
    (data?.region && String(data.region).trim()) ||
    [data?.city, data?.state].map((v) => (typeof v === "string" ? v.trim() : String(v || "").trim())).filter(Boolean).join(", ") ||
    "—";
  const phoneDisplay = data?.phoneContact ? `+91 ${data.phoneContact}` : "—";
  const addressDisplay = data?.address || "—";

  return (
    <div className="space-y-6">
      {/* Back Link */}
      <div className="flex items-center gap-2 text-gray-500 text-sm">
        <Link href="/retailers" className="hover:text-primary flex items-center gap-1 transition-colors">
          <ArrowLeft className="h-4 w-4" /> Back to Retailers
        </Link>
        <span>/</span>
        <span className="text-gray-900 font-medium">{headerTitle}</span>
      </div>

      {!isLoading && data && !isRemoved && (isActive || isBlocked) && (
        <Card className="border-gray-200 shadow-sm bg-white">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Retailer management</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <p className="text-sm text-muted-foreground">
              {isBlocked
                ? "This retailer is blocked and cannot place new orders. Past data stays available."
                : "Block to stop new orders, or remove from your active list without deleting history."}
            </p>
            <div className="flex flex-wrap gap-2 shrink-0">
              {isActive && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1.5 border-amber-200 text-amber-800 hover:bg-amber-50"
                    disabled={blockMutation.isPending}
                    onClick={() => setBlockDialogOpen(true)}
                  >
                    <Ban className="h-4 w-4" />
                    Block retailer
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1.5 text-destructive border-red-200 hover:bg-red-50"
                    disabled={removeMutation.isPending}
                    onClick={() => setRemoveDialogOpen(true)}
                  >
                    <UserMinus className="h-4 w-4" />
                    Remove retailer
                  </Button>
                </>
              )}
              {isBlocked && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1.5 border-green-200 text-green-800 hover:bg-green-50"
                    disabled={unblockMutation.isPending}
                    onClick={() => unblockMutation.mutate()}
                  >
                    Unblock retailer
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1.5 text-destructive border-red-200 hover:bg-red-50"
                    disabled={removeMutation.isPending}
                    onClick={() => setRemoveDialogOpen(true)}
                  >
                    <UserMinus className="h-4 w-4" />
                    Remove retailer
                  </Button>
                </>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {!isLoading && data && isRemoved && (
        <Card className="border-gray-200 shadow-sm bg-gray-50/80">
          <CardContent className="py-4 text-sm text-gray-600">
            This retailer was removed from your active list. You can still review orders, ledger, and history. Recording
            payments and editing credit limit is disabled.
          </CardContent>
        </Card>
      )}

      <AlertDialog open={blockDialogOpen} onOpenChange={setBlockDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Block this retailer?</AlertDialogTitle>
            <AlertDialogDescription>
              They will not be able to place new orders. Existing orders, payments, and the ledger are unchanged.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={blockMutation.isPending}>Cancel</AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              disabled={blockMutation.isPending}
              onClick={() => blockMutation.mutate()}
            >
              {blockMutation.isPending ? "Blocking…" : "Block retailer"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={removeDialogOpen} onOpenChange={setRemoveDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove retailer from your list?</AlertDialogTitle>
            <AlertDialogDescription>
              They will disappear from your active retailer and connection lists. Historical data is kept for your
              records.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removeMutation.isPending}>Cancel</AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              disabled={removeMutation.isPending}
              onClick={() => removeMutation.mutate()}
            >
              {removeMutation.isPending ? "Removing…" : "Remove retailer"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Profile Header */}
      <Card className="border-none shadow-sm bg-white overflow-hidden">
        <div className="h-32 bg-gradient-to-r from-orange-50 to-orange-100 border-b border-orange-100" />
        <CardContent className="relative px-6 pb-6">
          <div className="flex flex-col md:flex-row md:items-end gap-6 -mt-12">
            <Avatar className="h-24 w-24 border-4 border-white shadow-md rounded-xl">
              <AvatarFallback className="bg-gray-800 text-white text-2xl font-bold rounded-xl">{initials}</AvatarFallback>
            </Avatar>
            
            <div className="flex-1 min-w-0 pb-2">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl font-bold text-gray-900">{headerTitle}</h1>
                {!isLoading && data && (
                  <Badge variant="outline" className={cn("font-medium", connectionStatusBadgeClass(connectionStatus))}>
                    {connectionStatusLabel(connectionStatus)}
                  </Badge>
                )}
                <RetailerTierBadge tier={data?.tier} />
              </div>
              <div className="flex flex-wrap items-center gap-4 text-sm text-gray-500 mt-1">
                <span className="flex items-center gap-1 text-gray-900 font-medium">
                  <MapPin className="h-4 w-4 text-gray-400" /> {locationLine}
                </span>
              </div>
            </div>

            <div className="flex gap-3 pb-2">
               <Button variant="outline" className="gap-2">
                  <Phone className="h-4 w-4" /> Call
               </Button>
               <Button className="gap-2 bg-green-600 hover:bg-green-700 text-white border-none shadow-sm">
                  <MessageCircle className="h-4 w-4" /> WhatsApp
               </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Sidebar Info */}
        <div className="space-y-6">
           {/* Credit Status Card */}
           <Card className="border-gray-200 shadow-sm bg-white">
              <CardHeader className="pb-3">
                 <CardTitle className="text-base">Credit Status</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                 <div className="p-4 bg-red-50 rounded-xl border border-red-100 text-center">
                    <p className="text-xs text-red-600 font-medium uppercase tracking-wide">Total Outstanding</p>
                    <p className="text-3xl font-display font-bold text-red-700 mt-1">
                      {isLoading ? "Loading..." : data == null ? "--" : formatAmount(Number(data?.totalOutstanding ?? 0))}
                    </p>
                    <p className="text-xs text-red-500 mt-2 font-medium flex items-center justify-center gap-1">
                        {isLoading ? "..." : data == null ? "--" : (Number(data?.overdueDays ?? 0) === 0 ? "On Time" : (
                          <><AlertTriangle className="h-3 w-3" /> {data?.overdueDays} days overdue</>
                        ))}
                    </p>
                 </div>

                 <div className="space-y-3">
                    <div className="flex justify-between text-sm">
                       <span className="text-gray-500">Credit Limit</span>
                       <span className="font-medium">{isLoading ? "..." : data == null ? "—" : (Number(data?.creditLimit ?? 0) === 0 ? "Not set" : formatAmount(Number(data.creditLimit)))}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                       <span className="text-gray-500">Credit Given</span>
                       <span className="font-medium">{isLoading ? "..." : data == null ? "—" : formatAmount(Number(data?.creditGiven ?? 0))}</span>
                    </div>
                    <div className="pt-2 space-y-2 border-t border-gray-100">
                      <Label htmlFor="creditLimitEdit" className="text-xs text-gray-500">Set credit limit (₹)</Label>
                      <div className="flex gap-2">
                        <Input
                          id="creditLimitEdit"
                          type="number"
                          min={0}
                          step={1}
                          placeholder="e.g. 50000"
                          value={creditLimitInput}
                          onChange={(e) => setCreditLimitInput(e.target.value)}
                          className="h-9"
                          disabled={isRemoved}
                        />
                        <Button
                          type="button"
                          size="sm"
                          className="shrink-0"
                          disabled={saveCreditMutation.isPending || !retailerId || isRemoved}
                          onClick={() => saveCreditMutation.mutate()}
                        >
                          {saveCreditMutation.isPending ? "Saving…" : "Save"}
                        </Button>
                      </div>
                      {saveCreditMutation.isError && (
                        <p className="text-xs text-red-600">{(saveCreditMutation.error as Error)?.message || "Save failed"}</p>
                      )}
                    </div>

                    {/* GST Number */}
                    <div className="pt-2 space-y-2 border-t border-gray-100">
                      <Label className="text-xs text-gray-500">GST Number (for invoices)</Label>
                      <div className="flex gap-2">
                        <Input
                          type="text"
                          placeholder="e.g. 29ABCDE1234F1Z5"
                          value={gstNumberInput}
                          onChange={(e) => setGstNumberInput(e.target.value.toUpperCase())}
                          className="h-9 font-mono text-sm"
                          maxLength={15}
                          disabled={isRemoved}
                        />
                        <Button
                          type="button"
                          size="sm"
                          className="shrink-0"
                          disabled={saveGstMutation.isPending || !retailerId || isRemoved}
                          onClick={() => saveGstMutation.mutate()}
                        >
                          {saveGstMutation.isPending ? "Saving…" : "Save"}
                        </Button>
                      </div>
                    </div>
                 </div>
                 
                 <Button
                   onClick={() => setAddPaymentOpen(true)}
                   disabled={isRemoved}
                   className="w-full bg-primary hover:bg-primary/90 text-white shadow-sm disabled:opacity-60"
                 >
                   Record Payment
                 </Button>
              </CardContent>
           </Card>

           {/* Owner Details */}
           <Card className="border-gray-200 shadow-sm bg-white">
              <CardHeader className="pb-3">
                 <CardTitle className="text-base">Owner Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                 <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-gray-100 flex items-center justify-center">
                       <span className="font-bold text-gray-500">
                         {initials}
                       </span>
                    </div>
                    <div>
                       <p className="font-medium text-gray-900">{isLoading ? "…" : ownerDisplayName}</p>
                       <p className="text-xs text-gray-500">Proprietor</p>
                    </div>
                 </div>
                 <Separator />
                 <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2 text-gray-600">
                       <Phone className="h-4 w-4 text-gray-400 shrink-0" /> {phoneDisplay}
                    </div>
                    <div className="flex items-start gap-2 text-gray-600">
                       <MapPin className="h-4 w-4 text-gray-400 shrink-0 mt-0.5" />
                       <span className="break-words">{addressDisplay}</span>
                    </div>
                 </div>
              </CardContent>
           </Card>

           {/* WhatsApp Notification Settings */}
           <Card className="border-gray-200 shadow-sm bg-white">
              <CardHeader className="pb-3">
                 <div className="flex items-center gap-2">
                    <Bell className="h-4 w-4 text-green-600" />
                    <CardTitle className="text-base">WhatsApp Notifications</CardTitle>
                 </div>
                 <p className="text-xs text-gray-400 mt-1">Controls when this retailer gets payment reminders via WhatsApp.</p>
              </CardHeader>
              <CardContent className="space-y-5">

                 {/* Payment Reminder */}
                 <div className="space-y-3">
                    <div className="flex items-center justify-between">
                       <div>
                          <p className="text-sm font-medium text-gray-900">Payment Reminder</p>
                          <p className="text-xs text-gray-500">Remind before credit due date</p>
                       </div>
                       <Switch
                          checked={notifSettings.paymentReminderEnabled}
                          onCheckedChange={(v) => setNotifSettings(s => ({ ...s, paymentReminderEnabled: v }))}
                       />
                    </div>
                    {notifSettings.paymentReminderEnabled && (
                       <div className="flex items-center gap-3 pl-1">
                          <Label className="text-xs text-gray-500 whitespace-nowrap">Send</Label>
                          <Input
                             type="number"
                             min={1} max={14}
                             value={notifSettings.paymentReminderDaysBefore}
                             onChange={(e) => setNotifSettings(s => ({ ...s, paymentReminderDaysBefore: Math.max(1, Math.min(14, Number(e.target.value))) }))}
                             className="h-8 w-16 text-sm text-center"
                          />
                          <Label className="text-xs text-gray-500 whitespace-nowrap">days before due date</Label>
                       </div>
                    )}
                 </div>

                 <Separator />

                 {/* Overdue Alert */}
                 <div className="space-y-3">
                    <div className="flex items-center justify-between">
                       <div>
                          <p className="text-sm font-medium text-gray-900">Overdue Alert</p>
                          <p className="text-xs text-gray-500">Alert after payment is overdue</p>
                       </div>
                       <Switch
                          checked={notifSettings.overdueAlertEnabled}
                          onCheckedChange={(v) => setNotifSettings(s => ({ ...s, overdueAlertEnabled: v }))}
                       />
                    </div>
                    {notifSettings.overdueAlertEnabled && (
                       <div className="flex items-center gap-3 pl-1">
                          <Label className="text-xs text-gray-500 whitespace-nowrap">Send</Label>
                          <Input
                             type="number"
                             min={0} max={7}
                             value={notifSettings.overdueAlertDaysAfter}
                             onChange={(e) => setNotifSettings(s => ({ ...s, overdueAlertDaysAfter: Math.max(0, Math.min(7, Number(e.target.value))) }))}
                             className="h-8 w-16 text-sm text-center"
                          />
                          <Label className="text-xs text-gray-500 whitespace-nowrap">
                             {notifSettings.overdueAlertDaysAfter === 0 ? "days after (on due date)" : "days after due date"}
                          </Label>
                       </div>
                    )}
                 </div>

                 <div className="flex gap-2 pt-1">
                    <Button
                       size="sm"
                       variant="outline"
                       className="flex-1 border-green-200 text-green-700 hover:bg-green-50 gap-1.5"
                       disabled={sendingReminder}
                       onClick={async () => {
                         setSendingReminder(true);
                         try {
                           await api.post(`/wholesaler/retailers/${retailerId}/request-payment-whatsapp`, {
                             outstandingAmount: Number(data?.totalOutstanding ?? 0),
                           });
                           toast({ title: "Reminder sent", description: "WhatsApp message sent to retailer.", className: "bg-green-50 border-green-200 text-green-800" });
                         } catch (err: any) {
                           toast({ title: "Could not send", description: err?.response?.data?.message || err?.message, variant: "destructive" });
                         } finally {
                           setSendingReminder(false);
                         }
                       }}
                    >
                       <Bell className="h-3.5 w-3.5" />
                       {sendingReminder ? "Sending…" : "Send Reminder Now"}
                    </Button>
                    <Button
                       size="sm"
                       className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                       disabled={saveNotifMutation.isPending}
                       onClick={() => saveNotifMutation.mutate()}
                    >
                       {saveNotifMutation.isPending ? "Saving…" : "Save Settings"}
                    </Button>
                 </div>
              </CardContent>
           </Card>
        </div>

        {/* Main Content Tabs */}
        <div className="lg:col-span-2">
           <Tabs defaultValue="orders" className="w-full">
              <TabsList className="w-full justify-start bg-transparent border-b border-gray-200 rounded-none h-12 p-0 mb-6">
                 <TabsTrigger value="orders" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:text-primary data-[state=active]:bg-transparent h-12 px-6 font-medium">Orders</TabsTrigger>
                 <TabsTrigger value="ledger" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:text-primary data-[state=active]:bg-transparent h-12 px-6 font-medium">Ledger</TabsTrigger>
                 <TabsTrigger value="insights" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:text-primary data-[state=active]:bg-transparent h-12 px-6 font-medium">Insights</TabsTrigger>
              </TabsList>
              
              <TabsContent value="orders" className="mt-0 space-y-3">
                 {retailerOrdersLoading ? (
                   <Card className="bg-white border-gray-200 shadow-sm">
                     <CardContent className="p-8 text-center">
                       <p className="text-gray-500 text-sm">Loading orders…</p>
                     </CardContent>
                   </Card>
                 ) : retailerOrders.length === 0 ? (
                   <Card className="bg-white border-gray-200 shadow-sm">
                     <CardContent className="p-8 text-center">
                       <Package className="h-12 w-12 text-gray-200 mx-auto mb-3" />
                       <p className="text-gray-500 text-sm">No orders for this retailer.</p>
                     </CardContent>
                   </Card>
                 ) : (
                   <>
                   <div className="flex flex-col gap-2">
                 {retailerOrders.map((order: OrderListItem) => {
                    const StatusIcon = orderStatusIcon(order.status);
                    return (
                    <Link key={order.id} href={`/orders/${order.id}`}>
                    <Card className="bg-white border-gray-200 shadow-sm hover:shadow-md transition-all cursor-pointer">
                       <CardContent className="p-4 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-4 min-w-0">
                             <div className="h-10 w-10 shrink-0 rounded-full bg-blue-50 flex items-center justify-center text-blue-600">
                                <Package className="h-5 w-5" />
                             </div>
                             <div className="min-w-0">
                                <p className="font-bold text-gray-900 truncate">{order.orderNumber ? `Order #${order.orderNumber}` : `Order #${order.id}`}</p>
                                <p className="text-xs text-gray-500">{order.date ? order.date : ""}{order.date ? " • " : ""}{order.items ?? 0} Items</p>
                             </div>
                          </div>
                          <div className="text-right shrink-0 flex flex-col items-end gap-1.5">
                             <p className="font-bold text-gray-900 tabular-nums">{formatAmount(order.amount ?? 0)}</p>
                             <div className={cn(
                               "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                               wholesalerOrderUiStatusPillClass(order.status)
                             )}>
                               <StatusIcon className="h-3 w-3 shrink-0" />
                               {order.status}
                             </div>
                             {(() => {
                               const isTerminal = order.status === "Cancelled" || order.status === "Rejected" || order.status === "Pending";
                               if (isTerminal) return null;
                               const unpaid = Number(order.unpaidAmount ?? 0);
                               if (unpaid > 0) return (
                                 <span className="text-[10px] font-semibold text-orange-700 bg-orange-50 border border-orange-200 px-2 py-0.5 rounded-full tabular-nums">
                                   Balance: {formatAmount(unpaid)}
                                 </span>
                               );
                               return (
                                 <span className="text-[10px] font-semibold text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded-full">
                                   Paid ✓
                                 </span>
                               );
                             })()}
                          </div>
                       </CardContent>
                    </Card>
                    </Link>
                 );})}
                   </div>
                   {retailerOrdersHasMore && (
                     <div className="flex justify-center pt-1">
                       <Button
                         type="button"
                         variant="ghost"
                         size="sm"
                         className="text-gray-500 hover:text-gray-900"
                         disabled={retailerOrdersLoadingMore}
                         onClick={() => void loadRetailerOrders({ reset: false })}
                       >
                         {retailerOrdersLoadingMore ? "Loading…" : "Load more orders"}
                       </Button>
                     </div>
                   )}
                   </>
                 )}
              </TabsContent>
              
              <TabsContent value="ledger" className="mt-0">
                 {statementLoading ? (
                   <Card className="bg-white border-gray-200 shadow-sm">
                     <CardContent className="p-8 text-center">
                       <p className="text-gray-500 text-sm">Loading statement...</p>
                     </CardContent>
                   </Card>
                 ) : !statement?.ledger?.length ? (
                   <Card className="bg-white border-gray-200 shadow-sm">
                     <CardContent className="p-8 text-center">
                       <FileText className="h-12 w-12 text-gray-200 mx-auto mb-3" />
                       <h3 className="text-lg font-medium text-gray-900">Ledger View</h3>
                       <p className="text-gray-500 text-sm">No transactions yet with this retailer.</p>
                     </CardContent>
                   </Card>
                 ) : (() => {
                   const sorted = [...statement.ledger].sort((a: any, b: any) => {
                     const da = (parseApiDate(a.paymentDate || a.orderDate || a.date) ?? new Date(0)).getTime();
                     const db = (parseApiDate(b.paymentDate || b.orderDate || b.date) ?? new Date(0)).getTime();
                     return db - da;
                   });

                   type RowItem =
                     | { kind: 'single'; idx: number }
                     | { kind: 'grouped'; debitIdx: number; creditIdxs: number[] };

                   const handled = new Set<number>();
                   const rows: RowItem[] = [];

                   sorted.forEach((entry: any, i: number) => {
                     if (handled.has(i)) return;
                     const isDebit = (entry.type || "").toUpperCase() === "DEBIT";
                     if (!isDebit) {
                       rows.push({ kind: 'single', idx: i });
                       handled.add(i);
                       return;
                     }
                     const orderRef = entry.orderNumber || entry.orderId;
                     if (!orderRef) {
                       rows.push({ kind: 'single', idx: i });
                       handled.add(i);
                       return;
                     }
                     const debitDateFmt = formatDate(entry.paymentDate || entry.orderDate || entry.date || "");
                     const sameDateCreditIdxs: number[] = [];
                     sorted.forEach((other: any, j: number) => {
                       if (j === i || handled.has(j)) return;
                       if ((other.type || "").toUpperCase() !== "CREDIT") return;
                       if ((other.orderNumber || other.orderId) !== orderRef) return;
                       const otherDateFmt = formatDate(other.paymentDate || other.orderDate || other.date || "");
                       if (otherDateFmt === debitDateFmt) sameDateCreditIdxs.push(j);
                     });
                     if (sameDateCreditIdxs.length > 0) {
                       rows.push({ kind: 'grouped', debitIdx: i, creditIdxs: sameDateCreditIdxs });
                       handled.add(i);
                       sameDateCreditIdxs.forEach(j => handled.add(j));
                     } else {
                       rows.push({ kind: 'single', idx: i });
                       handled.add(i);
                     }
                   });

                   return (
                     <Card className="bg-white border-gray-200 shadow-sm overflow-hidden">
                       <div className="hidden sm:grid grid-cols-[1fr_110px_110px] px-5 py-2.5 bg-gray-50 border-b border-gray-100 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                         <span>Transaction</span>
                         <span className="text-right">Amount</span>
                         <span className="text-right">Balance</span>
                       </div>
                       <div className="divide-y divide-gray-100">
                         {rows.map((row, rowIdx) => {
                           if (row.kind === 'single') {
                             const line = sorted[row.idx];
                             const isDebit = (line.type || "").toUpperCase() === "DEBIT";
                             const orderRef = line.orderNumber || line.orderId;
                             const dateLabel = formatDate(line.paymentDate || line.orderDate || line.date || "");
                             const method = line.paymentMethod || "";
                             const amount = Number(line.amount ?? 0);
                             const balance = Number(line.runningBalance ?? 0);
                             return (
                               <div key={rowIdx} className="grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_110px_110px] gap-x-4 px-5 py-3.5 items-center hover:bg-gray-50/60 transition-colors">
                                 <div className="flex items-center gap-3 min-w-0">
                                   <div className={cn("h-9 w-9 shrink-0 rounded-full flex items-center justify-center", isDebit ? "bg-orange-50" : "bg-green-50")}>
                                     {isDebit ? <Package className="h-4 w-4 text-orange-600" /> : <Banknote className="h-4 w-4 text-green-600" />}
                                   </div>
                                   <div className="min-w-0">
                                     <p className="text-sm font-semibold text-gray-900">{isDebit ? "Goods Supplied" : "Payment Received"}</p>
                                     <p className="text-xs text-gray-500">
                                       {orderRef && <span>Order #{orderRef}</span>}
                                       {method && <span> · {method}</span>}
                                       {dateLabel && <span> · {dateLabel}</span>}
                                     </p>
                                   </div>
                                 </div>
                                 <p className={cn("text-sm font-bold text-right tabular-nums", isDebit ? "text-red-600" : "text-green-600")}>
                                   {isDebit ? "+" : "−"}{formatAmount(amount)}
                                 </p>
                                 <p className="hidden sm:block text-sm font-medium text-gray-700 text-right tabular-nums">
                                   ₹{balance.toLocaleString("en-IN")}
                                 </p>
                               </div>
                             );
                           }

                           const debit = sorted[row.debitIdx];
                           const credits = row.creditIdxs.map((j: number) => sorted[j]);
                           const orderRef = debit.orderNumber || debit.orderId;
                           const dateLabel = formatDate(debit.paymentDate || debit.orderDate || debit.date || "");
                           const creditTotal = credits.reduce((sum: number, c: any) => sum + Number(c.amount ?? 0), 0);
                           const debitAmount = Number(debit.amount ?? 0);
                           const fullBill = debitAmount + creditTotal;
                           const balance = Number(debit.runningBalance ?? 0);
                           const methods = [...new Set(credits.map((c: any) => c.paymentMethod).filter(Boolean))].join(", ");
                           return (
                             <div key={rowIdx} className="px-5 py-3.5 space-y-2">
                               <div className="flex items-center gap-2">
                                 <Package className="h-4 w-4 text-orange-600 shrink-0" />
                                 <span className="text-sm font-semibold text-gray-900">Goods Supplied</span>
                                 <span className="text-xs text-gray-400">· Order #{orderRef} · {dateLabel}</span>
                               </div>
                               <div className="ml-7 rounded-lg border border-gray-100 overflow-hidden">
                                 <div className="flex items-center justify-between px-4 py-2.5 text-sm bg-white">
                                   <span className="text-gray-600">Full bill</span>
                                   <span className="font-medium text-gray-900 tabular-nums">{formatAmount(fullBill)}</span>
                                 </div>
                                 <div className="flex items-center justify-between px-4 py-2.5 text-sm bg-white border-t border-gray-100">
                                   <span className="text-green-700">Paid at acceptance{methods ? ` (${methods})` : ""}</span>
                                   <span className="font-medium text-green-700 tabular-nums">−{formatAmount(creditTotal)}</span>
                                 </div>
                                 <div className="flex items-center justify-between px-4 py-2.5 text-sm font-semibold bg-orange-50/60 border-t border-orange-100">
                                   <span className="text-orange-800">Remaining on credit</span>
                                   <div className="flex items-center gap-8">
                                     <span className="text-red-600 tabular-nums">+{formatAmount(debitAmount)}</span>
                                     <span className="text-gray-700 tabular-nums w-[90px] text-right">₹{balance.toLocaleString("en-IN")}</span>
                                   </div>
                                 </div>
                               </div>
                             </div>
                           );
                         })}
                       </div>
                     </Card>
                   );
                 })()}
              </TabsContent>

              <TabsContent value="insights" className="mt-0">
                 <Card className="bg-white border-gray-200 shadow-sm">
                    <CardContent className="p-8 text-center">
                       <TrendingUp className="h-12 w-12 text-gray-200 mx-auto mb-3" />
                       <h3 className="text-lg font-medium text-gray-900">Retailer Insights</h3>
                       <p className="text-gray-500 text-sm">Purchase patterns and product preferences.</p>
                    </CardContent>
                 </Card>
              </TabsContent>
           </Tabs>
        </div>
      </div>

      <AddPaymentModal open={addPaymentOpen} onClose={() => setAddPaymentOpen(false)} initialRetailerId={retailerId || undefined} />
    </div>
  );
}
