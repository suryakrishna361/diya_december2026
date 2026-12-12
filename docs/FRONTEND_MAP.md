# Diya B2B Platform — Frontend Map

Complete frontend architecture for the Flutter retailer mobile app and React wholesaler dashboard.  
**Last verified**: 2026-09-28

---

## Flutter Mobile App (`diya_frontend/`)

### Project Structure

```
diya_frontend/lib/
├── main.dart                         # App entry point + route definitions
├── config/
│   └── dio_client.dart              # Dio HTTP client with JWT interceptor + logging
├── screens/
│   ├── splash/splash_screen.dart    # Auth state check on launch
│   ├── auth/
│   │   ├── welcome_screen.dart
│   │   ├── login_screen.dart
│   │   └── signup_screen.dart
│   ├── connect/connect_screen.dart  # Wholesaler discovery + connection requests
│   ├── home/retailer_dashboard.dart # Retailer dashboard (connected wholesalers, stats)
│   ├── wholesaler/                  # Connected wholesalers list
│   ├── new_order/new_order_screen.dart # Browse products, cart, checkout
│   ├── orders/
│   │   ├── orders_screen.dart
│   │   └── order_detail_screen.dart
│   ├── payments/payments_screen.dart # Payments history + record payment (WIRED)
│   └── account/account_screen.dart  # Profile / logout
├── services/
│   ├── auth_service.dart
│   ├── product_service.dart
│   ├── cart_service.dart
│   ├── order_service.dart
│   ├── payment_service.dart         # POST /payments, GET /payments, GET /ledger/retailer
│   ├── connection_service.dart
│   └── wholesaler_discovery_service.dart
├── providers/                       # Riverpod state providers
│   ├── auth_provider.dart
│   ├── cart_provider.dart
│   ├── products_provider.dart
│   ├── approved_wholesalers_provider.dart
│   └── selected_wholesaler_provider.dart
├── models/
│   ├── cart/
│   ├── orders/
│   ├── products/
│   ├── connections/
│   └── common/page_response.dart    # Generic paginated response wrapper
└── widgets/                         # Reusable UI components
```

### Technology Stack

| Concern | Library / Version |
|---------|-------------------|
| Framework | Flutter 3.5.0+ |
| State management | Riverpod 2.6.1 |
| HTTP client | Dio 5.9.0 |
| Secure token storage | flutter_secure_storage 9.2.4 |
| Image picking | image_picker 1.1.2 |
| Platforms | Android, iOS, Web, Windows, Linux, macOS |

### Screens & Routes

| Screen | File | Route | API Status |
|--------|------|-------|-----------|
| Splash | `screens/splash/splash_screen.dart` | `/splash` | Reads JWT from secure storage via `authProvider` |
| Welcome | `screens/auth/welcome_screen.dart` | `/welcome` | Static |
| Login | `screens/auth/login_screen.dart` | `/login` | `POST /api/auth/login` |
| Signup | `screens/auth/signup_screen.dart` | `/signup` | OTP flow + `POST /api/auth/register-retailer` |
| Retailer Dashboard | `screens/home/retailer_dashboard.dart` | `/home` | Connection status, wholesaler cards |
| Connect | `screens/connect/connect_screen.dart` | `/connect` | `GET /api/retailer/wholesalers/search`, `POST /api/retailer/connections/request` |
| Connected Wholesalers | `screens/wholesaler/` | `/wholesalers` | `GET /api/retailer/connections/approved` |
| New Order | `screens/new_order/new_order_screen.dart` | `/new-order` | Products, cart, checkout — all wired |
| Orders | `screens/orders/orders_screen.dart` | `/orders` | `GET /api/retailer/orders` |
| Order Detail | `screens/orders/order_detail_screen.dart` | (Navigator.push) | `GET /api/retailer/orders/{orderId}` |
| **Payments** | `screens/payments/payments_screen.dart` | `/payments` | **`POST /api/retailer/payments`, `GET /api/retailer/payments`, `GET /api/ledger/retailer`** |
| Account | `screens/account/account_screen.dart` | `/account` | Logout (clears token) |

### Navigation

```
Splash
  ↓
Welcome
  ├─→ Login ──→ Retailer Dashboard (/home)
  └─→ Signup ──→ Retailer Dashboard (/home)

Bottom navigation (from /home):
  Home  |  Orders  |  Payments  |  Account

FAB → New Order (/new-order)
Optional: Connect screen (/connect) from dashboard quick actions
```

### Services Layer

#### `auth_service.dart`
| Method | Endpoint |
|--------|----------|
| `login(identifier, password)` | `POST /api/auth/login` |
| `registerRetailer(payload)` | `POST /api/auth/register-retailer` |
| `logout()` | Clears `jwt_token` from secure storage |
| `getToken()` | Reads from secure storage |

#### `product_service.dart`
| Method | Endpoint |
|--------|----------|
| `getProducts(wholesalerId, ...)` | `GET /api/retailer/products` |
| `getProductDetail(wholesalerId, productId)` | `GET /api/retailer/products/{productId}` |

#### `cart_service.dart`
| Method | Endpoint |
|--------|----------|
| `getCart(wholesalerId)` | `GET /api/retailer/cart?wholesalerId=uuid` |
| `addToCart(productId, quantity)` | `POST /api/retailer/cart/add` |
| `updateCart(productId, quantity)` | `PUT /api/retailer/cart/update` |
| `removeFromCart(productId)` | `DELETE /api/retailer/cart/remove/{productId}` |

#### `order_service.dart`
| Method | Endpoint |
|--------|----------|
| `checkout(req)` | `POST /api/retailer/orders/checkout` |
| `getRetailerOrders()` | `GET /api/retailer/orders` |
| `getRetailerOrderDetail(orderId)` | `GET /api/retailer/orders/{orderId}` |

#### `payment_service.dart`
| Method | Endpoint |
|--------|----------|
| `recordRetailerPayment(orderId, amount, mode, reference, note)` | `POST /api/retailer/payments` |
| `getRetailerPayments()` | `GET /api/retailer/payments` |
| `getRetailerLedgerEntries()` | `GET /api/ledger/retailer` |

#### `connection_service.dart`
| Method | Endpoint |
|--------|----------|
| `getApprovedWholesalers()` | `GET /api/retailer/connections/approved` |
| `myConnections()` | `GET /api/retailer/connections` |
| `requestConnection(wholesalerId)` | `POST /api/retailer/connections/request` |

#### `wholesaler_discovery_service.dart`
| Method | Endpoint |
|--------|----------|
| `searchWholesalers(q)` | `GET /api/retailer/wholesalers/search?q=query` |

### Networking — DioClient

**File**: `lib/config/dio_client.dart`

- **Base URL resolution**: `API_BASE_URL` dart-define → `https://diyadigital.in` (release) → `http://localhost:8081` (debug)
- **JWT interceptor** (`_AuthInterceptor`): reads `jwt_token` from `FlutterSecureStorage`, injects `Authorization: Bearer <token>`
- **Logging interceptor**: logs request path, response status, and errors in debug mode only
- **Timeouts**: 15s connect, 30s receive

### State Management (Riverpod)

| Provider | Purpose |
|----------|---------|
| `authProvider` | Current user auth state |
| `cartProvider` | Shopping cart per selected wholesaler |
| `productsProvider` | Product list state |
| `approvedWholesalersProvider` | Connected wholesalers list |
| `selectedWholesalerProvider` | Currently active wholesaler context |

---

## Wholesaler Dashboard (`DiyaWholesalerDashboard/`)

### Project Structure

```
DiyaWholesalerDashboard/
├── client/
│   ├── index.html
│   └── src/
│       ├── App.tsx                  # Router (Wouter) + AuthProvider + QueryClientProvider
│       ├── main.tsx                 # React entry point
│       ├── pages/                   # All page components (see table below)
│       ├── components/
│       │   ├── layout/              # Header, Sidebar, Layout wrapper
│       │   ├── analytics/           # Chart components
│       │   ├── orders/              # CreateOrderModal, ProductPicker
│       │   ├── payments/            # AddPaymentModal
│       │   ├── retailers/           # AddRetailerModal, RetailerTierBadge
│       │   └── ui/                  # 55+ Radix UI primitives
│       ├── services/                # Typed API service modules
│       ├── hooks/                   # React Query hooks
│       └── lib/
│           ├── axios.ts             # Axios instance: baseURL=VITE_API_BASE_URL, JWT from localStorage
│           ├── queryClient.ts       # TanStack Query client
│           └── utils.ts             # cn(), formatters, etc.
├── server/                          # Express scaffold (NOT the real API — Spring Boot is)
│   ├── app.ts
│   ├── routes.ts
│   └── storage.ts
└── shared/
    └── schema.ts                    # Drizzle schema (scaffold only, not used by app)
```

### Technology Stack

| Concern | Library / Version |
|---------|-------------------|
| Framework | React 19.2.0 + TypeScript 5.6.3 |
| Build tool | Vite 7.1.9 |
| Routing | Wouter 3.3.5 |
| Server state | TanStack Query 5.60.5 |
| HTTP client | Axios (shared instance in `lib/axios.ts`) |
| Forms | React Hook Form 7.66.0 + Zod 3.25.76 |
| UI | Radix UI + Tailwind CSS 4.1.14 |
| Charts | Recharts 2.15.4 |
| Themes | next-themes |

### Pages & Routes

All protected routes are rendered inside a `<Layout>` component (sidebar + header). No route-level auth guard wrapper exists in `App.tsx` — auth is enforced by the axios `401 → /login` redirect.

| Page | File | Route | API Status |
|------|------|-------|-----------|
| Landing | `pages/landing.tsx` | `/`, `/landing` | Static |
| Login | `pages/login.tsx` | `/login` | `POST /api/auth/login` |
| Signup | `pages/signup.tsx` | `/signup` | OTP + `POST /api/auth/register` |
| Dashboard | `pages/dashboard.tsx` | `/dashboard` | KPI, territory, activity — wired |
| Activity Feed | `pages/activity.tsx` | `/activity` | `GET /api/wholesaler/dashboard/activity` — wired |
| Sales Drill-down | `pages/sales.tsx` | `/sales` | Sales details by region/period — wired |
| Orders | `pages/orders.tsx` | `/orders` | Wholesaler order list — wired |
| Order Detail | `pages/order-detail.tsx` | `/orders/:id` | Accept/reject/status/edit/invoice — wired |
| Invoice Preview | `pages/invoice-preview.tsx` | `/invoices/:invoiceId` | Invoice + Tally export — wired |
| Connection Requests | `pages/connection-requests.tsx` | `/connection-requests` | Approve/reject — wired |
| Categories | `pages/categories.tsx` | `/categories` | Category CRUD — wired |
| Category Detail | `pages/CategoryDetailPage.tsx` | `/categories/:categoryId` | Category + subcategory management — wired |
| Add / Edit Product | `pages/product-new.tsx` | `/products/new`, `/products/edit/:id` | Full product form with HSN suggest — wired |
| Business (Products) | `pages/business.tsx` | `/business` | Product catalog, inline stock/MRP edit, visibility, bulk delete — wired |
| Retailers | `pages/retailers.tsx` | `/retailers` | Retailer list + credit summary per retailer — wired |
| Retailer Profile | `pages/retailer-profile.tsx` | `/retailers/:id` | Statement, orders, credit limit, block/unblock — wired (Insights tab is placeholder) |
| Khatabook | `pages/khatabook.tsx` | `/khatabook` | Ledger summary + retailer dues — wired |
| Retailer Statement | `pages/retailer-statement.tsx` | `/khatabook/:retailerId` | Full ledger statement — wired |
| **Payments** | `pages/payments.tsx` | `/payments` | **Pending payments, confirm/reject — wired** |
| **Analytics** | `pages/analytics.tsx` | `/analytics` | **All charts wired to real analytics endpoints** |
| Settings | `pages/settings.tsx` | `/settings` | Visibility mode + Tally ping — wired (notifications/security sections are UI-only) |
| Profile | `pages/profile.tsx` | `/profile` | Read-only user profile from auth context + settings — wired |
| Not Found | `pages/not-found.tsx` | `*` | Static |

### Services Layer

**Location**: `client/src/services/`

| File | API endpoints covered |
|------|-----------------------|
| `order.ts` | Orders list, detail, accept/reject/status/edit |
| `product.ts` | Product CRUD, visibility toggles, inline MRP/stock patch, retailer visibility |
| `category.ts` | Categories, subcategories, create/rename/delete |
| `connectionRequests.ts` | Pending requests, approve/reject |
| `retailer.ts` | Retailers list, credit summary, block/unblock, credit limit patch |
| `khatabook.ts` | Khatabook summary, retailer dues, statement |
| `payments.ts` | Pending payments, confirm, reject |
| `analytics.ts` | All `/api/analytics/*` sub-endpoints (summary, top-products, slow-products, top-retailers, sales-trend, month-retailers, order-status, orders-by-region, territory-performance) |
| `wholesalerSettings.ts` | Visibility mode GET/PUT |

### API Client

**File**: `client/src/lib/axios.ts`

- `baseURL`: `import.meta.env.VITE_API_BASE_URL` (env var — `/api` in production, `http://localhost:8081/api` in dev)
- **Request interceptor**: skips token for public auth endpoints; reads JWT from `localStorage` key `token`, injects `Authorization: Bearer`
- **Response interceptor**: on 401 (not public endpoint) → clears token, redirects to `/login`. **403 is NOT treated as logout** — handled in-page

### Express Server Note

`DiyaWholesalerDashboard/server/` is a Replit-generated Express + Drizzle scaffold. It serves static files in production but has **no real API routes**. All business API calls go to the Spring Boot backend. The Drizzle schema in `shared/schema.ts` is unused by the running application.

---

## Integration Summary

| Layer | Flutter ↔ Backend | Dashboard ↔ Backend |
|-------|-------------------|--------------------|
| Base URL | `DioClient._resolveBaseUrl()` | `VITE_API_BASE_URL` env var |
| Auth token storage | `FlutterSecureStorage` key `jwt_token` | `localStorage` key `token` |
| Token injection | `_AuthInterceptor` (Dio interceptor) | Axios request interceptor |
| 401 handling | (handled per service) | Axios response interceptor → redirect to `/login` |
| Retailer routes | `/api/retailer/**` | — |
| Wholesaler routes | — | `/api/wholesaler/**` |
