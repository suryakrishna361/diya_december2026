# DIYA Platform — Engineering Roadmap
### From Current State → Production-Grade → Tally Integration

> Written from first principles after a full codebase audit.  
> Every item in this document is grounded in actual code, actual file paths, and actual line numbers.  
> Follow phases in order. Do not skip Phase 0.

---

## Table of Contents

1. [Current State Assessment](#current-state-assessment)
2. [Phase 0 — Security Foundation](#phase-0--security-foundation-week-1)
3. [Phase 1 — Bug Fixes & Correctness](#phase-1--bug-fixes--correctness-week-2)
4. [Phase 2 — Complete Half-Built Features](#phase-2--complete-half-built-features-week-3--4)
5. [Phase 3 — Production Hardening](#phase-3--production-hardening-week-5--6)
6. [Phase 4 — Missing Features](#phase-4--missing-features-week-7--10)
7. [Phase 5 — Testing Strategy](#phase-5--testing-strategy-ongoing)
8. [Phase 6 — Tally Integration](#phase-6--tally-integration-week-11--14)
9. [Appendix A — Edge Cases & Things That Can Go Wrong](#appendix-a--edge-cases--things-that-can-go-wrong)
10. [Appendix B — Database Index Plan](#appendix-b--database-index-plan)

---

## Current State Assessment

| Area | Score | Honest Notes |
|---|---|---|
| Domain model | 9/10 | Ledger, price snapshots, multi-cart, connection gating — all correct |
| Feature coverage | 7/10 | Core flows work; notifications, exports, profile edit missing |
| Security | 1/10 | Entire API is publicly open. This is the single biggest risk. |
| Data integrity | 5/10 | Race conditions on stock, invoice number, and ledger exist |
| Error handling | 4/10 | Some endpoints throw naked RuntimeException with no structured response |
| Performance | 5/10 | No indexes on FK columns, no pagination guards, no caching |
| Observability | 2/10 | No structured logging, no metrics, no alerting |
| Tests | 0/10 | Zero tests across all three sub-projects |
| Production readiness | 40% | Safe for controlled beta with 2–3 trusted distributors only |

---

## Phase 0 — Security Foundation (Week 1)

> **These are hard blockers. A real user on this system right now can read any wholesaler's orders, confirm any payment, and access any retailer's data — without logging in.**

---

### 0.1 — Re-enable Spring Security Role-Based Access Control

**File:** `backend/src/main/java/com/diya/backend/config/SecurityConfig.java`

**Problem (line 47):**  
`.requestMatchers("/**").permitAll()` makes every endpoint public. The correctly-written rules at lines 49–86 are commented out.

**Fix:**  
Delete line 47. Uncomment lines 49–86. Verify the rules below are exactly as follows (adjust if needed):

```java
.requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
.requestMatchers("/api/auth/**").permitAll()
.requestMatchers("/api/public/**").permitAll()
.requestMatchers("/swagger-ui/**", "/v3/api-docs/**").permitAll()
.requestMatchers("/api/wholesaler/**").hasRole("WHOLESALER")
.requestMatchers("/api/analytics/**").hasRole("WHOLESALER")
.requestMatchers("/api/invoices/**").hasRole("WHOLESALER")
.requestMatchers("/api/tally/**").hasRole("WHOLESALER")
.requestMatchers("/api/ledger/wholesaler/**").hasRole("WHOLESALER")
.requestMatchers("/api/retailer/**").hasRole("RETAILER")
.requestMatchers("/api/ledger/retailer/**").hasRole("RETAILER")
.requestMatchers("/api/regions").authenticated()
.requestMatchers("/api/hsn/**").authenticated()
.requestMatchers("/api/users/**").hasRole("ADMIN")
.anyRequest().authenticated()
```

**After enabling, also fix JwtAuthFilter (line 53–56):**  
Currently, if no `Authorization` header is present, the filter silently continues. When Spring Security rules are active this is fine — Spring will block unauthorized. But add this log for visibility:
```java
// If no token present, continue — Spring Security handles the deny
filterChain.doFilter(request, response);
return;
```
No code change needed here — just verify this behavior is intentional.

**Test every endpoint with Postman after this change** — some routes may fail unexpectedly.

---

### 0.2 — Move JWT Secret to Environment Variable

**File:** `backend/src/main/java/com/diya/backend/config/JwtUtil.java`

**Problem (line 15):**  
`private final String SECRET = "diya_secret_key_12345678901234567890";` — hardcoded in source.

**Fix — Step 1:** Add to `backend/src/main/resources/application.properties`:
```properties
jwt.secret=${JWT_SECRET:diya_local_dev_secret_replace_in_prod}
jwt.expiry.hours=10
```

**Fix — Step 2:** In `JwtUtil.java`:
```java
@Value("${jwt.secret}")
private String SECRET;

@Value("${jwt.expiry.hours:10}")
private long EXPIRY_HOURS;
```

**Fix — Step 3:** In GCP deployment (or `.env` on the server), set:
```
JWT_SECRET=<64-char randomly generated string>
```
Generate with: `openssl rand -base64 48`

**Fix — Step 4:** Add `JWT_SECRET` to GitHub Actions secrets and pass it as an env variable in `docker-compose.yml`:
```yaml
environment:
  JWT_SECRET: ${JWT_SECRET}
```

---

### 0.3 — Real OTP via SMS Provider

**Current state:** OTP is generated in memory, returned in the API response body (`OtpService`). This is fine for demos but catastrophic for real users — anyone intercepting the API response gets the OTP.

**Recommended provider:** Fast2SMS (cheapest for India, ~₹0.10/OTP). Backup: MSG91.

**Implementation plan:**

1. Add to `application.properties`:
   ```properties
   otp.provider=fast2sms
   fast2sms.api.key=${FAST2SMS_API_KEY}
   otp.expiry.minutes=10
   otp.max.attempts=3
   otp.rate.limit.per.hour=3
   ```

2. Create `SmsService.java` interface:
   ```java
   public interface SmsService {
       void sendOtp(String phoneNumber, String otp);
   }
   ```

3. Create `Fast2SmsService.java` implementing `SmsService`:
   - HTTP POST to `https://www.fast2sms.com/dev/bulkV2`
   - Body: `{"route": "otp", "variables_values": otp, "numbers": phone}`
   - Header: `authorization: <api_key>`

4. In `OtpService.sendOtp()`:
   - Generate 6-digit OTP: `String.format("%06d", new SecureRandom().nextInt(1000000))`
   - Hash it before storing: `BCrypt.hashpw(otp, BCrypt.gensalt())`
   - Call `smsService.sendOtp(phone, otp)` — **do NOT return OTP in response**
   - Store hash + expiry + attempt count in `RetailerOtp` table
   - Rate limit: if 3+ OTPs sent for this phone in the last hour, throw `TOO_MANY_REQUESTS`

5. In `OtpService.verifyOtp()`:
   - Check expiry first
   - Check `BCrypt.checkpw(inputOtp, storedHash)`
   - Increment attempt count; block if > 3 attempts
   - Delete OTP record on successful verify (one-time use)

6. Wholesaler signup still uses email — if email OTP is wanted, use SendGrid free tier (100 emails/day).

---

### 0.4 — Token Refresh Mechanism

**Problem:** Tokens expire after 10 hours. Flutter has no refresh logic (`dio_client.dart` lines 47–68 — no 401 retry). Users get silently logged out.

**Plan:**

1. Shorten access token to 15 minutes in `JwtUtil`. Keep refresh token at 7 days.

2. Create `RefreshToken` entity:
   ```
   id (UUID), userId (FK), token (unique random string), expiresAt, createdAt
   ```

3. `POST /api/auth/refresh` endpoint — accepts `{refreshToken}`, returns new `{accessToken, refreshToken}`.

4. On login: return both `accessToken` and `refreshToken`.

5. **Flutter** (`dio_client.dart`): Add interceptor that on 401:
   - Reads `refresh_token` from FlutterSecureStorage
   - Calls `/api/auth/refresh`
   - Retries original request with new token
   - If refresh also fails (expired/invalid): clear storage + navigate to login

6. **Dashboard** (`client/src/lib/axios.ts`): Same pattern — interceptor already handles 401 redirect. Add refresh call before redirect.

7. On logout: delete `RefreshToken` row from DB — prevents token reuse after logout.

---

### 0.5 — Audit Every Service Method for IDOR Vulnerabilities

**IDOR = Insecure Direct Object Reference** — a retailer guesses a UUID and reads another retailer's orders.

**Go through every service method and verify this pattern:**

```java
// WRONG — fetches order, no ownership check
Order order = orderRepository.findById(orderId).orElseThrow();

// CORRECT — fetch is scoped to the authenticated user
Order order = orderRepository.findByIdAndWholesalerId(orderId, wholesalerId)
    .orElseThrow(() -> new EntityNotFoundException("Order not found"));
```

**High-risk methods to audit:**
- `OrderService.getOrderById()` — is it scoped to the calling wholesaler/retailer?
- `InvoiceService.getInvoice()` — does it verify the invoice belongs to the caller?
- `KhatabookService.getRetailerStatement()` — does it verify the retailer belongs to the wholesaler?
- `PaymentService.confirmPayment()` — does it verify the payment's wholesaler matches the caller?

For each: if not scoped, add `findByIdAnd<OwnerId>()` query method.

---

### 0.6 — Structured Error Responses

**Problem:** Services throw `new RuntimeException("Payment amount exceeds due amount")`. When Spring Security is enabled, these become 500 responses with a stack trace.

**Fix:** Create a global exception handler:

```java
// GlobalExceptionHandler.java
@RestControllerAdvice
public class GlobalExceptionHandler {
    
    @ExceptionHandler(EntityNotFoundException.class)
    public ResponseEntity<ErrorResponse> handleNotFound(EntityNotFoundException e) {
        return ResponseEntity.status(404)
            .body(new ErrorResponse("NOT_FOUND", e.getMessage()));
    }
    
    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ErrorResponse> handleForbidden(AccessDeniedException e) {
        return ResponseEntity.status(403)
            .body(new ErrorResponse("FORBIDDEN", "Access denied"));
    }
    
    @ExceptionHandler(RuntimeException.class)
    public ResponseEntity<ErrorResponse> handleBusiness(RuntimeException e) {
        // Known business error codes passed as message
        return ResponseEntity.status(400)
            .body(new ErrorResponse("BUSINESS_ERROR", e.getMessage()));
    }
    
    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorResponse> handleUnknown(Exception e) {
        log.error("Unexpected error", e); // log full trace internally
        return ResponseEntity.status(500)
            .body(new ErrorResponse("INTERNAL_ERROR", "Something went wrong"));
        // Never expose e.getMessage() or stack trace to client
    }
}
```

```java
// ErrorResponse.java
@Data @AllArgsConstructor
public class ErrorResponse {
    private String code;
    private String message;
}
```

---

## Phase 1 — Bug Fixes & Correctness (Week 2)

---

### 1.1 — Invoice Number Race Condition

**File:** `backend/src/main/java/com/diya/backend/service/InvoiceService.java` (lines 221–236)

**Problem:** Invoice number is generated by querying the max existing sequence number and incrementing. Under concurrent requests, two invoices can get the same number.

**Fix:** Use a DB sequence:
```sql
CREATE SEQUENCE invoice_sequence START 1 INCREMENT 1;
```
Or use a dedicated counter table with `SELECT ... FOR UPDATE`:
```java
@Entity
public class WholesalerCounter {
    private UUID wholesalerId;
    private long invoiceSequence;
    private long orderSequence;
    @Version private long version; // optimistic lock
}
```
Increment counter atomically before generating the invoice number. The `@Version` field ensures two concurrent requests don't get the same counter value.

---

### 1.2 — Unique Constraint on Invoice → Order Relationship

**File:** `backend/src/main/java/com/diya/backend/entity/Invoice.java`

**Problem:** No DB constraint. If a retry or a bug calls `finalizeInvoice()` twice for the same order, two invoices are created. The service-level `existsByOrderId` check has a TOCTOU race.

**Fix:** Add at the entity level:
```java
@Table(
    name = "invoices",
    uniqueConstraints = @UniqueConstraint(columnNames = {"order_id"})
)
```
Handle `DataIntegrityViolationException` in the service and return a user-friendly message: "Invoice already exists for this order."

---

### 1.3 — Cancelled Order Doesn't Reverse Ledger DEBIT

**File:** `backend/src/main/java/com/diya/backend/service/OrderService.java`

**Problem:** When an order is ACCEPTED, a DEBIT ledger entry is created. If the order is subsequently CANCELLED (from ACCEPTED state via wholesaler), the DEBIT entry stays — the retailer's outstanding balance remains inflated.

**Fix:** In `wholesalerUpdateOrderStatus()`, when transitioning to `CANCELLED` from `ACCEPTED` or later:
```java
if (target == Order.Status.CANCELLED && order.getStatus().ordinal() >= Order.Status.ACCEPTED.ordinal()) {
    // Reverse the debit
    LedgerEntry reversal = LedgerEntry.builder()
        .wholesaler(wholesaler)
        .retailer(retailer)
        .entryType(LedgerEntry.EntryType.CREDIT)
        .amount(order.getApprovedCreditAmount())
        .description("Order #" + order.getOrderNumber() + " cancelled — reversal")
        .relatedOrder(order)
        .build();
    ledgerEntryRepository.save(reversal);
}
```
Also handle when retailer cancels from PLACED state — no DEBIT exists yet, so no reversal needed.

---

### 1.4 — Stock Race Condition on Concurrent Checkouts

**File:** `backend/src/main/java/com/diya/backend/service/OrderService.java` (lines 157–201)

**Problem:** Two retailers can checkout simultaneously. Both read `stock=100, reserved=0`. Both reserve 80 units. Now `reserved=160` against `stock=100`. Oversell.

**Fix:** Use pessimistic locking on the product rows during checkout:
```java
// ProductRepository
@Lock(LockModeType.PESSIMISTIC_WRITE)
@Query("SELECT p FROM Product p WHERE p.id = :id")
Optional<Product> findByIdForUpdate(@Param("id") UUID id);
```

In `checkoutFromCart()`, replace `productRepository.findById(p.getId())` with `findByIdForUpdate(p.getId())`. This is inside a `@Transactional` method so the lock is held for the duration of the checkout.

**Acceptable trade-off:** Slightly slower checkouts (a row lock per product). For a B2B wholesale system with low-to-medium concurrent usage, this is correct. Only optimize to optimistic locking later if needed.

---

### 1.5 — Overdue Check Uses Wrong Field

**File:** `backend/src/main/java/com/diya/backend/service/KhatabookService.java` (lines 183–188)

**Problem:** Overdue is flagged if a DEBIT entry is older than 7 days. But the `Order` entity has a proper `dueDate` field (set to `placedAt + creditDays`). The current logic is inaccurate — a 30-day credit order would be flagged overdue on day 8.

**Fix:** Join through `ledgerEntry.relatedOrder.dueDate`:
```java
boolean isOverdue = entry.getRelatedOrder() != null 
    && entry.getRelatedOrder().getDueDate() != null
    && entry.getRelatedOrder().getDueDate().isBefore(LocalDate.now())
    && entry.getEntryType() == EntryType.DEBIT;
```

---

### 1.6 — Bug #36: Overpayment Balance Hidden

**Backend file:** `KhatabookService.java` line ~181  
**Dashboard file:** `DiyaWholesalerDashboard/client/src/services/khatabook.ts` (remove `Math.max(0, ...)`)

**Problem:** When a retailer pays more than owed, the credit balance is capped at ₹0. The true advance credit isn't visible to either party.

**Backend fix:**
- Remove `.max(BigDecimal.ZERO)` from `getRetailerDues()`  
- In `recordManualPayment()`: remove the exception that blocks payment > due. Allow overpayment. The resulting negative `outstandingDue` represents advance credit.

**Dashboard fix:**
- `khatabook.ts`: Remove `Math.max(0, outstanding)` wrapper
- `retailers.tsx` / `khatabook.tsx`: Where outstanding is displayed, check: if `outstanding < 0`, show as "Advance: ₹{Math.abs(outstanding)}" with a green color
- `retailer-statement.tsx` line 107: Change subtitle from "Amount you will receive" to conditionally: `outstanding < 0 ? "Advance credit held" : "Amount you will receive"`

---

### 1.7 — Territory Stats Scoped Globally, Not Per-Wholesaler

**File:** `backend/src/main/java/com/diya/backend/service/DashboardService.java`

**Problem:** Territory KPI cards show data for all retailers globally, not just the logged-in wholesaler's retailers. Every wholesaler sees the same territory data.

**Fix:** All territory/region queries must filter by `wholesaler_id`. Add a `wholesalerId` parameter to the relevant repository queries:
```java
// Example
List<Retailer> findByWholesalerIdAndRegion(UUID wholesalerId, String region);
```
Also remove the hardcoded top-area/risky-area strings — derive them from real data or remove them if there isn't enough data.

---

### 1.8 — Bug #19: Wire RegionCombobox in 4 Pages

The `RegionCombobox` component is already created at `DiyaWholesalerDashboard/client/src/components/ui/RegionCombobox.tsx`. Wire it in:
1. `dashboard.tsx` lines 104–119 — state: `kpiRegion` / `setKpiRegion`
2. `orders.tsx` lines 242–257 — state: `filterRegion` / `setFilterRegion`
3. `retailers.tsx` — find the region Select and replace similarly
4. `analytics.tsx` — same

---

### 1.9 — Bug #52: KPI Card Tooltips

**File:** `DiyaWholesalerDashboard/client/src/pages/dashboard.tsx`

Add tooltips on the KPI card titles for Sales and Payments:
- **Sales**: "Total value of all accepted orders in this period"
- **Payments**: "Total cash actually received (confirmed payments) in this period"
- **Explanation**: These numbers differ because orders may be on credit terms.

The `TooltipProvider`, `Tooltip`, `TooltipTrigger`, `TooltipContent` components are already imported in `dashboard.tsx`.

---

### 1.10 — Bug #45: Analytics Empty State

**File:** `DiyaWholesalerDashboard/client/src/pages/analytics.tsx`

When the wholesaler has no order history, all chart APIs return empty arrays. Currently: blank charts with no explanation.

Add an empty state for each chart section:
```tsx
{data.length === 0 ? (
  <div className="flex flex-col items-center py-12 text-gray-400">
    <BarChart2 size={40} />
    <p className="mt-2 text-sm">No data yet. Start accepting orders to see analytics.</p>
  </div>
) : <Chart data={data} />}
```

---

## Phase 2 — Complete Half-Built Features (Week 3–4)

---

### 2.1 — Product Image Upload (Cloudinary)

**Current state:** `cloudinary_upload_service.dart` exists in Flutter. `lib/cloudinary.ts` referenced in dashboard. Neither is connected to a backend image storage endpoint. `Product.imageUrl` field exists in the entity.

**Plan:**

**Backend:** Create `POST /api/wholesaler/products/upload-image` endpoint:
- Accept `multipart/form-data`
- Validate: max 5MB, types: `image/jpeg`, `image/png`, `image/webp`
- Use Cloudinary Java SDK to upload the file
- Return `{imageUrl: "https://res.cloudinary.com/..."}` 
- Store URL in `Product.imageUrl`
- Add env vars: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`

**Dashboard:** In the product form (`product-new.tsx`):
- Show image preview after upload
- Upload on file select, not on form submit (gives instant feedback)
- Disable "Save" button until upload completes
- If upload fails, show error and block save

**Flutter:** In `cloudinary_upload_service.dart`:
- Wire it to the product viewing flow (retailers see images)
- On product card, show image if `imageUrl != null`, else show category icon placeholder

**Edge cases:**
- What if the wholesaler removes an image? Add a "Remove image" button that sets `imageUrl = null`
- Old Cloudinary URLs remain after product delete — acceptable for now (add cleanup job later)

---

### 2.2 — Forgot Password / Password Reset Flow

**Current state:** Dashboard has `forgot-password.tsx` UI. Backend has `PUT /api/wholesaler/settings/password` endpoint. But the full OTP-based reset flow isn't confirmed end-to-end. Flutter has `forgot_password_screen.dart` but completeness is unknown.

**Plan (both platforms):**

1. `POST /api/auth/request-password-reset` — takes `{identifier: phone/email}`, sends OTP via SMS/email
2. `POST /api/auth/verify-password-reset-otp` — takes `{identifier, otp}`, returns a short-lived `resetToken` (valid 15 minutes, single use)
3. `POST /api/auth/reset-password` — takes `{resetToken, newPassword}`, updates the password

Wire Dashboard `forgot-password.tsx` through these three steps with a multi-step form (enter phone → enter OTP → enter new password).

Wire Flutter `forgot_password_screen.dart` similarly.

**Edge cases:**
- `resetToken` must be single-use: delete it after successful password reset
- Rate limit password reset requests: max 3 per phone per hour
- Minimum password length: 8 characters (validate on backend, not just frontend)

---

### 2.3 — Retailer Account Editing (Flutter)

**File:** `diya_frontend/lib/screens/account/account_screen.dart`

**Current state:** Logout works. Profile editing is absent — the account screen shows static info.

**Add:**
- Edit shop name, contact person name, address, region/city
- Profile photo upload (using same Cloudinary approach as 2.1)
- **Do not** allow changing phone number from this screen — that requires OTP re-verification and is a separate, heavier flow (add to Phase 4)

**Backend:** `PUT /api/retailer/profile` endpoint — already check if it exists; if not, create it.

---

### 2.4 — Onboarding Checklist Wired to API

**File:** `DiyaWholesalerDashboard/client/src/pages/onboarding.tsx`

**Current state:** Checklist completion tracked in `localStorage` only. No API. On new devices or after clearing storage, the checklist resets.

**Plan:**

1. Backend: Add `onboardingState JSONB` column to `Wholesaler` entity (stores `{addedProduct: true, addedRetailer: false, ...}`)
2. `GET /api/wholesaler/onboarding` — returns current state
3. `POST /api/wholesaler/onboarding/:step/complete` — marks a step done

Or simpler: compute onboarding state dynamically from actual data:
```java
Map<String, Boolean> state = Map.of(
    "profileComplete", wholesaler.getBusinessName() != null,
    "productAdded", productRepository.countByWholesalerId(id) > 0,
    "retailerInvited", connectionRepository.countByWholesalerId(id) > 0,
    "firstOrderAccepted", orderRepository.countAcceptedByWholesalerId(id) > 0
);
```
This approach never gets out of sync.

---

### 2.5 — Retailer Profile "Insights" Tab

**File:** `DiyaWholesalerDashboard/client/src/pages/retailer-profile.tsx`

**Current state:** Static placeholder ("Coming soon").

**What to show (all derived from existing data):**

| Insight | How to compute |
|---|---|
| Order frequency | Count orders by this retailer per month, last 6 months |
| Average order value | Sum of accepted order totals / count |
| Top 3 categories | From order items, group by product category, sum quantity |
| Avg days to pay | `avgOf(payment.confirmedAt - order.acceptedAt)` for PAID orders |
| Credit utilization | `outstandingDue / creditLimit * 100` |
| Payment behavior | If avg days to pay > creditDays → "Often late", else "Pays on time" |

Create `GET /api/wholesaler/retailers/{retailerId}/insights` endpoint that returns this computed data.

---

### 2.6 — Flutter Cart Edge Cases

**File:** `diya_frontend/lib/screens/cart/cart_screen.dart`

**Handle:**

1. **Deleted product in cart:** Product is deleted by wholesaler while it's in retailer's cart. Cart screen should detect `product.deleted == true` and show: "This item is no longer available" with a remove button. Block checkout if any deleted items exist.

2. **Out-of-stock item in cart:** Show "Low stock: only 3 left" warning if `available < cartQty`. Don't block — your backend already allows checkout beyond stock (reservedStock semantics).

3. **Price changed since added:** If `product.sellingPrice != cartItem.priceAtTime`, show "Price updated" badge on the item. Show both old price (strikethrough) and new price.

4. **Empty cart state:** Nice empty state with "Browse products" CTA button.

5. **Cart with items from multiple wholesalers:** Clearly separate items by wholesaler with section headers. Each wholesaler section has its own subtotal and checkout button.

---

## Phase 3 — Production Hardening (Week 5–6)

---

### 3.1 — Database Indexes

> See [Appendix B](#appendix-b--database-index-plan) for the full index list.

The most critical ones to add immediately (missing indexes on FK columns kill performance as data grows):

```sql
CREATE INDEX idx_orders_wholesaler_status ON orders(wholesaler_id, status);
CREATE INDEX idx_orders_retailer ON orders(retailer_id);
CREATE INDEX idx_ledger_entries_pair ON ledger_entries(wholesaler_id, retailer_id);
CREATE INDEX idx_payments_wholesaler_status ON payments(wholesaler_id, status);
CREATE INDEX idx_products_wholesaler_visible ON products(wholesaler_id, visible_to_retailer);
CREATE INDEX idx_connections_pair ON connections(wholesaler_id, retailer_id, status);
CREATE INDEX idx_cart_items_cart ON cart_items(cart_id);
```

Add these as Flyway/Liquibase migration scripts. If you're not using a migration tool yet, start now — add the `flyway-core` dependency and create `V1__initial_indexes.sql`.

---

### 3.2 — Pagination on All List Endpoints

**Problem:** If a wholesaler has 2,000 orders, `GET /api/wholesaler/orders` returns all 2,000 at once. This is a timeout and memory bomb.

**Fix:** Every list endpoint must accept `?page=0&size=20` and return a `Page<T>` response:

```java
// Standard pageable response shape
{
  "content": [...],
  "totalElements": 2347,
  "totalPages": 118,
  "currentPage": 0,
  "pageSize": 20
}
```

Use Spring's `Pageable` parameter: `@PageableDefault(size = 20, max = 100) Pageable pageable`.

**Endpoints that need pagination first (highest data volume risk):**
1. `GET /api/wholesaler/orders`
2. `GET /api/retailer/orders`
3. `GET /api/wholesaler/products`
4. `GET /api/wholesaler/payments`
5. `GET /api/ledger/wholesaler/**`

**Dashboard:** TanStack Query already used — add `useInfiniteQuery` or standard paginated queries with "Load more" / pagination controls.

**Flutter:** Use `ListView.builder` with a scroll-to-bottom trigger to load the next page.

---

### 3.3 — N+1 Query Prevention

**Problem:** The order list endpoint likely executes N+1 queries — one for orders, then one per order for its items, then one per item for its product.

**Fix:** In `OrderRepository`, use `@EntityGraph` on the fetch:
```java
@EntityGraph(attributePaths = {"orderItems", "orderItems.product", "retailer"})
Page<Order> findByWholesalerId(UUID wholesalerId, Pageable pageable);
```

Similarly for:
- `CartRepository` → eager load `cartItems + product`
- `InvoiceRepository` → eager load `invoiceItems`

---

### 3.4 — Soft Delete for Products

**File:** `backend/src/main/java/com/diya/backend/entity/Product.java` — `deleted` field exists (line 94).

**Problem:** The `deleted` field exists but is it filtered automatically in queries? If not, deleted products appear in retailer catalog and cart.

**Fix:** Add to `Product.java`:
```java
@Where(clause = "deleted = false")
@SQLDelete(sql = "UPDATE products SET deleted = true, deleted_at = now() WHERE id = ?")
```

This makes all JPA queries automatically filter out deleted products, and converts `productRepository.delete(product)` to a soft delete.

Add `deletedAt` timestamp field too for audit:
```java
private LocalDateTime deletedAt;
```

---

### 3.5 — Structured Logging with Request Context

**Problem:** Logs have no context. When a bug happens in production, you can't tell which user triggered it.

**Fix:** Create a servlet filter that adds context to MDC (Mapped Diagnostic Context) on every request:

```java
@Component
public class RequestLoggingFilter extends OncePerRequestFilter {
    @Override
    protected void doFilterInternal(HttpServletRequest request, ...) {
        String requestId = UUID.randomUUID().toString().substring(0, 8);
        MDC.put("requestId", requestId);
        MDC.put("path", request.getRequestURI());
        // Extract user from SecurityContext after auth
        try {
            filterChain.doFilter(request, response);
        } finally {
            MDC.clear();
        }
    }
}
```

**Logback config** (`logback-spring.xml`):
```xml
<pattern>%d{HH:mm:ss} [%X{requestId}] [%X{userId}] %-5level %logger{36} - %msg%n</pattern>
```

**Also:** Remove the Flutter debug response logging (`dio_client.dart` logs full `response.data` which can include personal data of retailers).

---

### 3.6 — Global Rate Limiting

**Problem:** OTP endpoint, login endpoint, and general API have no rate limiting. A script can:
- Flood OTP to any phone number (SMS cost attack on you)
- Brute-force login

**Fix — Add Bucket4j dependency:**
```xml
<dependency>
    <groupId>com.github.vladimir-bukhtoyarov</groupId>
    <artifactId>bucket4j-core</artifactId>
    <version>8.x</version>
</dependency>
```

**Rate limit configurations:**
- `POST /api/auth/send-otp`: 3 requests per phone per hour. Hard block.
- `POST /api/auth/login`: 5 attempts per IP per minute. After 5 fails, 15-minute lockout.
- General API: 120 requests per user per minute (prevents scraping).

---

### 3.7 — Health Checks & Graceful Startup

Add Spring Actuator endpoints (likely already in `pom.xml`):
```properties
management.endpoints.web.exposure.include=health,info,metrics
management.endpoint.health.show-details=when_authorized
```

Add a custom health indicator for DB connectivity:
```java
@Component
public class DatabaseHealthIndicator implements HealthIndicator {
    // SELECT 1 check
}
```

Configure GCP load balancer or Docker healthcheck to hit `/actuator/health`.

**Add graceful shutdown** (prevents in-flight requests from being killed mid-transaction):
```properties
server.shutdown=graceful
spring.lifecycle.timeout-per-shutdown-phase=30s
```

---

### 3.8 — HikariCP Connection Pool Tuning

For GCP Cloud Run / single-instance deployment, add to `application.properties`:
```properties
spring.datasource.hikari.maximum-pool-size=10
spring.datasource.hikari.minimum-idle=2
spring.datasource.hikari.connection-timeout=30000
spring.datasource.hikari.idle-timeout=600000
spring.datasource.hikari.max-lifetime=1800000
spring.datasource.hikari.leak-detection-threshold=60000
```

`leak-detection-threshold=60000` will log a warning if a connection is held for more than 60 seconds (catches forgotten transactions or slow queries).

---

### 3.9 — CORS Lockdown

**Current state:** `allowedOriginPatterns("*")` with `allowCredentials(true)`.

**Fix:** In `SecurityConfig.java`, replace `*` with specific allowed origins:
```java
config.setAllowedOriginPatterns(List.of(
    "http://localhost:*",
    "https://diyadigital.in",
    "https://*.vercel.app"
));
```

Remove all `@CrossOrigin(origins="*")` annotations from individual controllers — centralized config overrides them anyway.

---

## Phase 4 — Missing Features (Week 7–10)

---

### 4.1 — In-App Notification System

**Why:** Wholesaler has no idea when a new order arrives unless they refresh the page. Retailer has no idea when their order is accepted.

**Backend design:**

```sql
CREATE TABLE notifications (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    type VARCHAR(50) NOT NULL,  -- ORDER_PLACED, ORDER_ACCEPTED, PAYMENT_CONFIRMED, etc.
    title VARCHAR(200),
    body TEXT,
    is_read BOOLEAN DEFAULT FALSE,
    related_entity_id UUID,     -- orderId, paymentId, etc. for deep linking
    created_at TIMESTAMP
);
CREATE INDEX idx_notifications_user_unread ON notifications(user_id, is_read);
```

**Trigger notifications on these events:**

| Event | Who gets notified | Type |
|---|---|---|
| Order placed by retailer | Wholesaler | `ORDER_PLACED` |
| Order accepted by wholesaler | Retailer | `ORDER_ACCEPTED` |
| Order rejected | Retailer | `ORDER_REJECTED` |
| Order dispatched | Retailer | `ORDER_DISPATCHED` |
| Payment confirmed | Retailer | `PAYMENT_CONFIRMED` |
| Payment rejected | Retailer | `PAYMENT_REJECTED` |
| Connection request received | Wholesaler | `CONNECTION_REQUEST` |
| Connection approved | Retailer | `CONNECTION_APPROVED` |
| Low stock on product | Wholesaler | `LOW_STOCK` |

**Endpoints:**
- `GET /api/notifications?page=0&size=20` — paginated, newest first
- `POST /api/notifications/{id}/read` — mark one as read
- `POST /api/notifications/read-all` — mark all as read
- `GET /api/notifications/unread-count` — for badge count

**Dashboard polling:** Every 30 seconds, call unread-count. Show badge on bell icon. On click, open dropdown with recent notifications.

**Flutter:** Poll every 30 seconds too. Show badge count on app bar icon.

**Later (Phase 4 extended):** Replace polling with Server-Sent Events (SSE) or WebSocket for real-time.

---

### 4.2 — Push Notifications (FCM)

**After building in-app notifications (4.1), add push:**

1. Add `fcm_token` column to `users` table.

2. Flutter: On app open, call `FirebaseMessaging.instance.getToken()` and save to backend via `POST /api/users/fcm-token`.

3. Backend: When creating a notification, if user has `fcmToken != null`, send push via Firebase Admin SDK:
   ```java
   Message message = Message.builder()
       .setToken(user.getFcmToken())
       .setNotification(Notification.builder()
           .setTitle(notification.getTitle())
           .setBody(notification.getBody())
           .build())
       .putData("type", notification.getType())
       .putData("entityId", notification.getRelatedEntityId().toString())
       .build();
   FirebaseMessaging.getInstance().send(message);
   ```

4. Flutter: Handle background push in `FirebaseMessaging.onBackgroundMessage`. Navigate to the relevant screen using the `type` + `entityId` from the push data.

**Edge case:** FCM tokens expire. Refresh token on every app open and update backend if changed.

---

### 4.3 — Low Stock Alerts

**Why:** Distributors run out of stock mid-order-cycle and don't know until a retailer complains.

**Plan:**

1. Add `reorderLevel` field to `Product` entity (nullable integer — base units). Dashboard product form shows "Reorder when stock falls below: ___ units".

2. Backend scheduled job (`@Scheduled(cron = "0 0 8 * * *")` — runs at 8 AM):
   ```java
   List<Product> lowStockProducts = productRepository
       .findByReorderLevelGreaterThanZeroAndStockBelowReorderLevel();
   // For each product, create a LOW_STOCK notification for the wholesaler
   ```

3. Dashboard: On the Products page (`business.tsx`), add a "Low Stock" filter pill that shows only products where `stock - reservedStock <= reorderLevel`.

4. Dashboard KPI card: Add a "Low Stock Items" card on the dashboard.

---

### 4.4 — Credit Enforcement at Checkout

**Current state:** Credit limit is checked at order acceptance (`wholesalerAcceptOrder`). But the retailer can place orders knowing they're over the limit — they only find out when the wholesaler rejects.

**Better UX:** Check at checkout time too. The check is non-blocking (just shows a warning, doesn't prevent checkout):

1. Backend: `GET /api/retailer/credit-status?wholesalerId=<uuid>` — returns `{creditLimit, outstandingDue, availableCredit}`.

2. Flutter cart screen: Before checkout, if order total > `availableCredit`, show: "⚠ You are ₹{excess} over your credit limit with this wholesaler. The order will be placed but may be rejected."

3. This is informational only — do not block checkout. The wholesaler decides whether to accept with override.

---

### 4.5 — Order Status Timeline (Flutter)

**File:** `diya_frontend/lib/screens/orders/order_detail_screen.dart`

**Current state:** Order detail shows status as a chip. No history or timeline.

**Add a timeline widget** that shows each status transition with timestamp:

Backend: Add `order_status_history` table:
```sql
CREATE TABLE order_status_history (
    id UUID PRIMARY KEY,
    order_id UUID NOT NULL REFERENCES orders(id),
    status VARCHAR(30) NOT NULL,
    changed_at TIMESTAMP NOT NULL,
    changed_by UUID REFERENCES users(id),
    note TEXT
);
```

Populate this table every time `wholesalerUpdateOrderStatus()` or `wholesalerAcceptOrder()` is called.

Flutter: Show as a vertical stepper timeline with checkmarks and timestamps.

---

### 4.6 — Retailer Khatabook View (Flutter)

**Current state:** Retailers cannot see their own account statement.

**Plan:**

1. Backend: `GET /api/retailer/statement?wholesalerId=<uuid>` — returns ledger entries + outstanding balance for this retailer–wholesaler pair. (Filter by the authenticated retailer's ID — IDOR check required.)

2. Flutter: New screen "My Account" accessible from the wholesaler's detail page in the retailer app. Shows:
   - Outstanding balance at top
   - Ledger entries list (DEBIT = orders, CREDIT = payments)
   - Downloadable PDF statement button (Phase 4 extended)

---

### 4.7 — Data Exports

**Wholesaler dashboard should export:**

| Export | Format | Where |
|---|---|---|
| Orders list (date range) | CSV | Orders page → "Export" button |
| Retailer statement | PDF | Retailer Statement page → "Download PDF" |
| Payment receipt | PDF | Payment row → "Receipt" button |
| Product catalog | CSV | Products page → "Export CSV" |

**Backend approach:**
- CSV: Use Apache Commons CSV (lightweight, no license issues)
- PDF: Use iText or JasperReports. For simplicity, generate HTML and convert using Flying Saucer (OpenPDF)
- Endpoint: `GET /api/wholesaler/exports/orders?from=2024-01-01&to=2024-12-31&format=csv`
- Stream the response with `Content-Disposition: attachment; filename=orders.csv`

---

### 4.8 — Bulk Product CSV Import

**Why:** A new distributor joining Diya has 200+ products in Tally/Excel. Manually entering each product is a dealbreaker.

**Plan:**

1. Dashboard: "Import Products" button on Products page → opens modal → download template CSV → upload filled CSV.

2. Backend: `POST /api/wholesaler/products/import` — accepts CSV file, returns `{imported: 45, skipped: 2, errors: [{row: 12, reason: "Missing HSN code"}]}`.

3. CSV columns: `name, sku, category, subcategory, description, baseUnit, sellingUnit, unitsPerSelling, mrp, sellingPrice, stock, gstRate, hsnCode`

4. Validation: Skip rows with missing required fields (name, category, sellingPrice). Report them as errors.

5. Deduplication: If `sku` already exists for this wholesaler, update the product instead of creating a new one (upsert).

---

### 4.9 — Recurring Orders (Flutter)

**Why:** A kirana retailer orders the same 20 products every Monday. Making them browse the catalog and add to cart every week is friction.

**Plan:**

1. On order detail screen (Flutter): "Reorder" button — copies all items from this order to the current cart (for the same wholesaler).

2. If the product no longer exists or is deleted, skip it and show "2 items were unavailable and were not added to cart."

3. If the price changed, show a warning: "Prices may have changed since your last order."

This is a lightweight feature that requires zero new backend endpoints — just a frontend UX change.

---

### 4.10 — Wholesaler Can Add Retailer Notes

**Current state:** `Retailer.notes` field exists in the entity. No UI to edit it.

**Dashboard:** On Retailer Profile page, add an editable "Notes" textarea field. Example uses: "Pays within 3 days", "Prefers morning delivery", "Don't extend credit beyond ₹50k".

**Backend:** `PATCH /api/wholesaler/retailers/{retailerId}/notes` — updates the `notes` field.

---

### 4.11 — Session Management

**Current state:** JWT tokens can't be invalidated after logout. If a user's device is stolen, the token is valid for 10 hours.

**Plan:**

1. Create a `revoked_tokens` table (or use Redis set):
   ```
   token_jti (UUID, the JWT ID claim) | revoked_at | expires_at
   ```

2. Add `jti` claim to all JWT tokens at generation time.

3. In `JwtAuthFilter`: After validating the token, check if `jti` is in the revoked set. If yes, return 401.

4. On logout: Insert the `jti` into the revoked set with TTL = token expiry time.

5. Clean up expired entries with a scheduled job.

**Redis is ideal here** for O(1) lookup and automatic TTL-based expiry. If Redis isn't available, use the DB table with a scheduled cleanup.

---

### 4.12 — Minimum Order Quantity (MOQ) per Product

**Why:** Distributors often sell by the case (12 units minimum). Allowing 1 unit breaks their packaging logic.

**Plan:**

1. Add `minOrderQty` field to `Product` entity (nullable, in selling units). Default null = no minimum.

2. Dashboard product form: "Minimum order quantity" field.

3. Flutter cart: When retailer adjusts quantity below MOQ, snap back up and show: "Minimum order: 12 units per case."

4. Backend checkout: Validate MOQ. If any item's quantity < `product.minOrderQty`, reject with error listing the offending items.

---

## Phase 5 — Testing Strategy (Ongoing)

> "Code without tests is legacy code the moment you write it." — Michael Feathers

---

### 5.1 — Backend Unit Tests

**Framework:** JUnit 5 + Mockito (already in Spring Boot starter)

**Priority order:**

**OrderService state machine tests (`OrderServiceTest.java`):**
```java
@Test void shouldDecrementStockOnAccept() { ... }
@Test void shouldRevertReservationOnCancel() { ... }
@Test void shouldBlockInvalidStatusTransition() { ... }
@Test void shouldCreateDebitLedgerOnAccept() { ... }
@Test void shouldReverseLedgerOnCancellation() { ... }
@Test void shouldEnforceCreditLimit() { ... }
```

**KhatabookService ledger math tests:**
```java
@Test void outstandingBalanceShouldBeZeroForFullyPaidOrder() { ... }
@Test void outstandingBalanceShouldShowCreditWhenOverpaid() { ... }
@Test void overdueShouldUseOrderDueDateNotEntryAge() { ... }
```

**InvoiceService GST calculation tests:**
```java
@Test void shouldCalculateCgstAndSgstCorrectly() { ... }
@Test void shouldPreventDuplicateInvoiceForSameOrder() { ... }
```

---

### 5.2 — Backend Integration Tests

**Framework:** `@SpringBootTest` with Testcontainers (PostgreSQL container) — tests against a real DB.

```java
@SpringBootTest
@Testcontainers
class OrderLifecycleIntegrationTest {
    
    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:15");
    
    @Test
    @Transactional
    void fullOrderLifecycle_placedToCompleted_shouldUpdateStockAndLedger() {
        // 1. Create wholesaler + retailer + connection
        // 2. Create product with stock=100
        // 3. Retailer checkout (qty=10) → stock still 100, reserved=10
        // 4. Wholesaler accept → stock=90, reserved=0, DEBIT ledger created
        // 5. PACKING → DISPATCHED → DELIVERED → COMPLETED
        // 6. Record payment → CREDIT ledger created
        // 7. Assert outstanding balance = 0
        // 8. Assert stock = 90
    }
}
```

---

### 5.3 — Dashboard UI Tests

**Framework:** Playwright (cross-browser, good TypeScript support)

**Test scenarios:**
1. Login flow
2. Create a product, edit it, delete it
3. Accept an order, change status to dispatched
4. Record a payment, verify it appears in khatabook

---

### 5.4 — Flutter Widget Tests

```dart
testWidgets('Cart screen shows total correctly', (tester) async {
    // Pump the widget with mock data
    // Verify total calculation
});

testWidgets('Order detail shows correct status timeline', (tester) async { ... });
```

---

### 5.5 — Load Testing

**Tool:** k6 (modern, JavaScript-based, easy to write)

**Scenarios to test before launch:**
1. 50 concurrent retailers browsing products simultaneously
2. 20 concurrent checkout requests for the same product (stock race condition test)
3. 100 concurrent order list fetches

**Run against a staging environment, not production.**

---

## Phase 6 — Tally Integration (Week 11–14)

> Approach: simple → automated. Don't skip Phase 6a. The foundation matters.

---

### 6.1 — What Tally Is (Technical Summary)

Tally Prime runs a local HTTP server on port `9000` (configurable) on the user's Windows machine. You send it XML POST requests. It reads the XML and imports data directly into the company database. The format is called TDL (Tally Definition Language). No SDK needed — it's just HTTP and XML.

**The fundamental problem:** Your backend is on GCP cloud. Tally is on the distributor's local Windows PC. A cloud server cannot directly reach a local machine.

**The solution:** A small "Tally Bridge" desktop program runs on the distributor's PC, polls your cloud API, and pushes to local Tally.

---

### 6.2 — Phase 6a: Configurable Tally URL in Wholesaler Settings

**Why first:** Tally is installed on different machines with different IPs and ports. The URL must be per-wholesaler.

**Backend:** Add `tallyUrl` field to `Wholesaler` entity:
```java
private String tallyUrl; // e.g., "http://192.168.1.100:9000"
private String tallyCompanyName; // must match exactly the company name in Tally
```

**Dashboard → Settings page:** Add "Tally Integration" section:
- Input: "Tally URL" (prefilled with `http://localhost:9000`)
- Input: "Company Name in Tally" (must match exactly)
- Button: "Test Connection" → calls `GET /api/tally/ping` which proxies the request to Tally's `/` endpoint and checks for an XML response

**`GET /api/tally/ping` fix:** Currently hardcoded to `localhost:9000`. Change to use the wholesaler's `tallyUrl` from their settings.

---

### 6.3 — Phase 6b: Sales Voucher XML Export (Manual Import)

**This is already ~80% built. Finalize it.**

**`GET /api/tally/export/{invoiceId}` should return well-formed XML:**

```xml
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Vouchers</REPORTNAME>
        <STATICVARIABLES>
          <SVCURRENTCOMPANY>{wholesaler.tallyCompanyName}</SVCURRENTCOMPANY>
        </STATICVARIABLES>
      </REQUESTDESC>
      <REQUESTDATA>
        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          <VOUCHER VCHTYPE="Sales" ACTION="Create" OBJVIEW="Invoice Voucher View">
            <DATE>{yyyyMMdd}</DATE>
            <VOUCHERTYPENAME>Sales</VOUCHERTYPENAME>
            <VOUCHERNUMBER>{invoice.invoiceNumber}</VOUCHERNUMBER>
            <PARTYLEDGERNAME>{retailer.businessName}</PARTYLEDGERNAME>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>Sales</LEDGERNAME>
              <AMOUNT>-{taxableValue}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>Output CGST {gstRate/2}%</LEDGERNAME>
              <AMOUNT>-{cgstAmount}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>Output SGST {gstRate/2}%</LEDGERNAME>
              <AMOUNT>-{sgstAmount}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>{retailer.businessName}</LEDGERNAME>
              <AMOUNT>{totalAmount}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
            <!-- Per-item inventory entries -->
            {for each invoiceItem:}
            <INVENTORYENTRIES.LIST>
              <STOCKITEMNAME>{product.name}</STOCKITEMNAME>
              <BATCHALLOCATIONS.LIST>
                <GODOWNNAME>Main Location</GODOWNNAME>
                <BATCHNAME>Primary Batch</BATCHNAME>
                <AMOUNT>-{lineTotal}</AMOUNT>
                <ACTUALQTY> {qty} {unit}</ACTUALQTY>
                <BILLEDQTY> {qty} {unit}</BILLEDQTY>
              </BATCHALLOCATIONS.LIST>
              <RATE>{unitPrice}/{unit}</RATE>
              <AMOUNT>-{lineTotal}</AMOUNT>
              <HSNDETAILS.LIST>
                <HSNCODE>{product.hsnCode}</HSNCODE>
              </HSNDETAILS.LIST>
            </INVENTORYENTRIES.LIST>
            {end for}
          </VOUCHER>
        </TALLYMESSAGE>
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>
```

**Dashboard:** Invoice preview page → "Download Tally XML" button. User opens Tally → Gateway of Tally → Import Data → browse to the downloaded file.

---

### 6.4 — Phase 6c: Party Ledger Master Sync

**When:** When a retailer connection is APPROVED.

**XML to push to Tally:**
```xml
<TALLYMESSAGE>
  <LEDGER NAME="{retailer.businessName}" ACTION="Create">
    <PARENT>Sundry Debtors</PARENT>
    <OPENINGBALANCE>0</OPENINGBALANCE>
    <COUNTRYNAME>India</COUNTRYNAME>
    <GSTREGISTRATIONTYPE>Regular</GSTREGISTRATIONTYPE>
  </LEDGER>
</TALLYMESSAGE>
```

**Edge case:** If a ledger with this name already exists in Tally, the `ACTION="Create"` will fail silently (Tally won't duplicate it). Use `ACTION="Alter"` to update if it already exists — or check first with a `GET` request to Tally.

---

### 6.5 — Phase 6d: Stock Item Master Sync

**When:** When a new product is created in Diya.

```xml
<TALLYMESSAGE>
  <STOCKITEM NAME="{product.name}" ACTION="Create">
    <PARENT>Primary</PARENT>
    <BASEUNITS>{product.baseUnit}</BASEUNITS>
    <GSTDETAILS.LIST>
      <APPLICABLEFROM>20170701</APPLICABLEFROM>
      <HSNCODE>{product.hsnCode}</HSNCODE>
      <TAXABILITY>Taxable</TAXABILITY>
      <STATEWISEDETAILS.LIST>
        <STATENAME>All States</STATENAME>
        <RATEDETAILS.LIST>
          <GSTRATEDUTYHEAD>Central Tax</GSTRATEDUTYHEAD>
          <GSTRATE>{product.gstRate / 2}</GSTRATE>
        </RATEDETAILS.LIST>
        <RATEDETAILS.LIST>
          <GSTRATEDUTYHEAD>State Tax</GSTRATEDUTYHEAD>
          <GSTRATE>{product.gstRate / 2}</GSTRATE>
        </RATEDETAILS.LIST>
      </STATEWISEDETAILS.LIST>
    </GSTDETAILS.LIST>
  </STOCKITEM>
</TALLYMESSAGE>
```

---

### 6.6 — Phase 6e: Tally Bridge Desktop Agent

**Architecture:**

```
[GCP Cloud Backend] ←→ [Diya API] ←→ [Tally Bridge .exe on distributor's PC] ←→ [Tally on same PC]
```

**Build with Python (packaged to .exe with PyInstaller):**

```python
# tally_bridge.py
import requests, time, xml.etree.ElementTree as ET

DIYA_API = "https://diyadigital.in/api"
TALLY_URL = "http://localhost:9000"
POLL_INTERVAL = 300  # 5 minutes

def get_unsynced_invoices(token):
    r = requests.get(f"{DIYA_API}/tally/pending-sync", 
                     headers={"Authorization": f"Bearer {token}"})
    return r.json()

def push_to_tally(xml_string):
    r = requests.post(TALLY_URL, data=xml_string.encode('utf-8'),
                      headers={"Content-Type": "text/xml"})
    return "CREATED" in r.text or "OK" in r.text

def mark_synced(invoice_id, token):
    requests.post(f"{DIYA_API}/invoices/{invoice_id}/mark-tally-synced",
                  headers={"Authorization": f"Bearer {token}"})

while True:
    invoices = get_unsynced_invoices(TOKEN)
    for inv in invoices:
        xml = get_invoice_xml(inv['id'], TOKEN)
        if push_to_tally(xml):
            mark_synced(inv['id'], TOKEN)
    time.sleep(POLL_INTERVAL)
```

**Backend:** New endpoint `GET /api/tally/pending-sync` — returns invoices where `tallyExported = false` for this wholesaler.

**Distribution:** Package as a Windows `.exe` with a simple GUI showing:
- Connection status (Diya API: ✅ | Tally: ✅)
- Last sync time
- "Sync Now" button
- Error log

**First-time setup wizard:**
1. Enter Diya login credentials (or paste an API token from Dashboard settings)
2. Enter Tally URL (defaults to `http://localhost:9000`)
3. Enter Tally company name
4. Click "Test Connection"
5. Click "Start Syncing"

---

### 6.7 — What Tally Integration Will Sync (Full Picture)

| Event in Diya | Action in Tally | When |
|---|---|---|
| New product added | Create Stock Item master | Immediately (via Bridge) |
| Retailer connection approved | Create Party (Sundry Debtor) ledger | Immediately |
| Invoice finalized | Create Sales Voucher | Via Bridge, next poll |
| Payment confirmed | Create Receipt Voucher | Via Bridge, next poll |
| Order cancelled (after invoice) | Create Debit Note | Via Bridge, next poll |

**Receipt Voucher XML (when payment confirmed):**
```xml
<VOUCHER VCHTYPE="Receipt" ACTION="Create">
  <DATE>{yyyyMMdd}</DATE>
  <VOUCHERTYPENAME>Receipt</VOUCHERTYPENAME>
  <ALLLEDGERENTRIES.LIST>
    <LEDGERNAME>Cash</LEDGERNAME>  <!-- or "State Bank of India" for NEFT -->
    <AMOUNT>{payment.amount}</AMOUNT>
  </ALLLEDGERENTRIES.LIST>
  <ALLLEDGERENTRIES.LIST>
    <LEDGERNAME>{retailer.businessName}</LEDGERNAME>
    <AMOUNT>-{payment.amount}</AMOUNT>
  </ALLLEDGERENTRIES.LIST>
</VOUCHER>
```

---

## Appendix A — Edge Cases & Things That Can Go Wrong

Every scenario below is a real failure mode, not a hypothetical.

---

### A.1 — Concurrent Checkout Oversell
**Scenario:** Product has 10 units. Two retailers place orders for 8 units each simultaneously. Both checkouts succeed. `reservedStock = 16 > stock = 10`. Wholesaler accepts both, dispatches 8 to each — but only had 10.  
**Fix:** Phase 1.4 — Pessimistic lock on product row during checkout.

---

### A.2 — Invoice Number Collision Under Retry
**Scenario:** Network timeout causes retailer to hit "Finalize Invoice" twice. The first request succeeded (invoice created) but the client never got the response. Second request creates a duplicate invoice.  
**Fix:** Phase 1.2 — DB unique constraint on `order_id` in invoices table.

---

### A.3 — Ledger Balance Wrong After Order Cancellation
**Scenario:** Order accepted (DEBIT entry: ₹10,000). Wholesaler cancels order (stock restored). But DEBIT entry stays. Retailer's statement shows ₹10,000 outstanding for an order that doesn't exist.  
**Fix:** Phase 1.3 — Create CREDIT reversal on cancellation.

---

### A.4 — Credit Limit Bypass via Simultaneous Orders
**Scenario:** Retailer's credit limit: ₹20,000. Outstanding: ₹18,000. Retailer opens the app in two tabs and submits two ₹4,000 orders simultaneously. Both pass the ₹20,000 check (checked against ₹18,000) and are placed. Wholesaler accepts both. New outstanding: ₹26,000 — over limit.  
**Fix:** Use a distributed lock or `SELECT FOR UPDATE` on the `(wholesaler_id, retailer_id)` pair when calculating remaining credit during acceptance.

---

### A.5 — OTP Flood Attack (SMS Cost Attack)
**Scenario:** A competitor or bot hits `POST /api/auth/send-otp` with 1,000 phone numbers. Each OTP costs ₹0.15. Cost: ₹150. If 100,000 requests: ₹15,000.  
**Fix:** Phase 0.3 + 3.6 — Rate limit OTP endpoint per IP and per phone number.

---

### A.6 — Stale Cart Price
**Scenario:** Retailer adds product to cart at ₹500. Wholesaler changes price to ₹600. Retailer checks out. The order uses `priceAtTime` from the cart item (₹500), but the wholesaler expects ₹600.  
**How it currently works:** `CartItem.priceAtTime` is set when item is added. Checkout uses this price. This is actually the correct behavior — the retailer sees what they add to cart.  
**UX improvement (not a bug fix):** Show "Price updated since you added this item" warning in cart (Phase 2.6).

---

### A.7 — Token Stolen / Device Lost
**Scenario:** Retailer's phone stolen. Attacker has access to the app with a valid JWT for up to 10 hours.  
**Fix:** Phase 4.11 — Token revocation list. After reporting device lost, user can invalidate all tokens from another device.

---

### A.8 — Tally Import Partial Failure
**Scenario:** Tally Bridge pushes 5 invoices. Invoice 3 fails (Tally returns error XML). Bridge marks invoices 1, 2, 4, 5 as synced but not 3. Invoice 3 is retried next poll.  
**Fix:** In Tally Bridge, check Tally's response for each import. Only call `mark-tally-synced` if Tally returned a success response. Log errors for failed imports.

---

### A.9 — Products Showing to Retailer After Connection Block
**Scenario:** Wholesaler blocks a retailer. The retailer still has an open cart with products. The retailer tries to checkout.  
**How it currently works:** `checkoutFromCart()` calls `connectionService.ensureRetailerConnectedToWholesaler()` — this should catch it.  
**Verify this:** Confirm that `ensureRetailerConnectedToWholesaler` checks for `APPROVED` status specifically, not just existence of a connection record.

---

### A.10 — Scheduled Job Failure Silently
**Scenario:** The low stock notification job fails (DB connection issue). Spring logs the error but nothing alerts the team. Low stock notifications never go out.  
**Fix:** Wrap `@Scheduled` methods in try-catch. On failure, log at ERROR level with enough context. Later: add alerting (GCP Error Reporting, Sentry).

---

### A.11 — Retailer Sees Products from Unapproved Wholesaler
**Scenario:** Retailer has PENDING connection to Wholesaler A. They somehow find Wholesaler A's product URL and hit the catalog endpoint directly.  
**Fix:** `RetailerProductController` must call `ensureRetailerConnectedToWholesaler()` before returning any product data. Verify this is done.

---

### A.12 — Invoice Finalized but Order Not INVOICED
**Scenario:** `InvoiceService.finalizeInvoice()` creates the invoice, then `order.setStatus(Order.Status.INVOICED)` is called. If the DB write for the status update fails (timeout, constraint), invoice exists but order is still in old state. Wholesaler sees DELIVERED order with no invoice.  
**Fix:** Both writes are inside `@Transactional` — if the status update fails, the transaction rolls back and the invoice is also not created. This is already handled correctly. Just verify the `@Transactional` annotation is present on `finalizeInvoice()`.

---

### A.13 — Flutter App Crashes on Missing Fields
**Scenario:** Backend adds a new required field to an API response. Old Flutter app version (in Play Store) doesn't handle it. `response['newField']` throws null reference.  
**Fix:** Always use null-safe access in Flutter: `response['newField'] ?? defaultValue`. Also add `app.minVersion` API endpoint — force-update old app versions when breaking changes are deployed.

---

### A.14 — Wholesaler Name Change Breaks Tally
**Scenario:** Retailer "Raj Stores" is synced to Tally as a Party ledger. Wholesaler renames them to "Raj General Stores" in Diya. New Sales Vouchers reference "Raj General Stores" — Tally can't find the Party (it's "Raj Stores"). Import fails.  
**Fix:** When syncing Party masters, use `ACTION="Alter"` with `OLDNAME="{previousName}"` to handle renames. Or: use the UUID as a custom field in Tally and never change the Tally party name.

---

## Appendix B — Database Index Plan

```sql
-- Orders table
CREATE INDEX idx_orders_wholesaler_status ON orders(wholesaler_id, status);
CREATE INDEX idx_orders_wholesaler_created ON orders(wholesaler_id, placed_at DESC);
CREATE INDEX idx_orders_retailer ON orders(retailer_id);
CREATE INDEX idx_orders_payment_status ON orders(wholesaler_id, payment_status);

-- Ledger entries
CREATE INDEX idx_ledger_pair ON ledger_entries(wholesaler_id, retailer_id);
CREATE INDEX idx_ledger_order ON ledger_entries(related_order_id);
CREATE INDEX idx_ledger_created ON ledger_entries(created_at DESC);

-- Payments
CREATE INDEX idx_payments_wholesaler_status ON payments(wholesaler_id, status);
CREATE INDEX idx_payments_retailer ON payments(retailer_id);
CREATE INDEX idx_payments_order ON payments(order_id);

-- Products
CREATE INDEX idx_products_wholesaler_visible ON products(wholesaler_id, visible_to_retailer, deleted);
CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_products_subcategory ON products(sub_category_id);

-- Connections
CREATE INDEX idx_connections_wholesaler_status ON connections(wholesaler_id, status);
CREATE INDEX idx_connections_pair ON connections(wholesaler_id, retailer_id);
CREATE INDEX idx_connections_retailer ON connections(retailer_id);

-- Cart items
CREATE INDEX idx_cart_items_cart ON cart_items(cart_id);

-- Order items
CREATE INDEX idx_order_items_order ON order_items(order_id);

-- Notifications (Phase 4)
CREATE INDEX idx_notifications_user_unread ON notifications(user_id, is_read, created_at DESC);

-- Invoices
CREATE UNIQUE INDEX idx_invoices_order ON invoices(order_id);  -- Phase 1.2 fix

-- Order status history (Phase 4.5)
CREATE INDEX idx_order_history_order ON order_status_history(order_id, changed_at DESC);
```

---

---

## Appendix C — Features I Almost Missed (Self-Review)

After writing the roadmap, here are 8 things I caught on second pass:

---

### C.1 — GSTR-1 Export for GST Filing

**This is arguably your biggest compliance feature.** Every registered distributor must file GSTR-1 monthly with the GST portal. Your invoice data already has everything needed: HSN code, CGST, SGST, party GSTIN, invoice number, date, taxable value.

**Add:** `GET /api/wholesaler/exports/gstr1?month=2024-10&format=json`  
Returns the GSTN-specified JSON format (or an Excel in the GSTN Excel template format — widely accepted).  
The distributor downloads this file and uploads it to the GST portal or sends it to their CA.  
**This alone is a reason for a distributor to pay for your software.**

---

### C.2 — QR Code for Retailer Onboarding

**Problem:** How does a new retailer find and connect to their wholesaler on Diya? Currently: search by name or invite code. Both require the retailer to know what to search for.

**Better:** Wholesaler's settings page shows a QR code containing:
```
diya://connect?code={inviteCode}&wholesaler={wholesalerHandle}
```
Wholesaler prints this QR code and sticks it on their office wall or puts it in their delivery notes. Retailer scans it with the Diya app → instantly pre-filled connection request.

**Backend:** No new endpoints needed — `inviteCode` already exists.  
**Flutter:** Register the `diya://` deep link scheme. On scan, navigate to Connect screen with pre-filled wholesaler.  
**Dashboard:** `GET /api/wholesaler/settings/qr` returns a base64 PNG of the QR code.

---

### C.3 — Order Auto-Expiry

**Problem:** A retailer places an order. The wholesaler is on vacation and never accepts it. The order sits in PLACED state forever. The retailer's `reservedStock` keeps items locked. The retailer doesn't know whether to reorder elsewhere.

**Fix:**
1. Add `autoExpiresAt` field to orders. Default: `placedAt + 48 hours` (configurable by wholesaler in settings).
2. Scheduled job runs hourly: find PLACED orders past `autoExpiresAt`, transition them to `CANCELLED`.
3. Notify retailer: "Your order was auto-cancelled as it wasn't accepted within 48 hours."
4. Stock reservation is released via `reconcileReservedStockForWholesaler()`.

---

### C.4 — WhatsApp Business API Notifications

**Why WhatsApp over push notifications:** In India, push notifications are ignored. WhatsApp messages are read. For B2B use cases, a WhatsApp message "Your order of ₹12,500 has been dispatched by ABC Distributors" is far more valuable than a push notification.

**Providers:** Interakt, Wati, or WhatsApp Business API directly (Meta). Cost: ~₹0.30–₹0.50 per message.

**Phase 1 (most important messages only):**
- Retailer gets WhatsApp when order is accepted
- Retailer gets WhatsApp when order is dispatched
- Wholesaler gets WhatsApp when a large order is placed (amount > ₹10,000)
- Retailer gets WhatsApp payment reminder 1 day before credit due date

**Phase 2:** Wholesaler configures which events trigger WhatsApp from their settings page.

---

### C.5 — Price Lists Per Retailer

**Why:** A distributor gives different prices to different retailers based on volume, loyalty, or negotiation. Modern distributors are very selective about this.

**Design:**
1. New entity: `RetailerPriceOverride` — `(wholesaler_id, retailer_id, product_id, custom_price)`
2. When retailer fetches product catalog: join against `RetailerPriceOverride` — if a row exists, use `custom_price` instead of `product.sellingPrice`
3. Dashboard: On Retailer Profile page → "Price Overrides" tab → add/remove per-product custom prices
4. Cart and checkout use the effective price (override > default)

---

### C.6 — Return / Refund Flow

**Why:** A retailer receives a damaged consignment. Currently there is no way to handle this in Diya. The distributor has to adjust manually in Tally.

**Design:**
1. Retailer (Flutter) or Wholesaler (Dashboard) can raise a "Return Request" against a DELIVERED or COMPLETED order.
2. Return request has: `items[]`, `reason`, `photos[]` (optional).
3. Wholesaler approves or rejects the return.
4. On approval: create a CREDIT ledger entry for the return amount (reversal). Update stock.
5. Optionally generate a "Credit Note" document (like an invoice but negative).

---

### C.7 — API Versioning

**Problem:** When you release a new Flutter app version that expects a different API response shape, old app installs break because the backend changed.

**Fix:** Version your API from the start:
- All endpoints become `/api/v1/wholesaler/**`, `/api/v1/retailer/**`
- When you break a response shape, create `/api/v2/...` while keeping v1 alive for 3 months
- Flutter `dio_client.dart`: use `baseUrl = "$base/api/v1"`
- Add `X-App-Version` header from Flutter on every request — backend can log which versions are still calling which endpoints

This is a 2-hour change now. It's a painful refactor later.

---

### C.8 — Database Backup Strategy

**Current state:** No backup strategy documented or implemented.

**Minimum viable backup:**
1. GCP Cloud SQL (if using managed Postgres): enable automated backups (daily, 7-day retention). One checkbox.
2. If self-hosted Postgres on GCP VM: add a cron job to run `pg_dump` and upload to a GCP Cloud Storage bucket:
   ```bash
   # Daily at 2 AM
   0 2 * * * pg_dump $DATABASE_URL | gzip > /tmp/backup-$(date +%Y%m%d).sql.gz && gsutil cp /tmp/backup-*.sql.gz gs://diya-backups/
   ```
3. Test restoring from backup at least once before going to production.

**Rule:** Never go to production without a tested backup and restore process.

---

*Last updated: 2026-09-30*  
*This document reflects the actual codebase state as of this date. Revisit after each phase is complete.*
