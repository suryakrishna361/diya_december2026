# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Diya is a B2B wholesale platform with three sub-projects in a single monorepo:

| Sub-project | Path | Purpose |
|---|---|---|
| Spring Boot REST API | `backend/` | Shared backend for both frontends, runs on port 8081 |
| Flutter mobile app | `diya_frontend/` | Retailer-facing mobile app (Android/iOS/Web) |
| React web dashboard | `DiyaWholesalerDashboard/` | Wholesaler-facing web dashboard |

## Commands

### Backend (Spring Boot, Java 17, Maven)
```bash
cd backend
./mvnw spring-boot:run          # Start dev server on :8081
./mvnw clean package -DskipTests  # Build JAR (used by CI)
./mvnw test                     # Run all tests
./mvnw test -Dtest=OrderServiceTest  # Run a single test class
```

### Wholesaler Dashboard (React + Vite + TypeScript)
```bash
cd DiyaWholesalerDashboard
npm install
npm run dev:client              # Vite dev server on :5000 (frontend only)
npm run dev                     # Express + Vite dev server (full stack)
npm run build                   # Production build to dist/
npm run check                   # TypeScript type check
npm run db:push                 # Push Drizzle schema to DB
```

### Flutter App (Retailer)
```bash
cd diya_frontend
flutter pub get                 # Install dependencies
flutter run                     # Run on connected device/emulator
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:8081  # Android emulator
flutter build apk               # Build release APK
flutter test                    # Run tests
```

## Architecture

### API Routing
Both frontends share the single Spring Boot backend (`backend/`, port 8081).

- **Retailer routes**: `/api/retailer/**` — consumed exclusively by Flutter
- **Wholesaler routes**: `/api/wholesaler/**` — consumed exclusively by Dashboard
- **Auth routes**: `/api/auth/**` — public; consumed by both

The Dashboard API base URL is controlled by `VITE_API_BASE_URL` (set to `/api` in production via `client/.env.production`, proxied through GCP Nginx/Express). Flutter resolves the base URL in `lib/config/dio_client.dart`: uses `https://diyadigital.in` in release mode, `http://localhost:8081` in debug.

### Authentication
- **Token format**: JWT, issued by backend, carries `identifier` (phone or email) + `role` (WHOLESALER, RETAILER, ADMIN)
- **Flutter**: Stores token in `FlutterSecureStorage` key `jwt_token`; injected via `_AuthInterceptor` in `DioClient`
- **Dashboard**: Stores token in `localStorage` key `token`; injected via axios interceptor in `client/src/lib/axios.ts`; 401 responses auto-redirect to `/login`; 403 responses are handled in-page (do **not** trigger logout)
- Backend extracts identity via `SecurityContextHolder.getContext().getAuthentication().getName()` — this returns the phone or email string, not a UUID

### Core Domain Design
- **Connection gating**: A retailer can only browse products from wholesalers where a `Connection` record exists with `status = APPROVED`. Product visibility is enforced in `RetailerProductController`.
- **Multi-wholesaler carts**: Each retailer has a separate `Cart` per wholesaler (`carts` table has a `(wholesaler_id, retailer_id)` pair). Cart quantity is scoped to the selected wholesaler.
- **Price snapshots**: `OrderItem` stores `unitPriceSnapshot`, `productNameSnapshot`, and `unitSnapshot` at checkout time so historical orders are never affected by product edits.
- **Ledger system**: The `ledger_entries` table is separate from `payments`. Orders create DEBIT entries; confirmed payments create CREDIT entries. Outstanding balance = Σ(DEBIT) − Σ(CREDIT) per wholesaler-retailer pair.
- **OTP in demo**: The backend returns the OTP in the response body directly (not SMS) for demo/testing. See `POST /api/auth/send-otp` response shape.

### Backend Layer Structure
`Controller → Service → Repository` — business logic lives only in services. Controllers extract the authenticated user identifier and delegate to service methods. Services use `@Transactional`.

- **DTOs**: Request DTOs named `<Action><Entity>Request`; response DTOs named `<Entity>ResponseDTO` or `<Entity><Purpose>DTO`. Use `@Builder` + Lombok.
- **Entities**: 14 JPA entities in `backend/src/main/java/com/diya/backend/entity/`. All PKs are UUID auto-generated.
- **CORS**: Configured in `SecurityConfig.java` — allows `http://localhost:*` and `https://*.vercel.app`. Some controllers also declare `@CrossOrigin(origins="*")`.

### Dashboard Express Server
The `DiyaWholesalerDashboard/server/` directory is an Express/Drizzle scaffold included by the Replit template but is **not** the real API. The actual API is Spring Boot. The Express server only serves static files in production and the Vite dev proxy in development.

## Documentation (Keep Updated)

When making API or schema changes, update the relevant docs in `docs/`:
- `docs/API_MAP.md` — all REST endpoints with request/response shapes and which frontend uses them
- `docs/DB_SCHEMA.md` — entity fields, constraints, and relationships
- `docs/FRONTEND_MAP.md` — Flutter screens/services and Dashboard pages/services
- `docs/PROJECT_MAP.md` — core flows and module overview

## Git & Branch Conventions

- Feature branches: `feature/<feature-name>`
- Bug fix branches: `fix/<bug-name>`
- Merge feature/fix branches into `dev`; merge `dev` into `main` after testing
- Never commit directly to `main`
- Commit message format: `<type>(<scope>): <subject>` — types: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`

## CI/CD (`.github/workflows/deploy.yml`)

Triggered on push to `main`:
1. Builds backend JAR → Docker image → pushes to Docker Hub
2. Builds dashboard static files (`npm run build`)
3. Transfers `DiyaWholesalerDashboard/dist/` to GCP via SCP
4. SSH into GCP, runs `docker compose pull backend && docker compose up -d`

Required GitHub secrets: `DOCKER_HUB_USERNAME`, `DOCKER_HUB_TOKEN`, `GCP_IP_ADDRESS`, `GCP_SSH_PRIVATE_KEY`.
