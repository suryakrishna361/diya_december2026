# Diya B2B Platform — Database Schema

**Last verified**: 2026-09-28  
Database: PostgreSQL | ORM: Hibernate/JPA | Migrations: Flyway

---

## Entity Overview

16+ JPA entities. All primary keys are UUID (auto-generated via `@GeneratedValue`).

---

## 1. User

**Table**: `users`  
**Location**: `backend/.../entity/User.java`

| Field | Type | Constraints | Notes |
|-------|------|-------------|-------|
| `id` | UUID | PK | — |
| `phone` | String | Unique, Indexed | Optional — either phone or email required |
| `email` | String | Unique | Optional |
| `password` | String | Not null, @JsonIgnore | BCrypt hashed |
| `name` | String | — | Full name |
| `role` | Enum | Not null, Indexed | WHOLESALER, RETAILER, ADMIN |
| `isActive` | Boolean | Default: true | Soft delete flag |
| `createdAt` | LocalDateTime | Default: now() | — |
| `updatedAt` | LocalDateTime | Auto-update | — |

**Relationships**: OneToOne → `Retailer`; OneToOne → `Wholesaler`

---

## 2. Retailer

**Table**: `retailer_profiles`  
**Location**: `backend/.../entity/Retailer.java`

| Field | Type | Constraints | Notes |
|-------|------|-------------|-------|
| `id` | UUID | PK | — |
| `user_id` | UUID | FK → `users.id`, Unique, Nullable | Null for wholesaler-created invited retailers |
| `shopName` | String | — | Business / shop name |
| `address` | String | — | Street address |
| `city` | String | — | — |
| `state` | String | — | — |
| `phoneContact` | String | — | — |
| `gstNumber` | String | — | GST registration number |
| `creditLimit` | BigDecimal | — | Maximum credit the wholesaler extends |
| `accountStatus` | Enum/String | — | Account status flag |
| `notes` | String | — | Wholesaler's private notes about this retailer |
| `isActive` | Boolean | Default: true | — |

**Relationships**: OneToMany → `Connection`, `Cart`, `Order`, `Payment`, `LedgerEntry`

---

## 3. Wholesaler

**Table**: `wholesaler_profiles`  
**Location**: `backend/.../entity/Wholesaler.java`

| Field | Type | Constraints | Notes |
|-------|------|-------------|-------|
| `id` | UUID | PK | — |
| `user_id` | UUID | FK → `users.id`, Unique | One wholesaler per user |
| `handle` | String(50) | Unique, Indexed | @handle identifier |
| `inviteCode` | String(20) | Unique, Indexed | DIYA-XXXX format for private connections |
| `businessName` | String | Not null | — |
| `gstin` | String | — | GST number |
| `city` | String | Indexed | — |
| `state` | String | — | — |
| `pincode` | String(10) | Indexed | — |
| `address` | String(250) | — | Full address |
| `logoUrl` | String | — | Logo image URL |
| `visibilityMode` | Enum | Default: PUBLIC | PUBLIC (discoverable) or PRIVATE (invite-only) |
| `invoiceSequence` | Integer | Default: 0 | Counter for invoice number generation |
| `orderSequence` | Integer | Default: 0 | Counter for order number generation |
| `deliveryModel` | Enum | — | DELIVERY or PICKUP |
| `upiId` | String | — | UPI payment ID |
| `upiQrImage` | String | — | UPI QR code image URL |
| `categories` | List\<String\> | ElementCollection | Business category labels |
| `createdAt` | LocalDateTime | Default: now() | — |
| `updatedAt` | LocalDateTime | Auto-update | — |

**Relationships**: OneToMany → `Connection`, `Category`, `Product`, `Cart`, `Order`, `Payment`, `LedgerEntry`, `Invoice`

---

## 4. Connection

**Table**: `connections`  
**Location**: `backend/.../entity/Connection.java`

| Field | Type | Constraints | Notes |
|-------|------|-------------|-------|
| `id` | UUID | PK | — |
| `wholesaler_id` | UUID | FK | — |
| `retailer_id` | UUID | FK | — |
| `status` | Enum | Default: PENDING | PENDING, APPROVED, REJECTED, BLOCKED |
| `requestedAt` | LocalDateTime | Default: now() | — |
| `respondedAt` | LocalDateTime | — | Set when wholesaler acts |

**Unique constraint**: `(wholesaler_id, retailer_id)` — one connection record per pair

---

## 5. Category

**Table**: `categories`  
**Location**: `backend/.../entity/Category.java`

| Field | Type | Constraints | Notes |
|-------|------|-------------|-------|
| `id` | UUID | PK | — |
| `wholesaler_id` | UUID | FK | — |
| `name` | String | Not null | — |

**Unique constraint**: `(wholesaler_id, name)`  
**Relationships**: OneToMany → `SubCategory`, `Product`

---

## 6. SubCategory

**Table**: `subcategories`  
**Location**: `backend/.../entity/SubCategory.java`

| Field | Type | Constraints | Notes |
|-------|------|-------------|-------|
| `id` | UUID | PK | — |
| `category_id` | UUID | FK, Nullable | Parent category (null for nested sub-subcategories) |
| `parent_sub_id` | UUID | FK, Self-ref, Nullable | Parent subcategory (self-referential hierarchy) |
| `name` | String | Not null | — |

**Unique constraint**: `(parent_sub_id, name)`  
**Relationships**: Self-referential OneToMany (children); OneToMany → `Product`

---

## 7. Product

**Table**: `products`  
**Location**: `backend/.../entity/Product.java`

| Field | Type | Constraints | Notes |
|-------|------|-------------|-------|
| `id` | UUID | PK | — |
| `wholesaler_id` | UUID | FK | — |
| `category_id` | UUID | FK, Nullable | — |
| `subcategory_id` | UUID | FK, Nullable | — |
| `sku` | String | Indexed | Not globally unique — unique per wholesaler |
| `sequenceNumber` | Integer | — | Display order |
| `name` | String | — | — |
| `description` | String | — | — |
| `unit` | String | — | Legacy unit field |
| `baseUnit` | String | — | Base unit for stock (e.g., "pieces") |
| `sellingUnit` | String | — | Selling unit (e.g., "box") |
| `unitsPerSelling` | Integer | — | How many base units per selling unit |
| `price` | Double | — | Selling price |
| `mrp` | Double | — | Maximum Retail Price |
| `stock` | Integer | — | Available stock (**in base units**) |
| `reservedStock` | Integer | Default: 0 | Stock locked for pending orders (**in base units**) |
| `hsnCode` | String | — | HSN code for GST classification |
| `gstRate` | BigDecimal | — | GST rate percentage (e.g., 18.0) |
| `taxType` | Enum/String | — | Tax type classification |
| `priceIncludesTax` | Boolean | — | Whether `price` includes GST |
| `imageUrl` | String | — | Product image URL |
| `active` | Boolean | Default: true | Active/inactive flag |
| `visibleToRetailer` | Boolean | Default: true | Global visibility to all connected retailers |
| `tallyItemSynced` | Boolean | Default: false | Flag for future Tally product master sync (not yet implemented) |

**Unique constraint**: `(wholesaler_id, sku)`  
**Index**: `idx_product_sku` on `sku`

---

## 8. Cart

**Table**: `carts`

| Field | Type | Notes |
|-------|------|-------|
| `id` | UUID | PK |
| `wholesaler_id` | UUID | FK |
| `retailer_id` | UUID | FK |
| `createdAt` | LocalDateTime | — |
| `updatedAt` | LocalDateTime | — |

One cart per wholesaler-retailer pair. **Relationships**: OneToMany → `CartItem`

---

## 9. CartItem

**Table**: `cart_items`

| Field | Type | Notes |
|-------|------|-------|
| `id` | UUID | PK |
| `cart_id` | UUID | FK |
| `product_id` | UUID | FK |
| `quantity` | Integer | — |
| `priceAtTime` | Double | Price snapshot when item was added |
| `mrpAtTime` | Double | MRP snapshot when item was added |
| `stockSnapshot` | Integer | Stock snapshot when item was added |

---

## 10. Order

**Table**: `orders`  
**Location**: `backend/.../entity/Order.java`

| Field | Type | Constraints | Notes |
|-------|------|-------------|-------|
| `id` | UUID | PK | — |
| `wholesaler_id` | UUID | FK | — |
| `retailer_id` | UUID | FK | — |
| `orderNumber` | String | Unique, Not null | Auto-generated (wholesaler prefix + sequence) |
| `status` | Enum | Default: PLACED | PLACED, ACCEPTED, REJECTED, PACKING, DISPATCHED, DELIVERED, COMPLETED, CANCELLED |
| `paymentStatus` | Enum | Default: UNPAID | UNPAID, PARTIAL, PAID |
| `subtotal` | BigDecimal | precision 19, scale 2 | — |
| `taxAmount` | BigDecimal | precision 19, scale 2 | — |
| `deliveryCharge` | BigDecimal | precision 19, scale 2 | — |
| `totalAmount` | BigDecimal | precision 19, scale 2 | — |
| `paymentMode` | Enum/String | — | Set by wholesaler at acceptance |
| `creditDays` | Integer | — | Credit period in days (set at acceptance) |
| `dueDate` | LocalDateTime | — | Payment due date |
| `approvedCreditAmount` | BigDecimal | — | Credit amount approved by wholesaler |
| `creditDueDate` | LocalDateTime | — | Credit payment due date |
| `placedAt` | LocalDateTime | Default: now() | — |
| `acceptedAt` | LocalDateTime | — | — |
| `dispatchedAt` | LocalDateTime | — | — |
| `deliveredAt` | LocalDateTime | — | — |
| `cancelledAt` | LocalDateTime | — | — |
| `editedAt` | LocalDateTime | — | Last edit timestamp |
| `editedBy` | String | — | Identifier of who edited |
| `editReason` | String | — | Reason for edit |

---

## 11. OrderItem

**Table**: `order_items`

| Field | Type | Notes |
|-------|------|-------|
| `id` | UUID | PK |
| `order_id` | UUID | FK |
| `product_id` | UUID | FK, Nullable (null if product deleted) |
| `productIdSnapshot` | UUID | Not null — product ID at checkout |
| `productNameSnapshot` | String | Not null — product name at checkout |
| `unitSnapshot` | String | Not null — unit at checkout |
| `qty` | Integer | Current quantity (may differ from original if edited) |
| `originalQty` | Integer | Quantity at time of original order |
| `unitPriceSnapshot` | Double | Price per unit at checkout |
| `originalUnitPrice` | Double | Original price before any edit |
| `lineTotal` | Double | qty × unitPriceSnapshot |
| `originalLineTotal` | Double | Original line total before edit |

**Design note**: Snapshot fields ensure order history stays accurate even if product details are later changed.

---

## 12. Payment

**Table**: `payments`

| Field | Type | Notes |
|-------|------|-------|
| `id` | UUID | PK |
| `order_id` | UUID | FK, Nullable (standalone payments not tied to an order are allowed) |
| `wholesaler_id` | UUID | FK |
| `retailer_id` | UUID | FK |
| `amount` | BigDecimal | precision 19, scale 2 |
| `mode` | Enum | UPI, CASH, NEFT, NET_BANKING, RTGS |
| `status` | Enum | PENDING_VERIFICATION, CONFIRMED, REJECTED, FAILED |
| `reference` | String | UTR / transaction ID / UPI ref |
| `note` | String | — |
| `createdAt` | LocalDateTime | — |
| `confirmedAt` | LocalDateTime | — |
| `rejectedAt` | LocalDateTime | — |
| `confirmedBy` | String | Wholesaler identifier who confirmed |

---

## 13. LedgerEntry

**Table**: `ledger_entries`

| Field | Type | Notes |
|-------|------|-------|
| `id` | UUID | PK |
| `wholesaler_id` | UUID | FK |
| `retailer_id` | UUID | FK |
| `related_order_id` | UUID | FK, Nullable |
| `entryType` | Enum | DEBIT (retailer owes wholesaler) or CREDIT (retailer paid) |
| `amount` | BigDecimal | precision 19, scale 2 |
| `description` | String(500) | — |
| `entryDate` | LocalDateTime | Default: now() |

**Business logic**: Outstanding balance = Σ(DEBIT) − Σ(CREDIT) for a wholesaler-retailer pair

---

## 14. Invoice

**Table**: `invoices`

| Field | Type | Notes |
|-------|------|-------|
| `id` | UUID | PK |
| `invoiceNumber` | String | Unique |
| `order_id` | UUID | FK → `orders.id` |
| `retailer_id` | UUID | FK |
| `invoiceDate` | LocalDateTime | — |
| `status` | Enum/String | Invoice lifecycle status |
| `totalTaxable` | BigDecimal | Taxable amount before GST |
| `totalCgst` | BigDecimal | Total CGST |
| `totalSgst` | BigDecimal | Total SGST |
| `grandTotal` | BigDecimal | `totalTaxable + totalCgst + totalSgst` |
| `tallyExported` | Boolean | Default: false — prevents duplicate Tally export |
| `createdAt` | LocalDateTime | — |
| `updatedAt` | LocalDateTime | — |

**Known issue**: No unique constraint on `order_id` at DB level — service logic enforces one invoice per order, but the schema allows multiples.

---

## 15. InvoiceItem

**Table**: `invoice_items`

| Field | Type | Notes |
|-------|------|-------|
| `id` | UUID | PK |
| `invoice_id` | UUID | FK |
| `product_id` | UUID | FK |
| `quantitySellingUnit` | BigDecimal | Quantity in selling units |
| `quantityBaseUnit` | BigDecimal | Quantity in base units |
| `rate` | BigDecimal | Unit price |
| `taxableValue` | BigDecimal | qty × rate |
| `cgst` | BigDecimal | CGST for this line |
| `sgst` | BigDecimal | SGST for this line |
| `lineTotal` | BigDecimal | taxableValue + cgst + sgst |

---

## 16. HsnMaster

**Table**: `hsn_master`  
Populated via `HsnMasterDataLoader` at startup from a bundled dataset.

| Field | Type | Notes |
|-------|------|-------|
| `hsnCode` | String | PK |
| `description` | String | Product category description |
| `gstRate` | BigDecimal | Applicable GST rate |
| `keywords` | String | Search keywords for autocomplete |

---

## Entity Relationship Diagram

```
User (1) ─── (1) Wholesaler ─┬── (N) Category ─── (N) SubCategory (self-hierarchy)
     │                        │                         │
     └── (0/1) Retailer        ├── (N) Product ──────────┘
                               │       │
                               │   CartItem ─── Cart ─── Retailer
                               │       │
                               ├── (N) Connection ──── Retailer
                               │
                               ├── (N) Order ──┬── (N) OrderItem
                               │               ├── (N) Payment
                               │               ├── (N) LedgerEntry
                               │               └── (1) Invoice ─── (N) InvoiceItem
                               │
                               └── (N) LedgerEntry ──── Retailer
```

---

## Key Constraints Summary

| Constraint | Entities |
|-----------|---------|
| `users.phone` — unique | User |
| `users.email` — unique | User |
| `wholesaler_profiles.handle` — unique | Wholesaler |
| `wholesaler_profiles.inviteCode` — unique | Wholesaler |
| `wholesaler_profiles.user_id` — unique | Wholesaler |
| `retailer_profiles.user_id` — unique, nullable | Retailer |
| `connections(wholesaler_id, retailer_id)` — unique pair | Connection |
| `categories(wholesaler_id, name)` — unique per wholesaler | Category |
| `subcategories(parent_sub_id, name)` — unique per parent | SubCategory |
| `products(wholesaler_id, sku)` — unique SKU per wholesaler | Product |
| `orders.orderNumber` — unique | Order |
| `invoices.invoiceNumber` — unique | Invoice |
| `invoices.order_id` — **NOT unique at DB level** (known issue) | Invoice |

---

## Database Configuration

| Setting | Value |
|---------|-------|
| Profile | `application-prod.properties` in production |
| `ddl-auto` | `validate` (Hibernate validates schema against entities; no destructive changes) |
| Migrations | Flyway (`baseline-on-migrate=true`; `validate-on-migrate=true`) |
| Connection | Injected via `${SPRING_DATASOURCE_URL}`, `${SPRING_DATASOURCE_USERNAME}`, `${SPRING_DATASOURCE_PASSWORD}` |
| Pooling | HikariCP (Spring Boot default) |
| Schema | `public` (explicit in all Spring + Flyway config) |
