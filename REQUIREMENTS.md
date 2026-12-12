# REQUIREMENTS — Diya B2B Platform

Everything you need to install and run all three parts of this project on your local machine.

---

## Overview of What Needs to Run

| Component | Folder | Port | Needs |
|-----------|--------|------|-------|
| Spring Boot backend | `backend/` | 8081 | Java 17, PostgreSQL |
| Wholesaler dashboard | `DiyaWholesalerDashboard/` | 5000 | Node.js 20 |
| Flutter retailer app | `diya_frontend/` | device/emulator | Flutter SDK |
| PostgreSQL database | — | 5432 | PostgreSQL 14+ |

You do **not** need to install Maven separately — the repo includes `mvnw` (Maven Wrapper).

---

## Step 1 — Install Required Tools

### 1.1 Java 17 (JDK)

Download **Eclipse Temurin JDK 17** (free, recommended):
- Go to: https://adoptium.net/temurin/releases/
- Select: Version **17**, OS **Windows**, Architecture **x64**, Package **JDK**
- Download the `.msi` installer and run it
- During install, tick **"Add to PATH"** and **"Set JAVA_HOME"**

Verify after install (open a new terminal):
```
java -version
```
Expected output: `openjdk version "17.x.x"`

---

### 1.2 Node.js 20 LTS

Download from: https://nodejs.org/
- Click **"20.x.x LTS"** (the recommended version)
- Download the Windows `.msi` installer and run it
- npm is included automatically

Verify:
```
node -v
npm -v
```
Expected: `v20.x.x` and `10.x.x`

---

### 1.3 Flutter SDK

Download from: https://flutter.dev/docs/get-started/install/windows
- Download the Flutter SDK zip for Windows
- Extract it to a folder like `C:\flutter`
- Add `C:\flutter\bin` to your system PATH

Verify:
```
flutter --version
flutter doctor
```
Flutter doctor will tell you what else is needed (Android Studio, etc.).

**Dart is included inside Flutter** — you do not need to install Dart separately.

**For Android development** (to run the retailer app on an emulator or phone):
- Download Android Studio from: https://developer.android.com/studio
- During setup, install the **Android SDK** and create an **Android Virtual Device (AVD)**
- Run `flutter doctor` again — it will guide you through accepting licenses

---

### 1.4 PostgreSQL 14+

Download from: https://www.postgresql.org/download/windows/
- Run the installer
- During setup:
  - Remember the **password** you set for the `postgres` superuser
  - Keep the default port: **5432**
  - Install **pgAdmin** (optional but useful GUI)

Verify (open **SQL Shell (psql)** from the Start Menu):
```
psql -U postgres
```

---

## Step 2 — Set Up the Database

Open **SQL Shell (psql)** or pgAdmin and run these commands:

```sql
-- Create the database
CREATE DATABASE diya_db;

-- Create the user
CREATE USER diya_user WITH PASSWORD 'diya123';

-- Grant permissions
GRANT ALL PRIVILEGES ON DATABASE diya_db TO diya_user;

-- Connect to the new database and grant schema permissions
\c diya_db
GRANT ALL ON SCHEMA public TO diya_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO diya_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO diya_user;
```

> The backend uses **Flyway** migrations — it will create all tables automatically on first run. You only need to create the empty database and user above.

---

## Step 3 — Set Up Environment Files

### 3.1 Backend — `application-dev.properties`

The backend already has a dev config at `backend/src/main/resources/application-dev.properties`.

Open that file and verify these values match your PostgreSQL setup:

```properties
server.port=8081
spring.datasource.url=jdbc:postgresql://localhost:5432/diya_db
spring.datasource.username=diya_user
spring.datasource.password=diya123
```

If you used a different database name, username, or password during PostgreSQL setup, update them here.

### 3.2 Dashboard — `.env` file

Create a new file at `DiyaWholesalerDashboard/.env` with this content:

```env
VITE_API_BASE_URL=http://localhost:8081/api
```

This tells the dashboard where to find the backend during local development.

---

## Step 4 — Run Each Component

Open **three separate terminals** and run each command in its own terminal.

### Terminal 1 — Start the Database
PostgreSQL runs as a Windows service automatically after installation. You don't need to start it manually. To confirm it's running, open **Services** (press `Win + R`, type `services.msc`) and look for **postgresql-x64-17** (or similar) — it should say "Running".

### Terminal 2 — Start the Backend

```bash
cd backend
./mvnw spring-boot:run -Dspring-boot.run.profiles=dev
```

First run will download all Maven dependencies (~200 MB). This takes a few minutes.

**Expected output when ready:**
```
Started BackendApplication in X.XXX seconds
Tomcat started on port(s): 8081
```

You can verify it's running by opening: http://localhost:8081/api/test

### Terminal 3 — Start the Dashboard

```bash
cd DiyaWholesalerDashboard
npm install
npm run dev:client
```

First run will download Node modules (~500 MB). This takes a few minutes.

**Expected output when ready:**
```
VITE v7.x.x  ready in XXX ms
➜  Local:   http://localhost:5000/
```

Open http://localhost:5000 in your browser.

### Terminal 4 — Run the Flutter App (optional)

```bash
cd diya_frontend
flutter pub get
flutter run
```

`flutter run` will show a list of available devices/emulators. Choose one.

For Android emulator — make sure you have created an AVD in Android Studio first.

---

## Summary — Versions Required

| Tool | Required Version | Download |
|------|-----------------|---------|
| JDK (Java) | **17** (LTS) | https://adoptium.net/temurin/releases/ |
| Node.js | **20** (LTS) | https://nodejs.org/ |
| npm | 10+ (comes with Node 20) | — |
| Flutter SDK | **3.5.0 or higher** | https://flutter.dev/docs/get-started/install/windows |
| Android Studio | Latest stable | https://developer.android.com/studio |
| PostgreSQL | **14 or higher** | https://www.postgresql.org/download/windows/ |

---

## Dependency Files Already in the Repo

You do **not** need to manually install Java libraries, Node packages, or Flutter packages — they are declared in these files and downloaded automatically on first run:

| File | What it installs | How |
|------|-----------------|-----|
| `backend/pom.xml` | All Java/Spring dependencies (Spring Boot, Hibernate, JWT, Lombok, Flyway, etc.) | `./mvnw spring-boot:run` auto-downloads |
| `DiyaWholesalerDashboard/package.json` | All Node packages (React, Vite, Radix UI, TanStack Query, etc.) | `npm install` downloads them |
| `diya_frontend/pubspec.yaml` | All Flutter/Dart packages (Riverpod, Dio, flutter_secure_storage, etc.) | `flutter pub get` downloads them |

---

## Common Issues

**`./mvnw` not executable on Windows (permission error)**
```bash
# Run this instead:
mvnw.cmd spring-boot:run -Dspring-boot.run.profiles=dev
```

**Backend fails with `Connection refused` to PostgreSQL**
- Make sure PostgreSQL service is running (check Services in Windows)
- Make sure `diya_db` database and `diya_user` were created correctly (Step 2)
- Check the username/password in `application-dev.properties`

**Backend fails with Flyway error on startup**
```
Found non-empty schema(s) ... without schema history table
```
Add this to `application-dev.properties`:
```properties
spring.flyway.baseline-on-migrate=true
```
This is already in the file — make sure it's not commented out.

**Dashboard shows `Network Error` or blank data**
- Make sure the backend is running on port 8081 before starting the dashboard
- Check that `DiyaWholesalerDashboard/.env` contains `VITE_API_BASE_URL=http://localhost:8081/api`

**`flutter doctor` shows Android toolchain errors**
- Open Android Studio → SDK Manager → install Android SDK
- Run: `flutter doctor --android-licenses` and accept all licenses

**Port 8081 already in use**
- Change `server.port` in `application-dev.properties` to another port (e.g., 8082)
- Update `VITE_API_BASE_URL` in the dashboard `.env` to match

---

## Quick Verify Checklist

After everything is running, test these in order:

- [ ] http://localhost:8081/api/test → should return a response (not an error page)
- [ ] http://localhost:5000 → should show the Diya landing page
- [ ] Click "Get Started" / "Sign Up" on dashboard → OTP will appear on screen (demo mode)
- [ ] Flutter app launches on emulator → splash screen appears → welcome screen
