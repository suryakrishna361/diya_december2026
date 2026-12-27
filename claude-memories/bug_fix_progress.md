---
name: bug-fix-progress
description: "Status of all DIYA bug fixes from DIYA.xlsx — which are done, which are pending, and exact next steps"
metadata: 
  node_type: memory
  type: project
  originSessionId: 0ea909d1-8df8-4da4-8e3f-fad55534e556
  modified: 2026-09-30T09:48:26.269Z
---

## Critical constraint
**NEVER break existing working functionality while fixing bugs.** All fixes must be minimal and surgical.

## Source
Bug report file: `C:\Users\VankadaraVenkataSuma\Downloads\DIYA-fullsystem\DIYA.xlsx`

---

## COMPLETED FIXES ✅

### Bug R#7 — Wholesaler name missing on retailer recent orders (Flutter)
- File: `diya_frontend/lib/screens/home/retailer_dashboard.dart`
- Fix: Extracts `wholesalerName` from `o['wholesalerName']`, shows as order title
- Status: Already fixed in prior session

### Bug R#12 — Category catalogue shows products/empty state wrong (Flutter)
- File: `diya_frontend/lib/screens/catalogue/category_catalogue_screen.dart`
- Fix: `if (products.isNotEmpty || subs.isEmpty)` guard on Products section
- Status: Already fixed in prior session

### Bug #26 — "Record Payment"/"Request Payment" button not wired (Dashboard)
- Files: `DiyaWholesalerDashboard/client/src/pages/khatabook.tsx`, `retailers.tsx`
- Fix: `AddPaymentModal` imported and onClick wired
- Status: Already fixed in prior session

### Bug #21/#30/#33 — Profile image NPE (Backend)
- File: `backend/src/main/java/com/diya/backend/controller/UserController.java`
- Fix: Changed `Map.of` to `HashMap` which allows null values
- Status: FIXED

### Bug #14 — Partial payment does not update order payment status (Backend)
- File: `backend/src/main/java/com/diya/backend/service/KhatabookService.java`
- Fix: Added `updateOrderPaymentStatus()` call in `recordManualPayment()`
- Status: FIXED

### Bug #7 — Phone validation + country code missing on signup (Flutter)
- File: `diya_frontend/lib/screens/auth/signup_screen.dart`
- Fix: Added `_PhoneField` with +91 prefix + digits-only 10-digit input
- Status: FIXED

### Bug #18/#34 — Statement labels wrong (Dashboard)
- File: `DiyaWholesalerDashboard/client/src/pages/retailer-statement.tsx`
- Fix: DEBIT entries now labeled "Order amount"
- Status: FIXED

### Bug #23 — Order search doesn't include product names (Backend)
- File: `backend/src/main/java/com/diya/backend/service/OrderService.java`
- Fix: Added productNameSnapshot to search filter
- Status: FIXED

### Bug #48 — Invoice 500 error (Backend + Dashboard)
- Files: `backend/.../InvoiceService.java`, `InvoiceController.java`, `application.properties`
- Fix: Product lookup skips null/not-found items; 500 → 400 with message; error message surfaced
- Status: FIXED

### Bug #49/#11 — Wrong time display due to LocalDateTime timezone (Dashboard)
- File: `DiyaWholesalerDashboard/client/src/lib/date.ts` (new utility)
- Fix: Created `parseApiDate()` that appends 'Z' to bare ISO strings; applied to all date displays
- Files updated: payments.tsx, order-detail.tsx, retailer-statement.tsx, retailer-profile.tsx, retailers.tsx, analytics.tsx, orders.tsx
- Status: FIXED

### Bug #44 — Ledger shows oldest first, should show newest first (Dashboard)
- File: `DiyaWholesalerDashboard/client/src/pages/retailer-statement.tsx`
- Fix: `[...(statement.ledger)].reverse().map(...)` — newest-first display
- Status: FIXED

### Bug #47 — Credit days can be set to 0 (Dashboard)
- File: `DiyaWholesalerDashboard/client/src/pages/order-detail.tsx`
- Fix: Inline validation message when credit days ≤ 0; Force Accept button also guards
- Status: FIXED

### Bug #50 — Order items alignment in edit modal cramped on mobile (Dashboard)
- File: `DiyaWholesalerDashboard/client/src/pages/order-detail.tsx`
- Fix: Changed from fixed `grid-cols-12` to responsive `sm:grid sm:grid-cols-12` with mobile stacking
- Status: FIXED

### Bug #43 — Orders due-date timezone comparison wrong (Dashboard)
- File: `DiyaWholesalerDashboard/client/src/pages/orders.tsx`
- Fix: Changed `new Date(order.dueDate)` to `parseApiDate(order.dueDate)`
- Status: FIXED

### Bug #39 — Category filter excludes subcategorized products (Backend)
- File: `backend/src/main/java/com/diya/backend/service/ProductService.java`
- Fix: Category filter now uses `findByWholesalerIdAndCategoryIdAndDeletedFalse` (all products) instead of `...SubcategoryIsNull...`
- Status: FIXED

### Bug #40 — Product listing not sorted (Backend)
- File: `backend/src/main/java/com/diya/backend/service/ProductService.java`
- Fix: `PageRequest.of(page, size, Sort.by("name").ascending())` for consistent alphabetical ordering
- Status: FIXED

### Bug #38 — SubCategory edit/delete (Dashboard)
- File: `DiyaWholesalerDashboard/client/src/pages/CategoryDetailPage.tsx`
- Status: Already implemented (Pencil + Trash2 buttons present, `handleRenameSubcategory` and `handleDeleteSubcategory` implemented)

### Bug #51 — Product qty limit causes blank white screen (Dashboard)
- Files: `DiyaWholesalerDashboard/client/src/pages/product-new.tsx`, `business.tsx`
- Fix: Added `max={9999999}` on stock inputs; validation guard in `saveStock()` function
- Status: FIXED

### Bug #46 — Record payment UI breaks with many orders (Dashboard)
- File: `DiyaWholesalerDashboard/client/src/components/payments/AddPaymentModal.tsx`
- Fix: Switched from loading all 20 orders to fetching orders filtered by selected retailer (up to 200) using `retailerId` param
- Status: FIXED

### Bug #41 — Pending payment verification order (Dashboard)
- File: `DiyaWholesalerDashboard/client/src/pages/payments.tsx`
- Status: Already fixed as part of Bug #49 — sorted newest-first using `parseApiDate`

---

## ALL BUGS RESOLVED ✅

All actionable bugs from DIYA.xlsx have been fixed.

---

## DEFERRED / INFEASIBLE

### Bug #37 — Multiple product images (HIGH EFFORT — Phase 4 in roadmap)
### Bug #8 — Pagination for REQUEST page (Low priority)
### Bugs #2, #3, #5, #20, #22, #31 — Infrastructure/environment issues (Tally not installed, video demo needed, etc.)
### Bug #42 — Notification functionality (SETTINGS) — needs infrastructure/FCM setup
