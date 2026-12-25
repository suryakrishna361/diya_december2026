# DIYA — B2B Wholesale Platform

DIYA connects wholesalers and retailers on a single platform. Wholesalers manage their product catalogue, track orders, record payments, and sync inventory from Tally. Retailers browse catalogues, place orders, and track their account balance — all from a mobile app.

**Live demo:** https://diya-fullsystem.vercel.app/
> The backend runs on a free-tier host and sleeps when idle. First "Send OTP" may take 3–4 minutes to wake it up. The OTP auto-fills once it's up.

---

## The Three Apps

| App | Folder | Who uses it | Tech |
|---|---|---|---|
| REST API (backend) | `backend/` | Shared by both frontends | Spring Boot 3, Java 17, PostgreSQL |
| Wholesaler Dashboard | `DiyaWholesalerDashboard/` | Wholesaler (web browser) | React 19, Vite, TypeScript, Tailwind |
| Retailer App | `diya_frontend/` | Retailer (phone) | Flutter 3 |

All three share one backend running on port **8081**.

---

## Run Locally — Two Ways

### Option A: Docker (Recommended — no coding tools needed)

This is the fastest way to run the full stack on any Windows machine. You only need **Docker Desktop**.

**Step 1 — Install Docker Desktop (one-time)**
1. Download from https://www.docker.com/products/docker-desktop
2. Install it and restart your computer
3. Open Docker Desktop from the Start menu and wait until the whale icon in the taskbar is steady (not animated)

**Step 2 — Get the code (one-time)**

If you have Git installed:
```bash
git clone https://github.com/suryakrishna361/diya_december2026.git
cd DIYA-fullsystem
```

Or download the ZIP from GitHub and extract it.

**Step 3 — Start the app**

Double-click **`START.bat`** in the project folder.

- First run: takes 5–10 minutes (downloads Java, Node, Postgres images)
- After that: starts in under a minute

**Step 4 — Open in browser**

```
http://localhost:5000       ← Wholesaler Dashboard
http://localhost:8081       ← Backend API (health check)
```

**Step 5 — Stop the app**

Double-click **`STOP.bat`**, or press `Ctrl+C` in the terminal window.

> Your data (database) is saved between restarts. To wipe everything and start fresh, run:
> `docker compose -f docker-compose.local.yml down --volumes`

---

### Option B: Developer Setup (from source)

Requires: **Java 17**, **Maven**, **Node.js 20**, **PostgreSQL 16**, **Flutter 3**

#### 1. Database

Create a local PostgreSQL database:
```sql
CREATE DATABASE diya_db;
CREATE USER diya_user WITH PASSWORD 'diya123';
GRANT ALL PRIVILEGES ON DATABASE diya_db TO diya_user;
```

#### 2. Backend

```bash
cd backend
./mvnw spring-boot:run -Dspring-boot.run.profiles=dev
```

Runs on **http://localhost:8081**. Flyway auto-creates all tables on first start.

#### 3. Wholesaler Dashboard

```bash
cd DiyaWholesalerDashboard
npm install
npm run dev:client
```

Runs on **http://localhost:5000**. The `VITE_API_BASE_URL` in `client/.env.development` points to `http://localhost:8081/api` by default.

#### 4. Flutter Retailer App

```bash
cd diya_frontend
flutter pub get
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:8081   # Android emulator
flutter run --dart-define=API_BASE_URL=http://localhost:8081   # iOS simulator
```

For a real Android device on the same Wi-Fi, replace `10.0.2.2` with your machine's local IP address (e.g. `192.168.1.5`).

---

## Tally Sync (Wholesaler Feature)

DIYA can pull your product stock and push invoices directly from/to Tally. A small Windows background app called **DIYATallyBridge** handles the communication between Tally and the DIYA backend.

### How to set it up

**Prerequisites:** Tally must have its HTTP Server enabled.
In Tally: `F12 → Configure → TDL → Enable Tally.Developer 9 → HTTP Port: 9000`

**Step 1 — Download the bridge from the dashboard**
1. Log in to the Wholesaler Dashboard
2. Go to **Settings → Tally** tab
3. Click **"Download Bridge Setup (.zip)"**

The zip contains:
- `DIYATallyBridge.exe` — the bridge app (Windows only)
- `diya_bridge.json` — your account's config, pre-filled automatically
- `README.txt` — step-by-step instructions

**Step 2 — Run the bridge**
1. Extract the zip anywhere (Desktop is fine)
2. Double-click `DIYATallyBridge.exe`
3. A green dot appears in the system tray — sync is active
4. The bridge auto-starts on every computer restart

**Step 3 — Import from Tally**

In the dashboard, go to **Tally → Import** to pull your product list, stock quantities, HSN codes, and GST rates directly from Tally.

### How it works

```
Tally (port 9000) ←→ DIYATallyBridge.exe ←→ DIYA Backend (port 8081)
```

The bridge reads XML from Tally's HTTP server, transforms it, and pushes updates to the backend via a secure token. Each wholesaler gets a unique bridge token — it's embedded in `diya_bridge.json` automatically when you download the zip.

---

## Architecture

### API Routing

```
/api/auth/**         ← Public (OTP login, register)
/api/retailer/**     ← Flutter app only
/api/wholesaler/**   ← Dashboard only
```

### Authentication

- OTP-based login for both roles
- JWT token issued on login; carries `identifier` (phone/email) + `role` (WHOLESALER / RETAILER / ADMIN)
- **Dashboard:** token stored in `localStorage`, injected via axios interceptor
- **Flutter:** token stored in `FlutterSecureStorage`, injected via Dio interceptor
- Backend reads identity via `SecurityContextHolder` — returns the phone/email string, not a UUID

### Key Design Decisions

| Feature | How it works |
|---|---|
| **Connection gating** | Retailers only see products from wholesalers where a `Connection` record exists with `status = APPROVED` |
| **Multi-wholesaler carts** | Each retailer has a separate cart per wholesaler (`carts` table keyed by `wholesaler_id + retailer_id`) |
| **Price snapshots** | `OrderItem` stores `unitPriceSnapshot`, `productNameSnapshot`, `unitSnapshot` at checkout — historical orders are never affected by later product edits |
| **Ledger** | Separate from payments. Orders create DEBIT entries; confirmed payments create CREDIT entries. Balance = Σ(DEBIT) − Σ(CREDIT) per pair |
| **OTP in demo** | Backend returns the OTP in the response body directly (no SMS) so you can test without a phone |

### Folder Structure

```
DIYA-fullsystem/
├── backend/                    Spring Boot API
│   └── src/main/java/com/diya/backend/
│       ├── controller/         HTTP layer only — no logic
│       ├── service/            All business logic (@Transactional)
│       ├── repository/         Spring Data JPA
│       └── entity/             24 JPA entities (UUID PKs)
├── DiyaWholesalerDashboard/    React dashboard
│   ├── client/src/
│   │   ├── pages/              Route-level components
│   │   ├── services/           API calls (axios)
│   │   └── components/         Shared UI
│   └── server/                 Express scaffold (static file serving only)
├── diya_frontend/              Flutter app
│   └── lib/
│       ├── screens/            UI screens
│       ├── services/           API calls (Dio)
│       └── config/dio_client.dart   Base URL + auth interceptor
├── tally-bridge/               Python source + compiled exe
│   ├── main.py
│   └── dist/DIYATallyBridge.exe
├── docs/                       API map, DB schema, frontend map
├── docker-compose.local.yml    Local full-stack Docker setup
├── START.bat                   Windows: double-click to start
└── STOP.bat                    Windows: double-click to stop
```

---

## Dashboard Features

| Page | What it does |
|---|---|
| Dashboard | Sales overview, recent orders, quick stats |
| Orders | View and manage all incoming retailer orders |
| Products | Add/edit products with categories, HSN codes, GST rates |
| Retailers | Manage connected retailers, view their profiles |
| Khatabook | Ledger — outstanding balance per retailer |
| Payments | Record cash/UPI/NEFT payments, mark orders as paid |
| Analytics | Sales charts, revenue trends |
| Tally Import | Sync product catalogue and stock from Tally |
| Settings | Business profile, Tally config, bridge download |

---

## Retailer App Screens

| Screen | What it does |
|---|---|
| Connect | Search for wholesalers and send connection requests |
| Catalogue | Browse products by category from connected wholesalers |
| Cart | Add items, switch between wholesalers |
| Orders | View order history and status |
| Payments | View outstanding balance and payment history |
| Account | Profile, settings |

---

## Git Conventions

**Branches:**
- `feature/<name>` — new features
- `fix/<name>` — bug fixes
- Merge feature/fix → `dev` → test → merge `dev` → `main`
- Never commit directly to `main`

**Commit format:**
```
<type>(<scope>): <subject>

feat(orders): add bulk status update endpoint
fix(cart): clear cart after successful checkout
docs(api): update endpoint list in API_MAP.md
```

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`

---

## Deployment (CI/CD)

Pushing to `main` triggers `.github/workflows/deploy.yml` automatically:

1. Builds backend JAR → Docker image → pushes to Docker Hub
2. Builds dashboard static files (`npm run build`)
3. Copies `dist/` to GCP via SCP
4. SSH into GCP → `docker compose pull backend && docker compose up -d`

**Required GitHub secrets:**

| Secret | What it is |
|---|---|
| `DOCKER_HUB_USERNAME` | Docker Hub account username |
| `DOCKER_HUB_TOKEN` | Docker Hub access token |
| `GCP_IP_ADDRESS` | Your GCP VM's external IP |
| `GCP_SSH_PRIVATE_KEY` | SSH private key for GCP access |
| `SPRING_DATASOURCE_URL` | Production DB connection string |
| `SPRING_DATASOURCE_USERNAME` | Production DB username |
| `SPRING_DATASOURCE_PASSWORD` | Production DB password |

---

## Documentation

Detailed docs live in `docs/`:

| File | Contents |
|---|---|
| `docs/API_MAP.md` | All REST endpoints with request/response shapes |
| `docs/DB_SCHEMA.md` | Entity fields, constraints, relationships |
| `docs/FRONTEND_MAP.md` | Flutter screens/services and Dashboard pages |
| `docs/PROJECT_MAP.md` | Core flows and module overview |
