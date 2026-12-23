import api from "@/lib/axios";

export interface InvoicePreviewItem {
  productName: string;
  hsnCode: string;
  quantitySellingUnit: number;
  sellingUnit: string;
  rate: number;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  lineTotal: number;
}

export interface InvoicePreview {
  invoiceNumber: string;
  invoiceDate: string;
  wholesalerName?: string;
  wholesalerGstin?: string;
  wholesalerAddress?: string;
  wholesalerState?: string;
  retailerName: string;
  retailerGstin?: string;
  retailerAddress?: string;
  retailerState?: string;
  retailerPhone?: string;
  gstinMissing?: boolean;
  items: InvoicePreviewItem[];
  totalTaxable: number;
  totalCgst: number;
  totalSgst: number;
  totalIgst: number;
  grandTotal: number;
  isInterState?: boolean;
  tallyExported?: boolean;
}

/**
 * Get read-only invoice preview for verification.
 * Backend: GET /api/invoices/{invoiceId}
 */
export async function getInvoicePreview(invoiceId: string): Promise<InvoicePreview> {
  const res = await api.get<InvoicePreview>(`/invoices/${invoiceId}`);
  return res.data;
}

export interface InvoiceFinalizeResponse {
  invoiceId: string;
  invoiceNumber?: string;
  grandTotal?: number;
}

/**
 * Finalize invoice for a delivered order.
 * Backend: POST /api/invoices/{orderId}/finalize
 */
export async function finalizeInvoice(orderId: string): Promise<InvoiceFinalizeResponse> {
  const res = await api.post<InvoiceFinalizeResponse>(`/invoices/${orderId}/finalize`);
  return res.data;
}

/**
 * Export invoice to Tally as sales voucher.
 * Backend: POST /api/invoices/{invoiceId}/export-tally
 */
export async function exportToTally(invoiceId: string): Promise<void> {
  await api.post(`/invoices/${invoiceId}/export-tally`);
}

/**
 * Download GSTR-1 Excel report for a given month/year.
 * Backend: GET /api/invoices/gstr1/download?month=12&year=2026
 */
export async function downloadGstr1(month: number, year: number): Promise<void> {
  const res = await api.get("/invoices/gstr1/download", {
    params: { month, year },
    responseType: "blob",
  });
  const url = window.URL.createObjectURL(new Blob([res.data]));
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", `GSTR1-${year}-${String(month).padStart(2, "0")}.xlsx`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}
