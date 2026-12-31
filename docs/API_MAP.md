# Diya B2B Platform — API Map

Complete REST API endpoint reference.  
**Last verified**: 2026-09-28

## Base URL

| Environment | URL |
|-------------|-----|
| Development | `http://localhost:8081` |
| Production | `https://diyadigital.in` (backend direct) |
| Dashboard (proxied) | `/api` (via GCP reverse proxy) |

## Authentication Header

All protected endpoints require:
```
Authorization: Bearer <jwt_token>
```

## Standard Response Format

Many endpoints (especially auth) use this wrapper:
```json
{ "success": boolean, "message": "string", "data": <object> }
```
Note: Not all endpoints use this wrapper. Many GETs return entities/DTOs directly.

---

## Authentication

| Method | Endpoint | Request Body | Response | Auth |
|--------|----------|--------------|----------|------|
| POST | `/api/auth/send-otp` | `{ "phone": "9876543210" }` | `{ "success": bool, "message": string, "otp": string }` ← OTP returned in body (dev mock) | Public |
| POST | `/api/auth/verify-otp` | `{ "phone": "9876543210", "otp": "123456" }` | `{ "success": bool, "message": string }` | Public |
| POST | `/api/auth/register` | `RegisterWholesalerRequest` | `{ "success": bool, "data": AuthResponse }` | Public |
| POST | `/api/auth/register-retailer` | `RegisterRetailerRequest` | `{ "success": bool, "data": AuthResponse }` | Public |
| POST | `/api/auth/login` | `{ "identifier": string, "password": string }` | `{ "success": bool, "data": AuthResponse }` | Public |

**AuthResponse** returns JWT token + user fields (not wrapped as `{ user: ... }`).

---

## Retailer — Wholesaler Discovery

| Method | Endpoint | Params | Response | Auth |
|--------|----------|--------|----------|------|
| GET | `/api/retailer/wholesalers/search` | `?q=<name or inviteCode>` | `List<WholesalerSearchDTO>` | Public |

---

## Retailer — Connections

| Method | Endpoint | Body | Response | Auth |
|--------|----------|------|----------|------|
| POST | `/api/retailer/connections/request` | `{ "wholesalerId": "uuid" }` | `ConnectionResponseDTO` | Retailer |
| GET | `/api/retailer/connections` | — | `List<ConnectionResponseDTO>` | Retailer |
| GET | `/api/retailer/connections/approved` | — | `List<ConnectionResponseDTO>` | Retailer |

---

## Retailer — Products

| Method | Endpoint | Params | Response | Auth |
|--------|----------|--------|----------|------|
| GET | `/api/retailer/products` | `?wholesalerId=uuid&search=string&categoryId=uuid&subcategoryId=uuid&page=0&size=20` | `Page<ProductResponseDTO>` | Retailer |
| GET | `/api/retailer/products/{productId}` | `?wholesalerId=uuid` | `ProductDetailDTO` | Retailer |

---

## Retailer — Cart

| Method | Endpoint | Body | Response | Auth |
|--------|----------|------|----------|------|
| GET | `/api/retailer/cart` | `?wholesalerId=uuid` | `CartDTO` | Retailer |
| POST | `/api/retailer/cart/add` | `{ "productId": "uuid", "quantity": int }` | `CartDTO` | Retailer |
| PUT | `/api/retailer/cart/update` | `{ "productId": "uuid", "quantity": int }` | `CartDTO` | Retailer |
| DELETE | `/api/retailer/cart/remove/{productId}` | — | `CartDTO` | Retailer |

---

## Retailer — Orders

| Method | Endpoint | Body | Response | Auth |
|--------|----------|------|----------|------|
| POST | `/api/retailer/orders/checkout` | `{ "wholesalerId": "uuid", "deliveryAddress": string, "note"?: string }` | `OrderCheckoutResponse` | Retailer |
| GET | `/api/retailer/orders` | — | `List<OrderListItemDTO>` | Retailer |
| GET | `/api/retailer/orders/{orderId}` | — | `RetailerOrderDetailDTO` | Retailer |
| POST | `/api/retailer/orders/{orderId}/cancel` | — | `Order` | Retailer |

---

## Retailer — Payments

| Method | Endpoint | Body | Response | Auth |
|--------|----------|------|----------|------|
| POST | `/api/retailer/payments` | `{ "orderId": "uuid", "amount": double, "mode": "UPI\|CASH\|NEFT\|NET_BANKING\|RTGS", "reference"?: string, "note"?: string }` | `Payment` | Retailer |
| GET | `/api/retailer/payments` | — | `List<Payment>` | Retailer |

---

## Wholesaler — Retailers

| Method | Endpoint | Body | Response | Auth |
|--------|----------|------|----------|------|
| POST | `/api/wholesaler/retailers` | `WholesalerCreateRetailerRequest` (name, phone, shopName, etc.) | `Retailer` | Wholesaler |

---

## Wholesaler — Products

| Method | Endpoint | Body / Params | Response | Auth |
|--------|----------|---------------|----------|------|
| POST | `/api/wholesaler/products` | `ProductCreateRequest` | `ProductResponseDTO` | Wholesaler |
| GET | `/api/wholesaler/products` | `?page=0&size=20&search=string&categoryId=uuid&subcategoryId=uuid` | `Page<ProductResponseDTO>` | Wholesaler |
| GET | `/api/wholesaler/products/{id}` | — | `ProductResponseDTO` | Wholesaler |
| PUT | `/api/wholesaler/products/{id}` | `ProductUpdateRequest` | `ProductResponseDTO` | Wholesaler |

---

## Wholesaler — Categories

| Method | Endpoint | Body | Response | Auth |
|--------|----------|------|----------|------|
| POST | `/api/wholesaler/categories` | `CategoryCreateRequest` | `Category` | Wholesaler |
| GET | `/api/wholesaler/categories` | — | `List<Category>` | Wholesaler |
| GET | `/api/wholesaler/categories/tree` | — | `List<CategoryTreeDTO>` | Wholesaler |
| PUT | `/api/wholesaler/categories/{id}` | `CategoryUpdateRequest` | `Category` | Wholesaler |
| DELETE | `/api/wholesaler/categories/{id}` | — | `{ "success": bool }` | Wholesaler |

---

## Wholesaler — SubCategories

| Method | Endpoint | Body | Response | Auth |
|--------|----------|------|----------|------|
| POST | `/api/wholesaler/subcategories` | `SubCategoryCreateRequest` | `SubCategoryDTO` | Wholesaler |
| GET | `/api/wholesaler/subcategories/category/{categoryId}` | — | `List<SubCategoryDTO>` | Wholesaler |
| GET | `/api/wholesaler/subcategories/children/{parentId}` | — | `List<SubCategoryDTO>` | Wholesaler |
| PUT | `/api/wholesaler/subcategories/{id}` | `SubCategoryUpdateRequest` | `SubCategoryDTO` | Wholesaler |
| DELETE | `/api/wholesaler/subcategories/{id}` | — | `{ "success": bool }` | Wholesaler |

---

## Wholesaler — Connections

| Method | Endpoint | Body | Response | Auth |
|--------|----------|------|----------|------|
| GET | `/api/wholesaler/connections` | — | `List<ConnectionResponseDTO>` | Wholesaler |
| GET | `/api/wholesaler/connections/requests` | — | `List<ConnectionResponseDTO>` (PENDING only) | Wholesaler |
| PUT | `/api/wholesaler/connections/{connectionId}` | `{ "status": "APPROVED\|REJECTED\|BLOCKED" }` | `ConnectionResponseDTO` | Wholesaler |

---

## Wholesaler — Orders

| Method | Endpoint | Body | Response | Auth |
|--------|----------|------|----------|------|
| GET | `/api/wholesaler/orders` | `?status=string&search=string&dateRange=string&page=int&size=int` | `List<OrderListItemDTO>` | Wholesaler |
| POST | `/api/wholesaler/orders` | `WholesalerCreateOrderRequest` | `Order` | Wholesaler |
| GET | `/api/wholesaler/orders/{orderId}` | — | `WholesalerOrderDetailDTO` | Wholesaler |
| POST | `/api/wholesaler/orders/{orderId}/accept` | `WholesalerOrderAcceptRequest?` (`paymentMode`, `paidNow?`, `creditDays?`); query `?force=false` | `{ success, forced, warnings, order }` | Wholesaler |
| POST | `/api/wholesaler/orders/{orderId}/reject` | — | `Order` | Wholesaler |
| POST | `/api/wholesaler/orders/{orderId}/packing` | — | `Order` | Wholesaler |
| POST | `/api/wholesaler/orders/{orderId}/dispatch` | — | `Order` | Wholesaler |
| POST | `/api/wholesaler/orders/{orderId}/deliver` | — | `Order` | Wholesaler |
| POST | `/api/wholesaler/orders/{orderId}/complete` | — | `Order` | Wholesaler |
| POST | `/api/wholesaler/orders/{orderId}/cancel` | — | `Order` | Wholesaler |
| POST | `/api/wholesaler/orders/{orderId}/edit` | `WholesalerOrderEditRequest` (items/quantities) | `Order` | Wholesaler |
| GET | `/api/wholesaler/orders/retailer/{retailerId}/recently-ordered` | `?limit=10` | `List<RecentlyOrderedItemDTO>` | Wholesaler |
| GET | `/api/wholesaler/orders/retailer/{retailerId}/templates` | — | `List<OrderTemplateDTO>` | Wholesaler |
| POST | `/api/wholesaler/orders/retailer/{retailerId}/templates` | `{ name, description?, items: [{productId, quantity}] }` | `OrderTemplateDTO` | Wholesaler |
| DELETE | `/api/wholesaler/orders/templates/{templateId}` | — | `void` | Wholesaler |
| POST | `/api/wholesaler/orders/templates/{templateId}/use` | — | `void` | Wholesaler |

**RecentlyOrderedItemDTO**: Contains product details (id, name, SKU, category, price, stock) + ordering history (lastOrderedQuantity, lastOrderedDate, totalOrderCount). Sorted by frequency (most ordered first).

**OrderTemplateDTO**: Contains template metadata (id, name, description, type=AUTO_DETECTED|MANUAL) + items array (productId, productName, quantity, category). Auto-detected templates include "Frequent Restock" (products ordered in 50%+ of orders) and "Repeat Last Order".

---

## Wholesaler — Payments

| Method | Endpoint | Body | Response | Auth |
|--------|----------|------|----------|------|
| GET | `/api/wholesaler/payments` | — | `List<Payment>` | Wholesaler |
| GET | `/api/wholesaler/payments/pending` | — | `List<Payment>` | Wholesaler |
| POST | `/api/wholesaler/payments/{paymentId}/confirm` | — | `Payment` | Wholesaler |
| POST | `/api/wholesaler/payments/{paymentId}/reject` | `{ "reason"?: string }` | `Payment` | Wholesaler |

---

## Wholesaler — Dashboard

| Method | Endpoint | Response | Auth |
|--------|----------|----------|------|
| GET | `/api/wholesaler/dashboard/kpi` | `DashboardKpiDTO` | Wholesaler |
| GET | `/api/wholesaler/dashboard/territory` | `TerritoryDTO` (partially hardcoded labels) | Wholesaler |
| GET | `/api/wholesaler/dashboard/activity` | `List<ActivityItemDTO>` | Wholesaler |

---

## Wholesaler — Settings

| Method | Endpoint | Body | Response | Auth |
|--------|----------|------|----------|------|
| GET | `/api/wholesaler/settings` | — | `WholesalerSettingsDTO` | Wholesaler |
| PUT | `/api/wholesaler/settings` | `WholesalerSettingsDTO` | `WholesalerSettingsDTO` | Wholesaler |
| GET | `/api/wholesaler/settings/visibility` | — | `{ "visibilityMode": "PUBLIC\|PRIVATE" }` | Wholesaler |
| PUT | `/api/wholesaler/settings/visibility` | `{ "visibilityMode": "PUBLIC\|PRIVATE" }` | `{ "visibilityMode": "PUBLIC\|PRIVATE" }` | Wholesaler |

---

## Analytics

All analytics endpoints are consumed by the dashboard analytics page via `client/src/services/analytics.ts`.

| Method | Endpoint | Params | Auth |
|--------|----------|--------|------|
| GET | `/api/analytics/summary` | `?region=&period=` | Wholesaler |
| GET | `/api/analytics/top-products` | `?limit=&region=&period=` | Wholesaler |
| GET | `/api/analytics/slow-products` | `?days=&limit=&region=&period=` | Wholesaler |
| GET | `/api/analytics/top-retailers` | `?limit=&region=&period=` | Wholesaler |
| GET | `/api/analytics/sales-trend` | `?granularity=&region=&period=` | Wholesaler |
| GET | `/api/analytics/month-retailers` | `?year=&month=&region=&page=&size=` | Wholesaler |
| GET | `/api/analytics/monthly-sales` | — | Wholesaler |
| GET | `/api/analytics/order-status` | — | Wholesaler |
| GET | `/api/analytics/orders-by-region` | `?period=` | Wholesaler |
| GET | `/api/analytics/territory-performance` | — | Wholesaler |
| GET | `/api/analytics/wholesaler/summary` | — | Wholesaler |
| GET | `/api/analytics/wholesaler/monthly-sales` | — | Wholesaler |
| GET | `/api/analytics/retailer/summary` | — | Retailer |

---

## Ledger

| Method | Endpoint | Params / Body | Auth |
|--------|----------|---------------|------|
| GET | `/api/ledger/wholesaler` | `?fromDate=yyyy-MM-dd&toDate=yyyy-MM-dd&type=DEBIT\|CREDIT` | Wholesaler |
| GET | `/api/ledger/wholesaler/summary` | — | Wholesaler |
| GET | `/api/ledger/wholesaler/retailers` | — | Wholesaler |
| GET | `/api/ledger/wholesaler/retailers/credit-overview` | — | Wholesaler |
| POST | `/api/ledger/wholesaler/record-payment` | `RecordPaymentRequest` | Wholesaler |
| GET | `/api/ledger/wholesaler/retailer/{retailerId}/statement` | — | Wholesaler |
| GET | `/api/ledger/wholesaler/retailer/{retailerId}/outstanding` | — | Wholesaler |
| GET | `/api/ledger/wholesaler/retailer/{retailerId}/credit-summary` | — | Wholesaler |
| GET | `/api/ledger/retailer` | `?fromDate=yyyy-MM-dd&toDate=yyyy-MM-dd&type=DEBIT\|CREDIT` | Retailer |

---

## Invoices

| Method | Endpoint | Body | Response | Auth |
|--------|----------|------|----------|------|
| POST | `/api/invoices/{orderId}/finalize` | — | `InvoiceFinalizeResponse` | Wholesaler |
| GET | `/api/invoices/{invoiceId}` | — | `InvoicePreviewDTO` | Wholesaler |
| POST | `/api/invoices/{invoiceId}/export-tally` | — | `{ "success": bool, "message": string }` | Wholesaler |

---

## Tally

| Method | Endpoint | Response | Auth |
|--------|----------|----------|------|
| GET | `/api/tally/ping` | `{ "connected": bool, "companyName"?: string }` | Wholesaler |
| GET | `/api/tally/export/{invoiceId}` | `{ "success": bool }` | Wholesaler |

**Note**: Tally must be running locally at `http://localhost:9000`. URL is hardcoded in `TallyGatewayService`.

---

## HSN

| Method | Endpoint | Params | Response | Auth |
|--------|----------|--------|----------|------|
| GET | `/api/hsn/suggest` | `?q=<productName>` | `List<HsnSuggestResponse>` | Public |

---

## Public Catalog

| Method | Endpoint | Params | Response | Auth |
|--------|----------|--------|----------|------|
| GET | `/api/catalog/products` | `?q=string&page=0&size=20&categoryId=uuid` | `Page<ProductResponseDTO>` | Public |
| GET | `/api/catalog/products/by-sku/{sku}` | — | `ProductResponseDTO` | Public |

---

## Region

| Method | Endpoint | Response | Auth |
|--------|----------|----------|------|
| GET | `/api/regions` | `List<string>` (unique cities from retailer profiles) | Wholesaler |

---

## Users (Admin)

| Method | Endpoint | Body | Response | Auth |
|--------|----------|------|----------|------|
| POST | `/api/users/register` | `UserDTO` | `User` | Public |
| GET | `/api/users/all` | — | `List<User>` | Authenticated |
| GET | `/api/users/{id}` | — | `User` | Authenticated |

---

## Test Endpoints (Dev Only)

| Method | Endpoint | Auth |
|--------|----------|------|
| GET | `/api/test` | Public |
| GET | `/api/retailer/test` | Retailer |
| GET | `/api/wholesaler/test` | Wholesaler |

---

## CORS Configuration

Configured in `backend/src/main/java/com/diya/backend/config/SecurityConfig.java`:

- **Current (temporary)**: `allowedOriginPatterns("*")` — all origins accepted
- **Intended**: restrict to `http://localhost:*` and `https://*.vercel.app`
- Some controllers also declare `@CrossOrigin(origins="*")` which overrides the global config locally

> **Warning**: `SecurityConfig` is currently in `permitAll("/**")` mode — no endpoint enforces authentication at the Spring Security layer.
