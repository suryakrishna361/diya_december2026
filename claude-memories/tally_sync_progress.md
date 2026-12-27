---
name: tally-sync-progress
description: "Tally sync implementation status — what's built, XML quirks discovered, critical arch issue"
metadata:
  node_type: memory
  type: project
  originSessionId: 34294d20-e71b-4a49-9865-64c1a2945645
  modified: 2026-12-20T11:46:20.391Z
---

Full Tally sync vision is in `docs/PROJECT_TALLY_SYNC.md`. 11 features across 5 phases.

**Why:** Ramesh (wholesaler) spends 2-4 hours/day re-typing DIYA orders into Tally. This eliminates double work.

**How to apply:** When user asks about Tally features, start from this status. Don't re-implement what's already built.

---

## What's built (as of Dec 17 2026)

### Phase 0 + 1 — Foundation + Product Import (built Dec 13)
- `TallyGatewayService` — HTTP bridge to Tally port 9000
- `TallyLedgerService` — creates party/sales/tax ledgers in Tally
- `TallyVoucherExportService` — builds and sends sales voucher XML to Tally
- `TallyImportService` — preview() and importProducts()
- Dashboard `/tally-import` page — 3-step preview → confirm → result flow
- Settings → Tally tab has connection test + "Import Products →" button

### Dec 17 2026 — Major XML parsing fixes

**Problem found:** TallyPrime's XML contains `&#4;` (XML 1.0 illegal control character) in `<STATENAME>` and `<GSTRATEVALUATIONTYPE>` tags. This caused the entire XML parse to fail silently — `parseXml()` returned null → empty product list → "0 stock items" error.

**Fix:** Sanitize XML before parsing:
```java
String sanitized = xml.replaceAll("&#([0-8]|1[12]|1[4-9]|2[0-9]|3[01]);", "");
```
This strips decimal XML entity refs for illegal control characters (not actual chars — the string contains literal `&#4;` text).

**HSN code fix:** HSN is NOT in `GSTDETAILS.LIST.HSNCODE` (always empty). Real HSN is in `HSNDETAILS.LIST.HSNCODE`. Fixed with `firstTextInChild(el, "HSNDETAILS.LIST", "HSNCODE")`.

**GST rate fix:** GST rate is in `RATEDETAILS.LIST` where `GSTRATEDUTYHEAD = "IGST"`. Fixed with `extractIgstRate(el)` which iterates `RATEDETAILS.LIST` elements.

**TDL FETCH for GSTDetails and HSNDetails:** Adding these to FETCH works now that XML is sanitized:
```xml
<FETCH>Name, Parent, BaseUnits, ClosingBalance, ClosingRate, GSTDetails, HSNDetails</FETCH>
```

**Import now updates existing products:** Previously skipped duplicates entirely. Now patches `hsnCode`, `gstRate`, `unit` on existing products if those fields are blank (doesn't overwrite manual edits).

---

## TallyPrime XML structure (critical reference)

```xml
<STOCKITEM NAME="Colgate Toothpaste">
  <PARENT>Personal Care</PARENT>
  <BASEUNITS>Pcs</BASEUNITS>
  <CLOSINGBALANCE> 3000.00 Pcs</CLOSINGBALANCE>
  <CLOSINGRATE>50.00/Pcs</CLOSINGRATE>        <!-- format: "50.00/Pcs", parser strips "/Pcs" -->
  <GSTDETAILS.LIST>
    <HSNCODE/>                                 <!-- ALWAYS EMPTY — don't use this -->
    <TAXABILITY>Taxable</TAXABILITY>
    <STATEWISEDETAILS.LIST>
      <STATENAME>&#4; Any</STATENAME>          <!-- &#4; is the illegal control char that breaks XML parse -->
      <RATEDETAILS.LIST>
        <GSTRATEDUTYHEAD>CGST</GSTRATEDUTYHEAD>
        <GSTRATE> 2.50</GSTRATE>
      </RATEDETAILS.LIST>
      <RATEDETAILS.LIST>
        <GSTRATEDUTYHEAD>IGST</GSTRATEDUTYHEAD>
        <GSTRATE> 5</GSTRATE>                 <!-- USE THIS for total GST rate -->
      </RATEDETAILS.LIST>
    </STATEWISEDETAILS.LIST>
  </GSTDETAILS.LIST>
  <HSNDETAILS.LIST>
    <HSNCODE>33061020</HSNCODE>               <!-- REAL HSN is here, not in GSTDETAILS -->
  </HSNDETAILS.LIST>
</STOCKITEM>
```

---

## What syncs correctly now

| Field | Status | Source |
|---|---|---|
| Product name | ✅ | `NAME` tag |
| Category | ✅ | `PARENT` tag → auto-creates category |
| Price | ✅ | `CLOSINGRATE` ("50.00/Pcs" → 50.00) |
| Stock | ✅ | `CLOSINGBALANCE` (" 3000.00 Pcs" → 3000) |
| Unit | ✅ | `BASEUNITS` ("Pcs" → "PCS") |
| GST rate | ✅ | `RATEDETAILS.LIST[IGST].GSTRATE` |
| HSN code | ✅ | `HSNDETAILS.LIST.HSNCODE` |
| MRP | ❌ | Tally has no MRP — manual entry only |

---

## Tally Bridge — BUILT (Dec 20 2026)

Job queue system so the bridge exe handles Tally calls locally. Wholesaler installs once, zero friction after that.

- `tally_jobs` table (V11 migration) — PENDING → IN_PROGRESS → COMPLETED/FAILED
- `TallyJob` entity + `TallyJobService` — job lifecycle + XML processing
- `TallyBridgeController` at `/api/bridge/*` — authenticated by bridge token (UUID in `tally_settings`)
- `TallyController` — `/api/tally/jobs` (create/poll) + `/api/tally/bridge/setup` (download config)
- `tally-bridge/main.py` — Python script, polls every 10s, posts XML back to backend
- Dashboard: "Download Bridge Config" button in Settings → Tally. `tally-import.tsx` uses job polling.
- Build: `tally-bridge/build.bat` → produces `DIYATallyBridge.exe` via PyInstaller

## Production architecture — FIXED (Dec 20 2026)

Added `tally_url` field to `TallySettings` (V10 migration). Backend reads this URL instead of hardcoded `localhost:9000`.
- Dev: leave blank → defaults to `localhost:9000` ✅
- Production: wholesaler runs `ngrok http 9000`, pastes URL into Settings → Tally → "Tally Server URL" ✅
- All Tally gateway methods now accept `String tallyUrl` parameter — no more hardcoded constant
- `TallySettingsService.getTallyUrl(identifier)` and `getTallyUrlByWholesalerId(UUID)` are the lookup helpers

---

## What's NOT built yet

| Phase | Feature |
|---|---|
| Phase 1 | Retailer import from Tally (Sundry Debtors) |
| Phase 1 | Opening balance sync |
| Phase 2 | Auto sales voucher on delivery (backend exists, not auto-triggered) |
| Phase 2 | Auto receipt voucher on payment |
| Phase 3 | Daily stock sync button |
| Phase 3 | Purchase sync |
| Phase 4 | GSTR-1 auto-ready |
| Phase 5 | Real-time P&L |

[[tax-invoice-progress]]
