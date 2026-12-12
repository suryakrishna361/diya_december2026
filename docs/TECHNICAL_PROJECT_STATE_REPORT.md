# Diya — Technical Project State Report

**Last verified**: 2026-09-28 (full codebase inspection)

---

## 1. Project Overview

Diya is a B2B wholesale ordering platform designed for the Indian market. It connects **wholesalers** (who manage product catalogs, fulfill orders, and track payments) with **retailers** (who discover wholesalers, browse catalogs, place orders, and make payments).

### What the platform does

- **Retailer journey**: Sign up via OTP → search/connect to wholesalers → browse approved wholesalers' catalogs → add items to a per-wholesaler cart → checkout → track orders → record payments → view ledger (Khatabook-style)
- **Wholesaler journey**: Register → set up categories and product catalog → manage retailer connections → receive and process orders (accept → pack → dispatch → deliver → complete) → verify retailer payments → view Khatabook (outstanding balances, statements) → generate invoices → export to Tally accounting software → view analytics dashboard

### Purpose

Diya aims to digitize the informal B2B wholesale trade that currently happens via phone calls, WhatsApp messages, and paper ledgers — giving small wholesalers a digital order management system, and retailers a structured way to order from multiple wholesalers.

### Current state: Early MVP (≈75% complete), **not yet production-ready**

Core business flows work end-to-end. However, three critical production blockers must be resolved before real user deployment: disabled Spring Security RBAC, a hardcoded JWT secret, and a mock OTP service.

---

## 2. Technology Stack

| Layer | Technology |
|-------|-----------|
| Backend | Spring Boot 3.5.7, Spring Web, Spring Data JPA, Spring Security |
| Database | PostgreSQL via Hibernate/JPA + Flyway migrations |
| Retailer app | Flutter (Dart), Riverpod state management, Dio HTTP client |
| Wholesaler dashboard | React 19 + TypeScript, Vite, Wouter routing, TanStack Query, Axios, Tailwind CSS + Radix UI, Recharts |
| Auth | JWT (JJWT 0.11.5), BCrypt password hashing |
| OTP | In-memory mock — **not production-safe** |
| Tally integration | HTTP/XML to local Tally at `http://localhost:9000` |
| CI/CD | GitHub Actions → Docker Hub → GCP via SSH |
| Build tools | Maven (backend), npm/Vite (dashboard), Flutter SDK |

**Note**: `DiyaWholesalerDashboard/server/` is a Replit Express + Drizzle scaffold. It is not used for any application API. The only real backend is Spring Boot.

---

## 3. Backend Architecture

### Package structure (`backend/src/main/java/com/diya/backend/`)

```
config/      — JWT utility, JWT filter, Spring Security config, HSN master data loader
controller/  — 29 REST controllers (retailer, wholesaler, auth, common)
service/     — Business logic layer
repository/  — Spring Data JPA repositories
entity/      — 16+ JPA entities
dto/         — Request/response contracts (subpackages: order, cart, product, invoice,
               connection, dashboard, khatabook, category, analytics, hsn, tally)
util/        — Order prefix utility
```

### Controller groups

| Group | Controllers |
|-------|-----------|
| Auth | `AuthController`, `RetailerLoginController` |
| Retailer | `RetailerConnectionController`, `RetailerProductController`, `RetailerCartController`, `RetailerOrderController`, `RetailerPaymentController`, `RetailerDashboardController`, `RetailerWholesalerDiscoveryController` |
| Wholesaler | `WholesalerConnectionController`, `WholesalerProductController`, `WholesalerOrderController`, `WholesalerPaymentController`, `WholesalerSettingsController`, `WholesalerRetailerController`, `WholesalerBusinessAnalyticsController` |
| Common | `DashboardController`, `AnalyticsController`, `LedgerController`, `InvoiceController`, `TallyController`, `HsnSuggestController`, `PublicCatalogController`, `RegionController` |
| Admin/testing | `UserController`, `TestController`, `RetailerTestController`, `WholesalerTestController`, `PublicController` |

### Key services

| Service | Responsibility |
|---------|---------------|
| `OrderService` | Checkout, wholesaler direct create, accept/reject/status/edit, stock mutations, ledger side-effects |
| `ProductService` | Wholesaler CRUD + retailer-side connection-gated access |
| `ConnectionService` | Enforces approved wholesaler-retailer relationship for all catalog access |
| `PaymentService` | Retailer payment recording, wholesaler confirm/reject |
| `KhatabookService` | Credit summaries, retailer statements, manual payment recording |
| `InvoiceService` | Invoice finalization (computes CGST/SGST per item, stores `Invoice` + `InvoiceItem`) |
| `TallyGatewayService` | HTTP transport to local Tally (`RestTemplate`, port 9000) |
| `TallyLedgerService` | Ensures Tally ledger masters exist before export |
| `TallyVoucherExportService` | Builds and posts sales voucher XML; marks `invoice.tallyExported = true` |
| `AnalyticsService` | Sales trend, top products, top retailers, slow products, region breakdown |
| `DashboardService` | KPI cards, activity feed, territory stats |
| `HsnSuggestService` | HSN code autocomplete from `hsn_master` table |

---

## 4. Database Schema

### Entities and key fields

| Entity | Table | Notable fields beyond standard PK/timestamps |
|--------|-------|----------------------------------------------|
| `User` | `users` | `phone` (unique), `email` (unique), `password` (BCrypt), `role` (WHOLESALER/RETAILER/ADMIN), `isActive` |
| `Wholesaler` | `wholesaler_profiles` | `handle` (unique @handle), `inviteCode` (unique DIYA-XXXX), `businessName`, `gstin`, `city`, `pincode`, `visibilityMode` (PUBLIC/PRIVATE), `orderSequence`, `invoiceSequence`, `deliveryModel`, `upiId`, `upiQrImage` |
| `Retailer` | `retailer_profiles` | `shopName`, `city`, `state`, `gstNumber`, `phoneContact`, `creditLimit`, `accountStatus`, `notes`, `isActive` |
| `Connection` | `connections` | `status` (PENDING/APPROVED/REJECTED/BLOCKED); unique on `(wholesaler_id, retailer_id)` |
| `Category` | `categories` | `name`; unique on `(wholesaler_id, name)` |
| `SubCategory` | `subcategories` | `parent_sub_id` (self-referential FK, nullable); unique on `(parent_sub_id, name)` |
| `Product` | `products` | `sku`, `price`, `mrp`, `stock`, `reservedStock`, `hsnCode`, `gstRate`, `taxType`, `baseUnit`, `sellingUnit`, `unitsPerSelling`, `priceIncludesTax`, `active`, `visibleToRetailer`, `tallyItemSynced`; unique on `(wholesaler_id, sku)` |
| `Cart` | `carts` | Per wholesaler-retailer pair |
| `CartItem` | `cart_items` | `quantity`, `priceAtTime`, `mrpAtTime`, `stockSnapshot` |
| `Order` | `orders` | `orderNumber` (unique), `status` (PLACED→…→COMPLETED/CANCELLED), `paymentStatus` (UNPAID/PARTIAL/PAID), `subtotal`, `taxAmount`, `deliveryCharge`, `totalAmount`, `paymentMode`, `creditDays`, `dueDate`, `creditDueDate`, `approvedCreditAmount`, `editedAt`, `editedBy`, `editReason` |
| `OrderItem` | `order_items` | Snapshot fields: `productIdSnapshot`, `productNameSnapshot`, `unitSnapshot`, `unitPriceSnapshot`, `originalQty`, `originalUnitPrice`, `lineTotal`, `originalLineTotal` |
| `Payment` | `payments` | `amount`, `mode` (UPI/CASH/NEFT/NET_BANKING/RTGS), `status` (PENDING_VERIFICATION/CONFIRMED/REJECTED/FAILED), `reference`, `confirmedBy`; `orderId` is nullable (can be a standalone payment) |
| `LedgerEntry` | `ledger_entries` | `entryType` (DEBIT/CREDIT), `amount`, `description`; `relatedOrderId` nullable |
| `Invoice` | `invoices` | `invoiceNumber` (unique), `status`, `totalTaxable`, `totalCgst`, `totalSgst`, `grandTotal`, `tallyExported`, `invoiceDate` |
| `InvoiceItem` | `invoice_items` | `quantitySellingUnit`, `quantityBaseUnit`, `rate`, `taxableValue`, `cgst`, `sgst`, `lineTotal` |
| `HsnMaster` | `hsn_master` | `hsnCode` (PK), `description`, `gstRate`, `keywords` |

### Entity relationships (summary)

```
User 1:1 Wholesaler
User 1:1 Retailer (nullable — invited retailers have no User)

Wholesaler 1:N  Category → SubCategory (self-hierarchy)
Wholesaler 1:N  Product
Wholesaler 1:N  Connection ← Retailer
Wholesaler 1:N  Cart → CartItem → Product
Wholesaler 1:N  Order → OrderItem
                       → Payment
                       → LedgerEntry
                       → Invoice → InvoiceItem
```

### Key constraints and design notes

- **Price snapshots**: `OrderItem` captures name, unit, price at checkout — order history is immutable to product edits
- **Reserved stock**: `Product.reservedStock` (base units) is incremented on checkout, decremented on cancellation/rejection
- **Base units**: stock and quantities are stored in base units; `unitsPerSelling` converts to selling units in invoice/display
- **One invoice per order**: enforced by service logic; DB allows multiple (no unique constraint on `order_id` in `invoices`) — a known issue
- **`tallyExported` flag**: prevents duplicate Tally exports but has no recovery path if Tally accepted but Diya crashed before saving the flag

---

## 5. Authentication & Security

### JWT flow
- `POST /api/auth/login` → verifies BCrypt password → issues JWT (subject = identifier, claims: `authType`, `role`; expiry: 10 hours)
- JWT filter parses token and populates `SecurityContext` on every request
- Controllers extract identity via `SecurityContextHolder.getContext().getAuthentication().getName()`

### Token storage
- **Flutter**: `FlutterSecureStorage` key `jwt_token`
- **Dashboard**: `localStorage` key `token`; 401 response triggers auto-logout/redirect

### Critical security issues (must fix before production)

| Issue | Severity | Location |
|-------|----------|---------|
| `SecurityConfig` has `.requestMatchers("/**").permitAll()` — ALL endpoints publicly accessible | **CRITICAL** | `config/SecurityConfig.java` |
| JWT secret hardcoded in source | **CRITICAL** | `config/JwtUtil.java` |
| OTP is in-memory mock, returned in API response body, and logged | **CRITICAL** | `service/OtpService.java` |
| CORS `allowedOriginPatterns("*")` — accepts requests from any origin | HIGH | `config/SecurityConfig.java` |
| No token refresh mechanism | MEDIUM | — |
| No rate limiting on auth endpoints | MEDIUM | — |
| No password reset flow | MEDIUM | — |

---

## 6. Implemented Features (verified status)

| Feature | Flutter | Dashboard | Backend | DB | Status |
|---------|---------|-----------|---------|-----|--------|
| Auth (login/register) | ✅ | ✅ | ✅ | ✅ | Working; security model incomplete |
| OTP verification | ✅ | ✅ | ✅ | — | Mock only — not production-safe |
| Wholesaler discovery | ✅ | — | ✅ | ✅ | Working |
| Connection request/approval | ✅ | ✅ | ✅ | ✅ | Working |
| Add invited retailer | — | ✅ | ✅ | ✅ | Working (no linked User account) |
| Category + subcategory management | — | ✅ | ✅ | ✅ | Working |
| Product management (CRUD, toggles) | — | ✅ | ✅ | ✅ | Mostly working; product edit UI partial |
| Product image upload | — | ❌ | ❌ | — | Not implemented |
| Retailer catalog browsing | ✅ | — | ✅ | ✅ | Working |
| Cart management | ✅ | — | ✅ | ✅ | Working |
| Retailer order checkout | ✅ | — | ✅ | ✅ | Working |
| Wholesaler direct order create | — | ✅ | ✅ | ✅ | Working |
| Order list + detail | ✅ | ✅ | ✅ | ✅ | Working |
| Order accept/reject/status/edit | — | ✅ | ✅ | ✅ | Working |
| **Retailer payment recording** | **✅** | — | ✅ | ✅ | **Wired** (was previously listed as mock) |
| **Wholesaler payment verify (confirm/reject)** | — | **✅** | ✅ | ✅ | **Wired** (was previously listed as missing) |
| Ledger / Khatabook | ✅ (ledger view) | ✅ | ✅ | ✅ | Wired on both sides |
| Retailer credit summary | — | ✅ | ✅ | ✅ | Wired |
| Invoice generation + preview | — | ✅ | ✅ | ✅ | Wired; one-per-order enforced in service only |
| Tally export | — | ✅ | ✅ | ✅ | Summary-level voucher; requires local Tally |
| Dashboard KPIs | — | ✅ | ✅ | ✅ | Wired; territory labels partially hardcoded |
| Activity feed | — | ✅ | ✅ | ✅ | Wired |
| Sales drill-down | — | ✅ | ✅ | ✅ | Wired |
| **Analytics (all charts)** | — | **✅** | ✅ | ✅ | **Wired** to real analytics endpoints |
| HSN code suggestion | — | ✅ | ✅ | ✅ | Wired |
| Settings + visibility mode | — | ✅ | ✅ | ✅ | Working |
| Retailer profile (credit, block, statement) | — | ✅ | ✅ | ✅ | Wired (Insights tab is UI placeholder) |

---

## 7. API Endpoint Inventory

See `docs/API_MAP.md` for full endpoint reference. Summary of endpoint groups:

| Group | Count | Notes |
|-------|-------|-------|
| Auth | 5 | OTP is mock |
| Retailer — discovery/connections | 3 | — |
| Retailer — products | 2 | — |
| Retailer — cart | 4 | — |
| Retailer — orders | 4 | — |
| Retailer — payments | 1 | — |
| Wholesaler — products | 4 | — |
| Wholesaler — categories + subcategories | 6 | — |
| Wholesaler — connections | 3 | — |
| Wholesaler — orders | 10 | — |
| Wholesaler — payments | 4 | — |
| Wholesaler — dashboard | 3 | Territory partially hardcoded |
| Wholesaler — settings | 2 | — |
| Wholesaler — retailers | 1 | — |
| Analytics | 10 | All implemented |
| Ledger | 7 | — |
| Invoices + Tally | 5 | Tally needs local Tally installation |
| HSN suggest | 1 | — |
| Public catalog | 2 | — |
| Admin/user | 3 | — |
| Test endpoints | 3 | Dev-only |

---

## 8. Frontend Pages — Verified Status

### Flutter (Retailer App)

| Screen | Status |
|--------|--------|
| Splash, Welcome, Login, Signup | Working |
| Connect (wholesaler search + request) | Working |
| Retailer Dashboard | Working (navigation + status surface) |
| Connected Wholesalers | Working |
| New Order (products, cart, checkout) | Working |
| Orders list + detail | Working |
| **Payments (record + history + ledger)** | **Fully wired to backend** |
| Account (logout) | Working |

### Wholesaler Dashboard

| Page | Status |
|------|--------|
| Login / Signup | Working |
| Dashboard (KPIs, territory, activity) | Working; territory values partially hardcoded in backend |
| Activity feed | Working |
| Sales drill-down | Working |
| Orders list + detail + accept/edit/invoice | Working |
| Invoice preview + Tally export | Working |
| Connection requests (approve/reject) | Working |
| Categories + subcategories | Working |
| Products (create + edit + bulk manage) | Working |
| Business (catalog management, visibility) | Working |
| Retailers list + credit summary | Working |
| Retailer profile (statement, credit, block) | Working; Insights tab is a UI placeholder |
| Khatabook + retailer statement | Working |
| **Payments (pending confirm/reject)** | **Fully wired** |
| **Analytics (all charts)** | **Fully wired to real backend analytics endpoints** |
| Settings + Tally ping | Working; notifications/security sections are UI-only |
| Profile | Working (read-only) |

---

## 9. Known Bugs & Issues

| Issue | Severity | Area |
|-------|----------|------|
| `SecurityConfig` permits all routes — no auth enforcement | **CRITICAL** | Backend security |
| JWT secret hardcoded in source | **CRITICAL** | Backend security |
| OTP returned in API response (mock) | **CRITICAL** | Auth |
| Potential double stock deduction around invoice finalization | HIGH | `OrderService` / `InvoiceService` |
| Potential double ledger DEBIT on order acceptance (stock mutations + ledger side-effects) | HIGH | `OrderService` |
| Invoice schema allows multiple invoices per order (no DB unique constraint on `order_id`) | MEDIUM | `Invoice` entity |
| Tally URL hardcoded to `http://localhost:9000` — not configurable | MEDIUM | `TallyGatewayService` |
| Territory stats include all retailers globally, not scoped to the logged-in wholesaler; top/risky area labels are hardcoded strings | LOW | `DashboardService` |
| Dashboard retailer profile "Insights" tab is a static UI placeholder | LOW | `retailer-profile.tsx` |
| `window.location.reload()` used in `business.tsx` after category rename/delete instead of query invalidation | LOW | Dashboard UX |
| `application-prod.properties` uses `ddl-auto=validate` — safe, but relies on Flyway migrations being applied | INFO | Backend DB config |

---

## 10. Missing / Incomplete Features

### Critical for production
- Restore Spring RBAC (`SecurityConfig` — role-based `requestMatchers`)
- Externalize JWT secret to environment variable
- Replace in-memory OTP with real SMS provider (e.g., Twilio, MSG91)
- Token refresh + password reset flow

### Business features not yet built
- Product image upload and media storage (Cloudinary exists in `lib/cloudinary.ts` but is not fully integrated)
- Bulk product import/export
- Push / email / SMS notifications (orders, payments, connections)
- Payment gateway integration (Razorpay / Stripe) — currently only manual payment recording
- Flutter app: notifications screen, account editing
- Tally: product master sync, IGST handling, configurable Tally URL, per-item inventory lines in voucher

### Quality & operational
- Automated tests (unit, integration, e2e — none currently)
- Observability (no Sentry, no structured logging aggregation)
- Rate limiting on API endpoints
- Input validation / request sanitization layer
- Admin tooling / backoffice
- Mobile app distribution (Play Store / App Store)

---

## 11. Deployment (Current State)

| Component | Status |
|-----------|--------|
| Backend | Dockerized; pushed to Docker Hub on every `main` push; runs via `docker compose` on GCP |
| Dashboard | Built as static files; transferred to GCP via SCP; served as static site |
| Database | PostgreSQL on GCP; credentials injected via env vars; schema managed by Flyway |
| CI/CD | GitHub Actions (`.github/workflows/deploy.yml`) — triggers on `main` branch |
| Live demo | `https://diya-fullsystem.vercel.app/` (free-tier; ~3-4 min cold start on first OTP) |
| Flutter | Not distributed — run locally / debug APK only |
| Monitoring | None configured |

---

## 12. Recommended Next Development Milestones

1. **Security hardening** (blockers): restore Spring RBAC, externalize JWT secret, integrate real SMS OTP
2. **Financial integrity audit**: make invoice generation idempotent, verify stock mutation logic around accept/invoice, enforce one-invoice-per-order at DB level
3. **Notifications**: in-app or push for order status changes, payment events, connection approvals
4. **Product images**: complete Cloudinary integration (foundation already exists in `lib/cloudinary.ts`)
5. **Test coverage**: service-layer unit tests, controller integration tests, Flutter widget tests
6. **Flutter app release**: configure signing, Play Store / App Store submission
7. **Tally production path**: make Tally URL configurable, add retry/queue, implement product master sync
