# =============================================================================
# Diya B2B Platform — Full Setup Script (Windows 11)
# Run this once to install all system tools + pull all library dependencies
#
# How to run:
#   1. Right-click PowerShell → "Run as Administrator"
#   2. Navigate to this folder:  cd "C:\path\to\DIYA-fullsystem"
#   3. Allow scripts:            Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
#   4. Run:                      .\setup.ps1
# =============================================================================

$ErrorActionPreference = "Stop"
$ScriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Path

function Print-Header($msg) {
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host "  $msg" -ForegroundColor Cyan
    Write-Host "========================================" -ForegroundColor Cyan
}

function Print-OK($msg)   { Write-Host "[OK]   $msg" -ForegroundColor Green }
function Print-SKIP($msg) { Write-Host "[SKIP] $msg" -ForegroundColor Yellow }
function Print-INFO($msg) { Write-Host "[INFO] $msg" -ForegroundColor White }
function Print-WARN($msg) { Write-Host "[WARN] $msg" -ForegroundColor Magenta }
function Print-ERR($msg)  { Write-Host "[ERR]  $msg" -ForegroundColor Red }

# ─────────────────────────────────────────────
# Helper: check if a command exists
# ─────────────────────────────────────────────
function Command-Exists($cmd) {
    return ($null -ne (Get-Command $cmd -ErrorAction SilentlyContinue))
}

# ─────────────────────────────────────────────
# Helper: install with winget (skip if already present)
# ─────────────────────────────────────────────
function Winget-Install($packageId, $friendlyName) {
    Print-INFO "Checking $friendlyName ..."
    $result = winget list --id $packageId 2>&1
    if ($LASTEXITCODE -eq 0 -and $result -match $packageId) {
        Print-SKIP "$friendlyName already installed"
    } else {
        Print-INFO "Installing $friendlyName via winget ..."
        winget install --id $packageId --silent --accept-package-agreements --accept-source-agreements
        if ($LASTEXITCODE -eq 0) {
            Print-OK "$friendlyName installed"
        } else {
            Print-WARN "$friendlyName install may have failed - check manually"
        }
    }
}

# ─────────────────────────────────────────────
# Refresh PATH so newly installed tools are found
# ─────────────────────────────────────────────
function Refresh-Path {
    $env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" +
                [System.Environment]::GetEnvironmentVariable("Path","User")
}

# =============================================================================
# 1. SYSTEM TOOLS (via winget)
# =============================================================================
Print-Header "Step 1 — Installing system tools"

# Check winget is available (comes with Windows 11)
if (-not (Command-Exists "winget")) {
    Print-ERR "winget not found. Update Windows App Installer from the Microsoft Store and re-run."
    exit 1
}

# Java 17 (Eclipse Temurin JDK)
Winget-Install "EclipseAdoptium.Temurin.17.JDK" "Java 17 JDK (Temurin)"

# Node.js 20 LTS
Winget-Install "OpenJS.NodeJS.LTS" "Node.js 20 LTS"

# Flutter SDK
Winget-Install "Google.Flutter" "Flutter SDK"

# PostgreSQL 17
Winget-Install "PostgreSQL.PostgreSQL.17" "PostgreSQL 17"

# Refresh PATH so java, node, flutter, psql are now visible
Refresh-Path

# =============================================================================
# 2. VERIFY TOOL VERSIONS
# =============================================================================
Print-Header "Step 2 — Verifying installed tools"

$allGood = $true

if (Command-Exists "java") {
    $jv = (java -version 2>&1)[0]
    Print-OK "Java   : $jv"
} else {
    Print-WARN "java not on PATH yet — open a new terminal after this script finishes"
    $allGood = $false
}

if (Command-Exists "node") {
    Print-OK "Node   : $(node -v)"
    Print-OK "npm    : $(npm -v)"
} else {
    Print-WARN "node not on PATH yet — open a new terminal after this script finishes"
    $allGood = $false
}

if (Command-Exists "flutter") {
    Print-OK "Flutter: $(flutter --version --machine 2>$null | ConvertFrom-Json | Select-Object -ExpandProperty flutterVersion 2>$null)"
} else {
    Print-WARN "flutter not on PATH yet — you may need to add Flutter\bin to PATH manually"
    Print-INFO "Default location after winget install: C:\Users\$env:USERNAME\flutter\bin"
    $allGood = $false
}

if (Command-Exists "psql") {
    Print-OK "psql   : $(psql --version)"
} else {
    Print-WARN "psql not on PATH — PostgreSQL may need a restart or PATH update"
    $allGood = $false
}

# =============================================================================
# 3. DATABASE SETUP
# =============================================================================
Print-Header "Step 3 — Setting up PostgreSQL database"

if (Command-Exists "psql") {

    # Create diya_user if it does not already exist
    Print-INFO "Creating diya_user (you may be prompted for the postgres password) ..."
    $userExists = psql -U postgres -tAc 'SELECT 1 FROM pg_roles WHERE rolname=''diya_user''' 2>&1
    if ($userExists -match '1') {
        Print-SKIP "User diya_user already exists"
    } else {
        psql -U postgres -c 'CREATE USER diya_user WITH PASSWORD ''diya123'';' 2>&1 | Out-Null
        Print-OK "Created user diya_user"
    }

    # Create database if it does not already exist
    $dbExists = psql -U postgres -tAc 'SELECT 1 FROM pg_database WHERE datname=''diya_db''' 2>&1
    if ($dbExists -match '1') {
        Print-SKIP "Database 'diya_db' already exists"
    } else {
        psql -U postgres -c 'CREATE DATABASE diya_db OWNER diya_user;' 2>&1 | Out-Null
        Print-OK "Database 'diya_db' created"
    }

    # Grant privileges
    psql -U postgres -d diya_db -c 'GRANT ALL PRIVILEGES ON DATABASE diya_db TO diya_user;' 2>&1 | Out-Null
    psql -U postgres -d diya_db -c 'GRANT ALL ON SCHEMA public TO diya_user;' 2>&1 | Out-Null
    psql -U postgres -d diya_db -c 'ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO diya_user;' 2>&1 | Out-Null
    psql -U postgres -d diya_db -c 'ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO diya_user;' 2>&1 | Out-Null
    Print-OK "Privileges granted to diya_user on diya_db"

} else {
    Print-WARN "psql not found — skipping database setup"
    Print-INFO "After PostgreSQL is on your PATH, run this manually in psql:"
    Print-INFO "  CREATE DATABASE diya_db;"
    Print-INFO "  CREATE USER diya_user WITH PASSWORD 'diya123';"
    Print-INFO "  GRANT ALL PRIVILEGES ON DATABASE diya_db TO diya_user;"
    Print-INFO "  \c diya_db"
    Print-INFO "  GRANT ALL ON SCHEMA public TO diya_user;"
}

# =============================================================================
# 4. DASHBOARD — npm install (equivalent of pip install)
# =============================================================================
Print-Header "Step 4 — Dashboard: npm install (reads package.json)"

$dashboardDir = Join-Path $ScriptRoot "DiyaWholesalerDashboard"

if (Command-Exists "npm") {
    Push-Location $dashboardDir
    Print-INFO "Running npm install in DiyaWholesalerDashboard/ ..."
    npm install
    if ($LASTEXITCODE -eq 0) {
        Print-OK "Dashboard npm packages installed"
    } else {
        Print-ERR "npm install failed — check errors above"
    }
    Pop-Location
} else {
    Print-WARN "npm not found — skipping dashboard dependencies"
}

# Create .env file for dashboard if it doesn't exist
$envFile = Join-Path $dashboardDir ".env"
if (-not (Test-Path $envFile)) {
    "VITE_API_BASE_URL=http://localhost:8081/api" | Out-File -FilePath $envFile -Encoding utf8
    Print-OK "Created DiyaWholesalerDashboard/.env  (VITE_API_BASE_URL=http://localhost:8081/api)"
} else {
    Print-SKIP ".env file already exists in DiyaWholesalerDashboard/"
}

# =============================================================================
# 5. BACKEND — Maven dependency download (equivalent of pip install)
# =============================================================================
Print-Header "Step 5 — Backend: Maven dependency download (reads pom.xml)"

$backendDir = Join-Path $ScriptRoot "backend"

if (Command-Exists "java") {
    Push-Location $backendDir
    Print-INFO "Running mvnw dependency:resolve in backend/ ..."
    Print-INFO "(First run downloads ~200MB to your local Maven cache - this is normal)"

    # Use mvnw.cmd on Windows
    if (Test-Path "mvnw.cmd") {
        .\mvnw.cmd dependency:resolve -q
    } else {
        .\mvnw dependency:resolve -q
    }

    if ($LASTEXITCODE -eq 0) {
        Print-OK "Backend Maven dependencies downloaded"
    } else {
        Print-WARN "Maven dependency resolve had warnings — it will retry on first run"
    }
    Pop-Location
} else {
    Print-WARN "java not found — skipping backend dependency download"
    Print-INFO "After Java is on your PATH, run: cd backend && ./mvnw dependency:resolve"
}

# =============================================================================
# 6. FLUTTER — flutter pub get (equivalent of pip install)
# =============================================================================
Print-Header "Step 6 — Flutter app: flutter pub get (reads pubspec.yaml)"

$flutterDir = Join-Path $ScriptRoot "diya_frontend"

if (Command-Exists "flutter") {
    Push-Location $flutterDir
    Print-INFO "Running flutter pub get in diya_frontend/ ..."
    flutter pub get
    if ($LASTEXITCODE -eq 0) {
        Print-OK "Flutter packages installed"
    } else {
        Print-ERR "flutter pub get failed — check errors above"
    }
    Pop-Location
} else {
    Print-WARN "flutter not found — skipping Flutter dependencies"
    Print-INFO "After Flutter is on your PATH, run: cd diya_frontend && flutter pub get"
}

# =============================================================================
# DONE
# =============================================================================
Print-Header "Setup Complete"

Write-Host ""
Write-Host "What was installed:" -ForegroundColor White
Write-Host "  - System tools    : Java 17, Node.js 20, Flutter, PostgreSQL (via winget)" -ForegroundColor White
Write-Host "  - Dashboard libs  : node_modules/ in DiyaWholesalerDashboard/" -ForegroundColor White
Write-Host "  - Backend libs    : Maven dependencies in ~/.m2 cache" -ForegroundColor White
Write-Host "  - Flutter libs    : packages in diya_frontend/" -ForegroundColor White
Write-Host "  - Database        : diya_db + diya_user created in PostgreSQL" -ForegroundColor White
Write-Host "  - .env file       : DiyaWholesalerDashboard/.env" -ForegroundColor White
Write-Host ""
Write-Host "IMPORTANT: Open a NEW terminal before running the app" -ForegroundColor Yellow
Write-Host "(The new PATH entries for Java, Node, Flutter won't apply until you do)" -ForegroundColor Yellow
Write-Host ""
Write-Host "To start the project, open 3 terminals and run:" -ForegroundColor Cyan
Write-Host ""
Write-Host "  Terminal 1 (backend):"  -ForegroundColor Green
Write-Host "    cd backend"
Write-Host "    .\mvnw.cmd spring-boot:run -Dspring-boot.run.profiles=dev"
Write-Host ""
Write-Host "  Terminal 2 (dashboard):" -ForegroundColor Green
Write-Host "    cd DiyaWholesalerDashboard"
Write-Host "    npm run dev:client"
Write-Host ""
Write-Host "  Terminal 3 (flutter app):" -ForegroundColor Green
Write-Host "    cd diya_frontend"
Write-Host "    flutter run"
Write-Host ""
Write-Host "Then open: http://localhost:5000 for the wholesaler dashboard" -ForegroundColor Cyan
Write-Host "           http://localhost:8081/api/test to verify backend is up" -ForegroundColor Cyan
Write-Host ""

if (-not $allGood) {
    Write-Host "Some tools were not detected on PATH during this run." -ForegroundColor Yellow
    Write-Host "This is normal if they were just installed — open a new terminal and they will be available." -ForegroundColor Yellow
}
