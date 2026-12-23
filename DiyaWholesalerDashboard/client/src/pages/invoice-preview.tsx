import { useRoute, Link, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, AlertTriangle, Send, Printer, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { getInvoicePreview, exportToTally } from "@/services/invoice";

function formatDate(dateString: string | null): string {
  if (!dateString) return "";
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return dateString;
  }
}

function formatAmount(amount: number | null | undefined): string {
  if (amount === null || amount === undefined) return "₹0.00";
  return `₹${Number(amount).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const INDIA_STATE_CODES: Record<string, string> = {
  "andaman and nicobar islands": "35",
  "andhra pradesh": "37",
  "arunachal pradesh": "12",
  "assam": "18",
  "bihar": "10",
  "chandigarh": "04",
  "chhattisgarh": "22",
  "dadra and nagar haveli": "26",
  "daman and diu": "25",
  "delhi": "07",
  "goa": "30",
  "gujarat": "24",
  "haryana": "06",
  "himachal pradesh": "02",
  "jammu and kashmir": "01",
  "jharkhand": "20",
  "karnataka": "29",
  "kerala": "32",
  "ladakh": "38",
  "lakshadweep": "31",
  "madhya pradesh": "23",
  "maharashtra": "27",
  "manipur": "14",
  "meghalaya": "17",
  "mizoram": "15",
  "nagaland": "13",
  "odisha": "21",
  "puducherry": "34",
  "punjab": "03",
  "rajasthan": "08",
  "sikkim": "11",
  "tamil nadu": "33",
  "telangana": "36",
  "tripura": "16",
  "uttar pradesh": "09",
  "uttarakhand": "05",
  "west bengal": "19",
};

function formatStateWithCode(stateName: string | null | undefined): string {
  if (!stateName) return "";
  const code = INDIA_STATE_CODES[stateName.trim().toLowerCase()];
  return code ? `${code} - ${stateName}` : stateName;
}

export default function InvoicePreviewPage() {
  const [match, params] = useRoute("/invoices/:invoiceId");
  const invoiceId = params?.invoiceId ?? "";
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();

  const { data: invoice, isLoading, error } = useQuery({
    queryKey: ["invoice-preview", invoiceId],
    queryFn: () => getInvoicePreview(invoiceId),
    enabled: !!invoiceId,
  });

  const exportTallyMutation = useMutation({
    mutationFn: () => exportToTally(invoiceId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoice-preview", invoiceId] });
      toast({
        title: "Invoice successfully posted to Tally",
        description: "The voucher has been exported.",
        className: "bg-green-50 border-green-200 text-green-800",
      });
    },
    onError: (e: any) => {
      toast({
        title: "Failed to export to Tally",
        description: e?.response?.data?.message || e?.message || "An error occurred",
        variant: "destructive",
      });
    },
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 p-6 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-2xl mx-auto flex flex-col items-center justify-center py-12">
          <AlertTriangle className="h-12 w-12 text-red-500 mb-4" />
          <h3 className="text-lg font-semibold text-gray-900">Invoice not found</h3>
          <p className="text-gray-500 text-sm mt-1">
            {(error as any)?.response?.status === 404
              ? "This invoice does not exist or you don't have access to it."
              : (error as any)?.message ?? "Failed to load invoice"}
          </p>
          <Link href="/orders">
            <Button variant="outline" className="mt-4">Back to Orders</Button>
          </Link>
        </div>
      </div>
    );
  }

  const items = invoice.items ?? [];
  const interState = !!invoice.isInterState;

  return (
    <div className="invoice-print-root min-h-screen bg-gray-50 p-6">
      <div className="max-w-4xl mx-auto space-y-4">

        {/* Nav */}
        <div className="flex items-center justify-between print:hidden">
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Link href="/orders" className="hover:text-primary flex items-center gap-1 transition-colors">
              <ArrowLeft className="h-4 w-4" /> Back to Orders
            </Link>
            <span>/</span>
            <span className="text-gray-900 font-medium">Invoice {invoice.invoiceNumber}</span>
          </div>
          <div className="flex items-center gap-2">
            {invoice.tallyExported ? (
              <Button variant="outline" disabled size="sm" className="gap-2">
                Exported to Tally
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                className="gap-2"
                onClick={() => exportTallyMutation.mutate()}
                disabled={exportTallyMutation.isPending}
              >
                <Send className="h-4 w-4" />
                {exportTallyMutation.isPending ? "Posting…" : "Send to Tally"}
              </Button>
            )}
            {invoice.gstinMissing ? (
              <Button
                size="sm"
                variant="outline"
                className="gap-2 border-amber-300 text-amber-700 hover:bg-amber-50"
                onClick={() => setLocation("/settings")}
              >
                <Settings className="h-4 w-4" />
                Add GSTIN to Print
              </Button>
            ) : (
              <Button
                size="sm"
                className="gap-2 bg-primary hover:bg-primary/90 text-white"
                onClick={() => window.print()}
              >
                <Printer className="h-4 w-4" />
                Print Invoice
              </Button>
            )}
          </div>
        </div>

        {/* GSTIN missing warning */}
        {invoice.gstinMissing && (
          <div className="print:hidden flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-sm text-amber-800">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              Your business GSTIN is missing. Go to{" "}
              <button onClick={() => setLocation("/settings")} className="underline font-semibold">
                Settings → Business Info
              </button>{" "}
              to add it before printing a tax invoice.
            </span>
          </div>
        )}

        {/* Invoice card — this is what prints */}
        <Card className="bg-white border-gray-200 shadow-sm overflow-hidden">
          <CardContent className="p-0">

            {/* Invoice header */}
            <div className="border-b border-gray-200 px-6 py-5">
              <div className="flex items-start justify-between">
                <div>
                  <h1 className="text-2xl font-bold text-gray-900">TAX INVOICE</h1>
                  <p className="text-sm text-gray-500 mt-1">Invoice No: <span className="font-semibold text-gray-900">{invoice.invoiceNumber}</span></p>
                  <p className="text-sm text-gray-500">Date: <span className="font-semibold text-gray-900">{formatDate(invoice.invoiceDate)}</span></p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-gray-900">{invoice.wholesalerName}</p>
                  {invoice.wholesalerGstin && (
                    <p className="text-sm text-gray-600">GSTIN: {invoice.wholesalerGstin}</p>
                  )}
                  {invoice.wholesalerAddress && (
                    <p className="text-xs text-gray-500 max-w-[220px]">{invoice.wholesalerAddress}{invoice.wholesalerState ? `, ${formatStateWithCode(invoice.wholesalerState)}` : ""}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Bill To */}
            <div className="border-b border-gray-200 px-6 py-4 bg-gray-50">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Bill To</p>
              <p className="font-semibold text-gray-900">{invoice.retailerName}</p>
              {invoice.retailerGstin && (
                <p className="text-sm text-gray-600">GSTIN: {invoice.retailerGstin}</p>
              )}
              {invoice.retailerAddress && (
                <p className="text-xs text-gray-500">{invoice.retailerAddress}{invoice.retailerState ? `, ${formatStateWithCode(invoice.retailerState)}` : ""}</p>
              )}
              {invoice.retailerPhone && (
                <p className="text-xs text-gray-500">Ph: {invoice.retailerPhone}</p>
              )}
            </div>

            {/* Place of supply + Reverse charge */}
            <div className="border-b border-gray-200 px-6 py-3 flex flex-wrap gap-x-10 gap-y-1">
              <p className="text-xs text-gray-600">
                <span className="font-semibold">Place of Supply: </span>
                {formatStateWithCode(invoice.retailerState || invoice.wholesalerState) || "—"}
              </p>
              <p className="text-xs text-gray-600">
                <span className="font-semibold">Reverse Charge: </span>No
              </p>
            </div>

            {/* Line items table */}
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent bg-gray-50">
                    <TableHead className="w-[30%]">Item</TableHead>
                    <TableHead className="text-center w-[10%]">Qty</TableHead>
                    <TableHead className="text-right w-[12%]">Rate</TableHead>
                    <TableHead className="text-right w-[13%]">Taxable</TableHead>
                    {interState ? (
                      <TableHead className="text-right w-[20%]">IGST</TableHead>
                    ) : (
                      <>
                        <TableHead className="text-right w-[10%]">CGST</TableHead>
                        <TableHead className="text-right w-[10%]">SGST</TableHead>
                      </>
                    )}
                    <TableHead className="text-right w-[15%]">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.length > 0 ? (
                    items.map((row, index) => (
                      <TableRow key={index}>
                        <TableCell>
                          <div className="font-medium text-gray-900">{row.productName}</div>
                          {row.hsnCode && (
                            <div className="text-xs text-gray-500">HSN: {row.hsnCode}</div>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          {Number(row.quantitySellingUnit)}{row.sellingUnit ? ` ${row.sellingUnit}` : ""}
                        </TableCell>
                        <TableCell className="text-right">{formatAmount(row.rate)}</TableCell>
                        <TableCell className="text-right">{formatAmount(row.taxableValue)}</TableCell>
                        {interState ? (
                          <TableCell className="text-right">{formatAmount(row.igst)}</TableCell>
                        ) : (
                          <>
                            <TableCell className="text-right">{formatAmount(row.cgst)}</TableCell>
                            <TableCell className="text-right">{formatAmount(row.sgst)}</TableCell>
                          </>
                        )}
                        <TableCell className="text-right font-medium">{formatAmount(row.lineTotal)}</TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center text-gray-500 py-8">
                        No line items
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Totals */}
            <div className="border-t border-gray-200 px-6 py-4">
              <div className="flex flex-col items-end gap-2 max-w-xs ml-auto">
                <div className="flex justify-between w-full text-sm">
                  <span className="text-gray-600">Taxable Total</span>
                  <span className="font-medium">{formatAmount(invoice.totalTaxable)}</span>
                </div>
                {interState ? (
                  <div className="flex justify-between w-full text-sm">
                    <span className="text-gray-600">IGST</span>
                    <span className="font-medium">{formatAmount(invoice.totalIgst)}</span>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between w-full text-sm">
                      <span className="text-gray-600">CGST</span>
                      <span className="font-medium">{formatAmount(invoice.totalCgst)}</span>
                    </div>
                    <div className="flex justify-between w-full text-sm">
                      <span className="text-gray-600">SGST</span>
                      <span className="font-medium">{formatAmount(invoice.totalSgst)}</span>
                    </div>
                  </>
                )}
                <div className="flex justify-between w-full text-base font-bold pt-2 border-t border-gray-200 mt-1">
                  <span>Grand Total</span>
                  <span>{formatAmount(invoice.grandTotal)}</span>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="border-t border-gray-200 px-6 py-3 bg-gray-50 text-center">
              <p className="text-xs text-gray-400">This is a computer-generated invoice. No signature required.</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
