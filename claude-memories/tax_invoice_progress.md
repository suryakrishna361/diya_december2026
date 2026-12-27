---
name: tax-invoice-progress
description: "Tax invoice infrastructure built Dec 17 2026 — what works, what's missing, key file locations"
metadata:
  node_type: memory
  type: project
  originSessionId: 34294d20-e71b-4a49-9865-64c1a2945645
  modified: 2026-12-20T10:52:50.410Z
---

**Why:** Wholesalers need to print GST tax invoices for retailers. This is a legal requirement for B2B transactions in India.

**How to apply:** When user asks about invoices or tax invoice printing, start from this status.

---

## What's built (Dec 17 2026)

### Backend

**`InvoicePreviewDTO`** (`dto/invoice/InvoicePreviewDTO.java`) — now includes:
- Seller: `wholesalerName`, `wholesalerGstin`, `wholesalerAddress`, `wholesalerState`
- Buyer: `retailerName`, `retailerGstin`, `retailerAddress`, `retailerState`, `retailerPhone`
- `gstinMissing` flag — true when wholesaler GSTIN is blank
- Line items with: `productName`, `hsnCode`, `quantitySellingUnit`, `sellingUnit`, `rate`, `taxableValue`, `cgst`, `sgst`, `lineTotal`

**`InvoiceService.getInvoicePreview()`** — populates all fields above. HSN/GST read from current product at preview time (not snapshotted). `sellingUnit` falls back to `product.unit` (PCS etc.) if no conversion unit set.

**`RetailerCreditSummaryDTO`** — added `gstNumber` field, populated in `KhatabookService`.

**`WholesalerRetailerController`** — added `PATCH /api/wholesaler/retailers/{retailerId}/gst-number` endpoint.

### Frontend Dashboard

**`invoice-preview.tsx`** — full GST tax invoice layout:
- Seller block (top right): business name, GSTIN, address
- Buyer block: retailer name, GSTIN, address, phone
- Line items table with HSN, qty+unit, rate, taxable, CGST, SGST, total
- **Print button** (`window.print()`) — only shown when GSTIN is set
- **GSTIN missing warning** — orange banner, links to Settings
- Navbar/warning have `print:hidden`; invoice card has `invoice-print-root` class

**`index.css`** — `@media print` added: hides `#root > *`, shows `.invoice-print-root`, A4 page size, removes shadows/backgrounds.

**`retailer-profile.tsx`** — GST Number field added (editable inline, saves via PATCH).

**`retailerCredit.ts`** service — added `gstNumber` to `RetailerCreditSummary` interface + `patchRetailerGstNumber()` function.

### Where GSTIN is entered

- **Wholesaler GSTIN**: Settings page → Business Info tab (already existed, field at line ~491)
- **Retailer GSTIN**: Retailer profile page → account tab → "GST Number" field (new)

---

## How invoice generation works

1. Wholesaler accepts an order
2. From order detail page, clicks "Generate Invoice"
3. `InvoiceService.finalizeInvoice()` creates `Invoice` + `InvoiceItem` records
4. Each `InvoiceItem` stores: product ref, qty, rate, taxableValue, cgst, sgst, lineTotal
5. GST calculated from `product.getGstRate()` at finalization time
6. Navigate to `/invoices/{invoiceId}` → shows full tax invoice layout
7. Click Print → browser print dialog, only invoice renders

---

## Known gaps / what's NOT done

| Gap | Impact | Notes |
|---|---|---|
| HSN + GST not snapshotted in `OrderItem` | N/A | Fixed Dec 20: `hsnCodeSnapshot`, `gstRateSnapshot`, `productNameSnapshot`, `sellingUnitSnapshot` added to `InvoiceItem`. V8 migration. |
| `InvoiceItem` has no productName snapshot | Fixed | See above. |
| Place of supply / IGST logic | Low | Always uses CGST+SGST (intra-state). No inter-state IGST. |
| PDF download | Low | Only browser print for now |
| Retailer can't see invoices in Flutter app | Low | Wholesaler-only flow for now |

---

## Entity reference

- `Wholesaler.gstin` ✅ already existed
- `Wholesaler.address`, `.state` ✅ already existed
- `Retailer.gstNumber` ✅ already existed (column: `gst_number`)
- `Retailer.address`, `.state` ✅ already existed
- `Invoice` entity: invoiceNumber, invoiceDate, retailer, order, totals, tallyExported
- `InvoiceItem` entity: product, quantitySellingUnit, quantityBaseUnit, rate, taxableValue, cgst, sgst, lineTotal

[[tally-sync-progress]]
