---
name: session-dec2026-changes
description: "Everything built across the two Dec 2026 sessions — bug fixes, Tally sync Phase 0+1, force delete, unit tests"
metadata:
  node_type: memory
  type: project
  modified: 2026-12-27T07:48:18.410Z
  originSessionId: d6f7c533-d309-4a01-8e8d-d2d2e8d6a73d
---

## Session 1 — Dec 12/13 2026 (first session)

Full-stack setup locally for the first time (backend + dashboard + Flutter on physical Android).

### Flutter setup
- Upgraded gradle-wrapper.properties: 8.2 → 9.5.0, AGP 8.1.0 → 9.3.1, Kotlin 1.9.23 → 2.4.20
- Dashboard runs with `npm run dev:client` NOT `npm run dev` (Express scaffold fails on Windows)
- Backend: `.\mvnw spring-boot:run "-Dspring-boot.run.profiles=dev"` (quotes required in PowerShell)
- Flutter on phone: `adb reverse tcp:8081 tcp:8081` then `flutter run -d RZGL51ENDBH --dart-define=API_BASE_URL=http://localhost:8081`

### Bug fixes (8 total)
- Khatabook "Settled" label for new retailers with no transactions
- Khatabook overdueAmount capping at totalDue
- Order detail inventory display ("In Stock → After Approval")
- Sidebar tooltips when collapsed
- Retailer profile credit limit shows "Not set" instead of ₹0
- Connection requests credit limit popup on approval
- Ledger tab redesign (table: Transaction | Amount | Balance)
- Business page category filter (subcategorized products excluded at level 0)

### New document
- `docs/PROJECT_TALLY_SYNC.md` — full Tally sync vision, 11 features, phases, prerequisites

---

## Session 2 — Dec 13 2026 (second session, same day)

### Tally Phase 0 — Foundation
- Added `state` field to wholesaler settings (entity had it, DTO/service/frontend were missing it)
- Flyway V7: `tally_settings`, `product_tally_mappings`, `retailer_tally_mappings`
- Entities + repos: `TallySettings`, `ProductTallyMapping`, `RetailerTallyMapping`
- `TallySettingsService` — per-wholesaler ledger config
- Expanded `TallyGatewayService`: fetchStockItems(), fetchParties(), fetchRawStockXml()
- New TallyController endpoints: settings CRUD, stock-items, parties, debug
- Dashboard tally.ts expanded with all new API types/functions
- Settings page: state field + Tally ledger config UI

### Tally Phase 1 — Product Import (Feature 1)
- `TallyImportService` with preview() and importProducts()
- `/tally-import` page with preview → confirm → result flow
- Tally Stock Groups → DIYA Categories automatically
- "Primary" → "Uncategorized"
- Units normalised to uppercase, price from ClosingRate
- Deduplication respects soft-deleted products (they're treated as new)
- Full XML quirks discovered and fixed (see [[tally-sync-progress]])

### Category/Subcategory force delete
- `deleteCategory(force=true)` / `deleteSubCategory(force=true)` via `?force=true` query param
- Warning dialog shows exact product count before confirming
- Bulk JPQL updates (no entity loading → avoids TransientObjectException)
- Cart items cleared on force delete
- `CategoryDetailPage.tsx` fully rewritten: shows products with Edit/Delete per category/subcategory
- `business.tsx` delete dialog updated with correct message + force=true

### Safety fixes
- `@Modifying(clearAutomatically = true)` on all `@Modifying` queries
- `bulkSoftDeleteByCategory`, `bulkSoftDeleteBySubcategory` JPQL queries added to ProductRepository
- `detachDeletedProductsFromCategory` JPQL query added
- `deleteByProductsInCategory`, `deleteByProductsInSubcategory` added to CartItemRepository
- `CategoryService` and `SubCategoryService` now inject `CartItemRepository`

### Unit tests (14/14 passing)
- `TallyImportServiceTest` — 7 tests
- `CategoryServiceDeleteTest` — 7 tests

### Product form improvements
- `UnitCombobox` now accepts free-form custom units (type any value → press Enter)
- Tax section auto-opens in product edit when HSN/GST already set

---

## State after both sessions

All bugs from DIYA.xlsx: resolved ✅
Tally Phase 0: complete ✅
Tally Phase 1 (product import): complete ✅
Production architecture (Tally on GCP): NOT FIXED — see [[tally-sync-progress]]
Tax invoice printing: NOT VERIFIED — see [[tally-sync-progress]]

[[feedback-no-regression]]
[[tally-sync-progress]]

---

## Session 3 — Dec 17 2026

### Flutter overflow fixes
- `_BuyAgainCard` in `retailer_dashboard.dart` — overflow fixed by wrapping text+button in `Expanded` with `spaceBetween`
- `_BuyAgainGridCard` in `buy_again_screen.dart` — same fix applied
- Root cause: `Spacer()` in a fixed-height container overflows; `Expanded` constrains correctly

### Tally XML sync — Major fixes (see [[tally-sync-progress]] for full detail)
- Discovered `&#4;` (illegal XML 1.0 control char) caused silent parse failure → 0 items
- Fixed XML sanitizer to strip entity refs, not actual chars
- GST rate now syncs: reads IGST from `RATEDETAILS.LIST` (5% = CGST 2.5 + SGST 2.5)
- HSN code now syncs: reads from `HSNDETAILS.LIST.HSNCODE` (not `GSTDETAILS.LIST.HSNCODE` which is always empty)
- Import now **updates** existing products with HSN/GST/unit instead of skipping
- TDL FETCH now includes `GSTDetails, HSNDetails`

### Product form — Unit field added
- Main `unit` field (PCS, KG, etc.) was saved to DB during Tally import but never shown in product edit form
- Added `unit` state, load from `p.unit`, save in payload, `UnitCombobox` added to form
- MRP placeholder updated to "(optional)"

### Tax invoice infrastructure built (see [[tax-invoice-progress]])
- `InvoicePreviewDTO` expanded with wholesaler + retailer GSTIN/address
- `InvoiceService.getInvoicePreview()` populates all seller/buyer fields
- `invoice-preview.tsx` rebuilt as proper GST tax invoice with print button
- Print CSS added to `index.css` — hides sidebar/nav, shows only invoice
- GSTIN missing warning → links to Settings
- Retailer GSTIN field added to retailer profile page (new PATCH endpoint + UI)
- `RetailerCreditSummaryDTO` + `KhatabookService` updated to include gstNumber

### State after Dec 17
Tally sync: HSN + GST rate + unit all working ✅
Tax invoice: printable with GSTIN validation ✅
Remaining invoice gaps: HSN not snapshotted in OrderItem, no PDF download, no Flutter invoice view

[[tax-invoice-progress]]

---

## Session 4 — Dec 25-27 2026

### Local Docker setup (run entire stack with one double-click)
- `docker-compose.local.yml` at repo root — wires postgres + backend + dashboard
- `DiyaWholesalerDashboard/Dockerfile` — builds React app, serves via nginx
- `DiyaWholesalerDashboard/nginx.conf` — SPA routing (try_files → index.html)
- `START.bat` / `STOP.bat` — Windows double-click launchers
- Backend uses prod profile in Docker with env var overrides (SPRING_DATASOURCE_URL etc.)
- Tally bridge exe mounted into backend container via volume: `./tally-bridge/dist/DIYATallyBridge.exe:/app/tally-bridge/DIYATallyBridge.exe:ro`
- `BRIDGE_EXE_PATH=/app/tally-bridge/DIYATallyBridge.exe` set in docker-compose.local.yml
- Dashboard built with `VITE_API_BASE_URL=http://localhost:8081/api` ARG (overrides .env.production)
- Bug fix: START.bat `docker info` check failed on machines with both Rancher Desktop + Docker Desktop — removed, only `docker --version` check kept

### Production Tally bridge exe delivery (CI/CD)
- `deploy.yml` updated: SCPs `tally-bridge/dist/DIYATallyBridge.exe` to `/home/sumanthkumardara133/site/tally-bridge/` on GCP on every push
- **Still pending (manual one-time step on GCP)**: add volume mount + BRIDGE_EXE_PATH to `~/site/docker-compose.yml`

### Security / git hygiene
- `tally-bridge/diya_bridge.json` and `diya_bridge.log` removed from git (had real bridge token)
- `.gitignore` updated to exclude both going forward

### README rewrite
- Full README.md: Docker quick start, developer setup, Tally sync, architecture, CI/CD, secrets table

### State after Dec 27
Local Docker one-click setup: complete ✅
Production Tally exe serving via CI/CD: complete ✅
GCP docker-compose volume mount for exe: pending manual step ⏳
