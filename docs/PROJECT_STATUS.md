# Project Status — Diya B2B Platform

Current verified implementation status of all modules and features.  
**Last verified**: 2026-09-28 (full codebase read + code inspection)

---

## Authentication

- [x] **DONE** — User registration (Retailer & Wholesaler)
- [x] **DONE** — OTP-based phone verification (development mock — OTP returned in API response, not SMS)
- [x] **DONE** — Email/Phone + Password login
- [x] **DONE** — JWT token generation and validation (10-hour expiry)
- [x] **DONE** — Role enum in JWT (WHOLESALER, RETAILER, ADMIN)
- [x] **DONE** — Token storage (FlutterSecureStorage key `jwt_token` on mobile; `localStorage` key `token` on dashboard)
- [ ] **NOT DONE** — Role-based authorization at Spring Security level (`SecurityConfig` is in temporary `permitAll("/**")` mode — **critical production blocker**)
- [ ] **TODO** — Real OTP/SMS provider (currently in-memory mock, logged and returned in response)
- [ ] **TODO** — JWT secret externalized (currently hardcoded in source)
- [ ] **TODO** — Token refresh mechanism
- [ ] **TODO** — Password reset flow

---

## Connection Management

- [x] **DONE** — Wholesaler discovery (search by business name or invite code)
- [x] **DONE** — Connection request from retailer
- [x] **DONE** — Connection approval/rejection by wholesaler (dashboard UI wired)
- [x] **DONE** — Connection blocking by wholesaler
- [x] **DONE** — Connection status: PENDING, APPROVED, REJECTED, BLOCKED
- [x] **DONE** — Visibility modes: PUBLIC (discoverable) / PRIVATE (invite-only)
- [x] **DONE** — Wholesaler "Add invited retailer" modal creates retailer record without linked user
- [ ] **TODO** — Push/email notifications for connection events

---

## Product Catalog

- [x] **DONE** — Category CRUD (dashboard wired)
- [x] **DONE** — SubCategory CRUD with self-referential hierarchy (dashboard wired)
- [x] **DONE** — Product CRUD: create, list, edit, toggle active/visible (dashboard wired)
- [x] **DONE** — Per-retailer product visibility override (dashboard modal)
- [x] **DONE** — Stock management (base units; `reservedStock` for pending orders)
- [x] **DONE** — Product search and pagination
- [x] **DONE** — HSN code suggestion (`GET /api/hsn/suggest`)
- [x] **DONE** — GST rate, tax type, base/selling unit, MRP fields on product
- [x] **DONE** — Product visibility gating (only approved wholesaler products visible to retailer)
- [x] **DONE** — Public product catalog (`/api/catalog/products`)
- [x] **DONE** — `tally_item_synced` flag exists on product entity
- [ ] **TODO** — Product image upload / media storage
- [ ] **TODO** — Bulk product import/export
- [ ] **TODO** — Product master sync to Tally (`tallyItemSynced` field exists but sync logic not implemented)

---

## Cart & Orders

- [x] **DONE** — Multi-wholesaler cart (separate cart per wholesaler-retailer pair)
- [x] **DONE** — Add / update / remove cart items (Flutter wired)
- [x] **DONE** — Retailer checkout from cart (Flutter wired)
- [x] **DONE** — Wholesaler direct order creation (dashboard modal)
- [x] **DONE** — Auto-generated order numbers (wholesaler-prefixed sequence)
- [x] **DONE** — Order lifecycle: PLACED → ACCEPTED → PACKING → DISPATCHED → DELIVERED → COMPLETED
- [x] **DONE** — Order cancellation by retailer (PLACED status only, Flutter wired)
- [x] **DONE** — Order cancellation by wholesaler (dashboard wired)
- [x] **DONE** — Wholesaler order accept with optional payment mode and credit days
- [x] **DONE** — Wholesaler order edit (items/quantities, dashboard wired)
- [x] **DONE** — Price snapshots in order items (name, unit, price captured at checkout)
- [x] **DONE** — Order list + detail views (Flutter wired for retailer; dashboard wired for wholesaler)
- [x] **DONE** — Credit/due-date tracking on accepted orders (`credit_days`, `due_date`, `credit_due_date`)
- [ ] **KNOWN BUG** — Double stock deduction possible around invoice finalization (needs investigation)
- [ ] **TODO** — Real-time order tracking / push notifications
- [ ] **TODO** — Reorder functionality

---

## Payments & Ledger (Khatabook)

- [x] **DONE** — Retailer records payment (Flutter `payments_screen.dart` fully wired to `POST /api/retailer/payments`)
- [x] **DONE** — Payment modes: UPI, CASH, NEFT, NET_BANKING, RTGS
- [x] **DONE** — Retailer views own payment history and ledger entries (Flutter wired)
- [x] **DONE** — Wholesaler views pending payments (dashboard `/payments` page fully wired)
- [x] **DONE** — Wholesaler confirms / rejects payments (dashboard wired)
- [x] **DONE** — Ledger entry system: DEBIT (order placed) / CREDIT (payment confirmed)
- [x] **DONE** — Outstanding balance calculation per wholesaler-retailer pair
- [x] **DONE** — Khatabook summary + retailer dues list (dashboard wired)
- [x] **DONE** — Retailer statement view (dashboard `/khatabook/:retailerId` wired)
- [x] **DONE** — Manual payment recording by wholesaler via ledger API
- [x] **DONE** — Retailer credit limit tracking (`credit_limit` field on retailer)
- [ ] **TODO** — Payment gateway integration (Razorpay / Stripe)
- [ ] **TODO** — Automated payment reminders

---

## Invoice & Tally

- [x] **DONE** — Invoice finalization from accepted order (`POST /api/invoices/{orderId}/finalize`)
- [x] **DONE** — Invoice preview with per-item GST breakdown (`GET /api/invoices/{invoiceId}`)
- [x] **DONE** — Invoice preview page in dashboard (wired)
- [x] **DONE** — Tally connectivity check (`GET /api/tally/ping`, dashboard wired)
- [x] **DONE** — Tally sales voucher export (`POST /api/invoices/{invoiceId}/export-tally`, dashboard wired)
- [x] **DONE** — Auto-create Tally ledgers: party (Sundry Debtors), Sales, Output CGST, Output SGST
- [x] **DONE** — `tally_exported` flag prevents double export
- [ ] **KNOWN LIMITATION** — Tally URL hardcoded to `http://localhost:9000` (no env config)
- [ ] **KNOWN LIMITATION** — Voucher is summary-level only (no per-item `<INVENTORYENTRIES.LIST>`)
- [ ] **KNOWN LIMITATION** — No product master sync to Tally
- [ ] **KNOWN LIMITATION** — No IGST handling (only CGST + SGST split)
- [ ] **TODO** — Make Tally base URL configurable via environment variable
- [ ] **TODO** — Implement product stock item sync to Tally

---

## Analytics & Dashboard

- [x] **DONE** — Dashboard KPI cards: orders, revenue, retailers (dashboard wired to `/api/wholesaler/dashboard/kpi`)
- [x] **DONE** — Territory stats (dashboard wired; some values partially hardcoded in backend)
- [x] **DONE** — Activity feed (dashboard `/activity` page, fully wired)
- [x] **DONE** — Sales drill-down by region/period (dashboard `/sales` page, fully wired)
- [x] **DONE** — Analytics page: sales trend, top products, slow products, top retailers, monthly retailer breakdown, orders by region — **all wired to real backend analytics endpoints**
- [x] **DONE** — Backend analytics endpoints: summary, monthly-sales, top-products, slow-products, top-retailers, sales-trend, month-retailers, order-status, orders-by-region, territory-performance
- [ ] **PARTIAL** — Territory stats: top/risky area labels are hardcoded in backend; real geographic data not computed
- [ ] **TODO** — Export analytics data (CSV, PDF)
- [ ] **TODO** — Revenue forecasting

---

## Deployment & Infrastructure

- [x] **DONE** — Docker containerization (backend Dockerized; `Dockerfile` + `docker-compose` on GCP)
- [x] **DONE** — CI/CD pipeline (GitHub Actions on push to `main`)
- [x] **DONE** — Backend deployed to GCP (via `docker compose up -d`)
- [x] **DONE** — Dashboard deployed to GCP (static files via SCP)
- [x] **DONE** — Production DB: PostgreSQL via environment variables (`${SPRING_DATASOURCE_URL}`)
- [x] **DONE** — Production schema safety: `ddl-auto=validate` + Flyway migrations
- [x] **DONE** — Demo live at `https://diya-fullsystem.vercel.app/` (free-tier, cold-starts expected)
- [ ] **TODO** — Flutter app distribution (Play Store / App Store)
- [ ] **TODO** — Monitoring / observability (no Sentry or log aggregation yet)
- [ ] **TODO** — Rate limiting
- [ ] **TODO** — Database backup strategy

---

## Security (Critical Blockers)

- [x] **DONE** — JWT authentication (tokens issued, parsed, identity extracted)
- [x] **DONE** — BCrypt password hashing
- [x] **DONE** — CORS configured (restricted to `localhost:*` and `*.vercel.app` in `SecurityConfig`)
- [ ] **CRITICAL — NOT DONE** — Spring Security RBAC is disabled (`SecurityConfig` has `.requestMatchers("/**").permitAll()` — every endpoint is publicly accessible without authentication)
- [ ] **CRITICAL — NOT DONE** — JWT secret is hardcoded in source code
- [ ] **CRITICAL — NOT DONE** — OTP is mock-only (in-memory, returned in API response, logged)
- [ ] **TODO** — Rate limiting on auth endpoints
- [ ] **TODO** — Input validation / request sanitization layer
- [ ] **TODO** — Security audit

---

## Testing

- [ ] **TODO** — Unit tests for services
- [ ] **TODO** — Integration tests for controllers
- [ ] **TODO** — Flutter widget / integration tests
- [ ] **TODO** — Dashboard component tests
- [ ] **TODO** — End-to-end tests

---

## Frontend Implementation Summary (verified 2026-09-28)

### Flutter (Retailer App)
| Screen | API Status |
|--------|-----------|
| Auth (login / signup / OTP) | Wired |
| Connect (wholesaler search + request) | Wired |
| Home / Retailer Dashboard | Wired (connection status, basic stats) |
| Connected Wholesalers (`/wholesalers`) | Wired |
| New Order (products, cart, checkout) | Wired |
| Orders list & detail | Wired |
| **Payments screen** | **Wired** (calls `POST /api/retailer/payments`, `GET /api/retailer/payments`, `GET /api/ledger/retailer`) |
| Account (profile / logout) | Shell (logout works) |

### Wholesaler Dashboard
| Page | Route | API Status |
|------|-------|-----------|
| Login / Signup | `/login`, `/signup` | Wired |
| Dashboard (KPI, territory, activity) | `/dashboard` | Wired |
| Activity feed | `/activity` | Wired |
| Sales drill-down | `/sales` | Wired |
| Orders list | `/orders` | Wired |
| Order detail (accept/reject/edit/invoice) | `/orders/:id` | Wired |
| Invoice preview + Tally export | `/invoices/:invoiceId` | Wired |
| Connection requests | `/connection-requests` | Wired |
| Categories + Category detail | `/categories`, `/categories/:categoryId` | Wired |
| Products (create + edit) | `/products/new`, `/products/edit/:id` | Wired |
| Business (product catalog, visibility) | `/business` | Wired |
| Retailers list + credit summary | `/retailers` | Wired |
| Retailer profile (statement, orders, credit) | `/retailers/:id` | Wired (Insights tab is UI placeholder) |
| Khatabook summary + dues | `/khatabook` | Wired |
| Retailer statement | `/khatabook/:retailerId` | Wired |
| **Payments (verify / confirm / reject)** | `/payments` | **Wired** |
| Analytics (all charts) | `/analytics` | **Wired** (full analytics service) |
| Settings (visibility + Tally ping) | `/settings` | Wired |
| Profile | `/profile` | Wired (read-only) |
