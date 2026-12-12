# Diya B2B Platform — Project Map

**Last verified**: 2026-09-28

---

## What Is Diya?

Diya is a B2B wholesale ordering platform for the Indian market. It digitizes the informal trade between **wholesalers** (who manage products, fulfill orders, maintain accounts) and **retailers** (who discover suppliers, place orders, make payments).

Think of it as: **WhatsApp ordering + Khatabook ledger + basic ERP** — all in one platform, accessible via a mobile app for retailers and a web dashboard for wholesalers.

---

## Repository Structure

```
DIYA-fullsystem/
├── backend/                         # Spring Boot REST API (shared backend)
│   └── src/main/java/com/diya/backend/
│       ├── config/                  # Security, JWT, CORS, HSN data loader
│       ├── controller/              # 29 REST controllers
│       ├── service/                 # Business logic layer
│       ├── entity/                  # 16+ JPA entities
│       ├── repository/              # Spring Data JPA repositories
│       ├── dto/                     # Request/response contracts
│       └── util/                    # Order prefix utility
│
├── diya_frontend/                   # Flutter mobile app (Retailer)
│   └── lib/
│       ├── config/dio_client.dart   # HTTP client + JWT interceptor
│       ├── screens/                 # 10+ screen files
│       ├── services/                # 7 API service classes
│       ├── providers/               # Riverpod state providers
│       ├── models/                  # Data models
│       └── widgets/                 # Reusable widgets
│
└── DiyaWholesalerDashboard/         # React web dashboard (Wholesaler)
    ├── client/src/
    │   ├── pages/                   # 24+ page components
    │   ├── components/              # Layout + 55+ Radix UI components
    │   ├── services/                # API service modules
    │   ├── hooks/                   # TanStack Query hooks
    │   └── lib/                     # axios.ts, queryClient.ts, utils
    ├── server/                      # Express scaffold (NOT the real API)
    └── shared/schema.ts             # Drizzle schema (scaffold only, unused)
```

---

## Technology Stack

### Backend (`backend/`)
| Concern | Tech |
|---------|------|
| Framework | Spring Boot 3.5.7 |
| Language | Java 17 |
| Database | PostgreSQL via JPA/Hibernate |
| Migrations | Flyway |
| Security | Spring Security + JWT (jjwt 0.11.5) + BCrypt |
| Build | Maven |
| Key libs | Lombok, Apache Commons Lang |

### Flutter Frontend (`diya_frontend/`)
| Concern | Tech |
|---------|------|
| Framework | Flutter 3.5.0+ / Dart |
| State | Riverpod 2.6.1 |
| HTTP | Dio 5.9.0 |
| Token storage | flutter_secure_storage 9.2.4 |
| Platforms | Android, iOS, Web, Windows, Linux, macOS |

### Wholesaler Dashboard (`DiyaWholesalerDashboard/`)
| Concern | Tech |
|---------|------|
| Framework | React 19.2.0 + TypeScript 5.6.3 |
| Build | Vite 7.1.9 |
| Routing | Wouter 3.3.5 |
| Server state | TanStack Query 5.60.5 |
| HTTP | Axios |
| UI | Radix UI + Tailwind CSS 4.1.14 |
| Forms | React Hook Form + Zod |
| Charts | Recharts |

---

## Core Modules

### 1. Authentication

**Backend**: `AuthController`, `RetailerLoginController`, `AuthService`, `OtpService`, `JwtUtil`, `JwtAuthFilter`

- OTP-based registration (mock — OTP returned in API response, not sent via SMS)
- Email or phone + password login
- JWT issued with subject (identifier) + role claim; expiry 10 hours
- Flutter stores token in `FlutterSecureStorage`; Dashboard in `localStorage`
- **⚠️ Spring Security RBAC is currently disabled** (`permitAll("/**")`) — critical blocker

### 2. Connection Management

**Backend**: `RetailerConnectionController`, `WholesalerConnectionController`, `RetailerWholesalerDiscoveryController`, `ConnectionService`

- Retailers search wholesalers by business name or invite code
- Retailers send connection requests → Wholesalers approve / reject / block
- Connection statuses: PENDING, APPROVED, REJECTED, BLOCKED
- Wholesaler visibility: PUBLIC (discoverable in search) or PRIVATE (invite code only)
- Products from a wholesaler are only visible to retailers with APPROVED connections

### 3. Product Catalog

**Backend**: `WholesalerProductController`, `RetailerProductController`, `CategoryController`, `SubCategoryController`, `PublicCatalogController`, `HsnSuggestController`, `ProductService`, `CategoryService`, `SubCategoryService`

- Wholesaler-owned hierarchical categories: Category → SubCategory (self-referential nesting)
- Full product CRUD with: price, MRP, stock (base units), HSN code, GST rate, base/selling unit conversion, visibility flags
- Products gated behind connection approval for retailers
- HSN code autocomplete via `GET /api/hsn/suggest` from pre-loaded `hsn_master` table
- Public product catalog for unauthenticated browsing

### 4. Cart & Orders

**Backend**: `RetailerCartController`, `RetailerOrderController`, `WholesalerOrderController`, `OrderService`

- Separate cart per wholesaler-retailer pair (multi-wholesaler support)
- Retailer checks out cart → Order created with status PLACED
- Wholesaler can also create orders directly on behalf of a retailer
- Order lifecycle: PLACED → ACCEPTED → PACKING → DISPATCHED → DELIVERED → COMPLETED (or REJECTED / CANCELLED)
- Wholesaler can accept with credit terms (`paymentMode`, `creditDays`) or edit order items
- Price, product name, and unit snapshots stored at checkout — immutable to future product edits
- Reserved stock system prevents overselling during pending orders

### 5. Payments & Ledger (Khatabook)

**Backend**: `RetailerPaymentController`, `WholesalerPaymentController`, `LedgerController`, `PaymentService`, `KhatabookService`, `LedgerService`

- Retailer records payment (UPI, CASH, NEFT, NET_BANKING, RTGS) with optional reference/note
- Wholesaler verifies and confirms or rejects
- Ledger system (Khatabook-style):
  - DEBIT entry created when order is accepted (retailer owes wholesaler)
  - CREDIT entry created when payment is confirmed
  - Outstanding balance = Σ(DEBIT) − Σ(CREDIT) per pair
- Retailer credit limit tracking per retailer profile
- Wholesaler can view per-retailer statement and overall dues

### 6. Invoice & Tally Integration

**Backend**: `InvoiceController`, `TallyController`, `InvoiceService`, `TallyGatewayService`, `TallyLedgerService`, `TallyVoucherExportService`

- Invoice finalization: computes CGST/SGST per item using product `gstRate`, stores `Invoice` + `InvoiceItem` records
- Dashboard shows invoice preview with per-item GST breakdown
- Tally export flow:
  1. Checks Tally connectivity (`GET /api/tally/ping` → POST XML to `http://localhost:9000`)
  2. Auto-creates Tally ledger masters (party under Sundry Debtors, Sales, Output CGST, Output SGST)
  3. Posts a summary-level sales voucher XML to Tally
  4. Marks `invoice.tallyExported = true` to prevent duplicates
- **Known limitations**: Tally URL is hardcoded; voucher has no per-item inventory lines; no product master sync; no IGST handling

### 7. Analytics & Dashboard

**Backend**: `DashboardController`, `AnalyticsController`, `WholesalerBusinessAnalyticsController`, `DashboardService`, `AnalyticsService`

- Dashboard KPI cards: total orders, revenue, active retailers count
- Activity feed: recent orders, payments, connections
- Sales drill-down by region and time period
- Analytics page (all charts wired to real backend): sales trend, top products, slow-moving products, top retailers by revenue, monthly retailer breakdown, orders by region, territory performance
- Territory stats partially use hardcoded labels in backend

---

## Core Business Flows

### Authentication Flow
```
1. User enters phone → POST /api/auth/send-otp
2. OTP returned in response (demo/dev mode) → POST /api/auth/verify-otp
3. Register → POST /api/auth/register (wholesaler) or /register-retailer (retailer)
4. JWT returned → stored securely (FlutterSecureStorage or localStorage)
5. All subsequent requests: Authorization: Bearer <token>
```

### Connection Flow
```
1. Retailer searches → GET /api/retailer/wholesalers/search?q=<name or inviteCode>
2. Retailer requests → POST /api/retailer/connections/request
3. Wholesaler views pending → GET /api/wholesaler/connections/requests
4. Wholesaler approves → PUT /api/wholesaler/connections/{id} { "status": "APPROVED" }
5. Retailer now sees wholesaler's products
```

### Order Flow
```
1. Retailer browses → GET /api/retailer/products?wholesalerId=<id>
2. Retailer adds to cart → POST /api/retailer/cart/add
3. Retailer checks out → POST /api/retailer/orders/checkout
4. Order created (PLACED) → stock reserved
5. Wholesaler accepts → POST /api/wholesaler/orders/{id}/accept (sets credit terms, creates DEBIT ledger entry)
6. Wholesaler progresses: packing → dispatch → deliver → complete
7. Retailer or wholesaler can cancel at appropriate stages
```

### Payment Flow
```
1. Retailer records payment → POST /api/retailer/payments { orderId, amount, mode, reference }
2. Status: PENDING_VERIFICATION
3. Wholesaler views → GET /api/wholesaler/payments/pending
4. Wholesaler confirms → POST /api/wholesaler/payments/{id}/confirm
5. CREDIT ledger entry created → outstanding balance reduced
6. Order paymentStatus updated (PARTIAL or PAID)
```

### Invoice & Tally Flow
```
1. Wholesaler finalizes invoice → POST /api/invoices/{orderId}/finalize
2. InvoiceService computes CGST/SGST per item, stores Invoice + InvoiceItems
3. Dashboard shows invoice preview → GET /api/invoices/{invoiceId}
4. Wholesaler clicks "Export to Tally"
5. System pings Tally → creates ledger masters → posts sales voucher XML
6. invoice.tallyExported = true (prevents re-export)
```

---

## Key Design Decisions

1. **Shared backend**: Both Flutter (retailer) and React dashboard (wholesaler) use the same Spring Boot API — separated by `/api/retailer/**` and `/api/wholesaler/**` path prefixes
2. **Multi-wholesaler carts**: Retailers can connect to multiple wholesalers simultaneously; each gets an isolated cart
3. **Price snapshots**: `OrderItem` stores name, unit, and price at checkout — order history is immutable to product changes
4. **Ledger separate from payments**: `LedgerEntry` (DEBIT/CREDIT accounting) is a separate concept from `Payment` records — follows Khatabook-style double-entry bookkeeping
5. **Connection gating**: Product visibility is enforced based on APPROVED connection status — retailers cannot browse unapproved wholesalers' catalogs
6. **Base unit inventory**: Stock is stored in base units; `unitsPerSelling` converts for display and invoicing
7. **Tally integration**: Optional accounting export to locally running Tally software (common among Indian SME wholesalers)
8. **Express scaffold is unused**: `DiyaWholesalerDashboard/server/` is a Replit scaffold with no real API routes — Spring Boot is the only backend

---

## File Locations Quick Reference

| What | Where |
|------|-------|
| Backend controllers | `backend/src/main/java/com/diya/backend/controller/` |
| Backend entities | `backend/src/main/java/com/diya/backend/entity/` |
| Backend services | `backend/src/main/java/com/diya/backend/service/` |
| Backend DTOs | `backend/src/main/java/com/diya/backend/dto/` |
| Security config | `backend/src/main/java/com/diya/backend/config/SecurityConfig.java` |
| JWT utility | `backend/src/main/java/com/diya/backend/config/JwtUtil.java` |
| Prod DB config | `backend/src/main/resources/application-prod.properties` |
| Flutter screens | `diya_frontend/lib/screens/` |
| Flutter services | `diya_frontend/lib/services/` |
| Flutter HTTP client | `diya_frontend/lib/config/dio_client.dart` |
| Dashboard pages | `DiyaWholesalerDashboard/client/src/pages/` |
| Dashboard services | `DiyaWholesalerDashboard/client/src/services/` |
| Dashboard API client | `DiyaWholesalerDashboard/client/src/lib/axios.ts` |
| CI/CD pipeline | `.github/workflows/deploy.yml` |
| Cursor rules | `docs/CURSOR_RULES.md` |
| Engineering standards | `docs/ENGINEERING_STANDARDS.md` |
