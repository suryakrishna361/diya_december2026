# 🧪 Testing on Sumanth's Laptop - Complete Guide

## **Current Situation:**
- **Your Laptop (Deekshitha):** Development machine, code is here
- **Sumanth's Laptop:** Has Tally installed, will do actual testing

---

## **🎯 Recommended Approach: Option A (Copy Everything)**

This is the **simplest** for testing:

### **Step 1: Prepare on Your Laptop (Deekshitha)**

#### 1.1 Rebuild Bridge with TALLY_PING Support
```bash
cd C:\Users\GSaiDeekshitha\Desktop\diya_december2026\tally-bridge
build.bat
```

**Wait for:** "Build complete!"

#### 1.2 Verify the new exe was created
```bash
dir dist\DIYATallyBridge.exe
```

You should see today's date/time on the file.

---

### **Step 2: Copy Project to Sumanth's Laptop**

#### 2.1 Zip or Copy the Entire Project
Copy this folder to Sumanth's laptop:
```
C:\Users\GSaiDeekshitha\Desktop\diya_december2026
```

#### 2.2 On Sumanth's Laptop, Update the Path

Open: `backend\src\main\resources\application.properties`

Change this line:
```properties
# OLD (your laptop path):
bridge.exe.path=C:/Users/GSaiDeekshitha/Desktop/diya_december2026/tally-bridge/dist/DIYATallyBridge.exe

# NEW (Sumanth's laptop path - adjust if needed):
bridge.exe.path=C:/Users/VankadaraVenkataSuma/Desktop/diya_december2026/tally-bridge/dist/DIYATallyBridge.exe
```

Or wherever you copied the project on his laptop.

---

### **Step 3: Run Everything on Sumanth's Laptop**

#### 3.1 Start Backend
```bash
cd backend
start.bat
```

**Wait for:** "Started BackendApplication in X.XXX seconds"

#### 3.2 Start Dashboard
```bash
cd DiyaWholesalerDashboard
npm run dev:client
```

**Wait for:** "Local: http://localhost:5000/"

#### 3.3 Open Tally
- Launch Tally ERP
- Load a company (must see company name in title bar)

---

### **Step 4: Test the Fix!**

1. **Open browser:** `http://localhost:5000`

2. **Login** as wholesaler

3. **Go to:** Settings → Tally Integration

4. **Click:** "Download Bridge Setup"

5. **Extract ZIP** to Desktop or any folder

6. **Double-click:** `DIYATallyBridge.exe`
   - Green dot should appear in system tray

7. **Go back to dashboard**, click: "Check Tally Connection"

8. **Expected:** 
   ```
   ✅ Connected to Tally
   Company: [Sumanth's Tally Company Name]
   ```

---

## **🌐 Alternative: Option B (Network Testing)**

If you want to keep backend on YOUR laptop and test on Sumanth's:

### **On Your Laptop (Deekshitha):**

#### 1. Build bridge
```bash
cd tally-bridge
build.bat
```

#### 2. Find your laptop's IP address
```bash
ipconfig
```

Look for "IPv4 Address" (e.g., 192.168.1.100)

#### 3. Update application.properties
```properties
app.base-url=http://192.168.1.100:8081
bridge.exe.path=C:/Users/GSaiDeekshitha/Desktop/diya_december2026/tally-bridge/dist/DIYATallyBridge.exe
```

#### 4. Start backend
```bash
cd backend
start.bat
```

#### 5. Start dashboard
```bash
cd DiyaWholesalerDashboard
npm run dev:client
```

---

### **On Sumanth's Laptop:**

#### 1. Open Tally (with company loaded)

#### 2. Open browser to YOUR laptop:
```
http://192.168.1.100:5000
```
(Use your actual IP address)

#### 3. Login and go to Settings → Tally

#### 4. Download Bridge Setup and run

#### 5. Test "Check Tally Connection"

---

## **📋 Important Notes for Network Testing:**

✅ **Both laptops must be on SAME WiFi network**

✅ **Windows Firewall:** May need to allow ports 8081 and 5000 on your laptop

✅ **To allow firewall (on your laptop):**
```powershell
# Run as Administrator
netsh advfirewall firewall add rule name="Diya Backend" dir=in action=allow protocol=TCP localport=8081
netsh advfirewall firewall add rule name="Diya Dashboard" dir=in action=allow protocol=TCP localport=5000
```

---

## **🚀 For Production Testing (Option C):**

If you want to test on actual deployed GCP:

### 1. Build backend JAR
```bash
cd backend
mvnw clean package -DskipTests
```

### 2. Build dashboard
```bash
cd DiyaWholesalerDashboard
npm run build
```

### 3. Upload new bridge exe to GCP server
```bash
# Via SCP or whatever method you use
scp tally-bridge/dist/DIYATallyBridge.exe user@gcp-server:/path/to/bridge/
```

### 4. Update production application.properties
```properties
app.base-url=https://diyadigital.in
bridge.exe.path=/path/to/bridge/DIYATallyBridge.exe
```

### 5. Deploy and test from Sumanth's laptop using production URL

---

## **🎯 Which Option Should You Choose?**

| Option | When to Use | Pros | Cons |
|--------|-------------|------|------|
| **A: Copy Everything** | Quick local testing | Easiest, no network issues | Need to copy files |
| **B: Network Testing** | Test real network scenario | Closer to production | Firewall issues possible |
| **C: GCP Production** | Final verification | Real production test | More setup needed |

---

## **💡 My Recommendation for You:**

**Start with Option A** (Copy Everything):

1. ✅ Rebuild bridge on your laptop
2. ✅ Copy project folder to USB drive
3. ✅ Paste on Sumanth's laptop
4. ✅ Update `bridge.exe.path` on Sumanth's laptop
5. ✅ Run everything locally on Sumanth's laptop
6. ✅ Test!

**Why?** Simplest, no network complications, works even offline.

---

## **🔧 Quick Troubleshooting:**

### Bridge path not found?
```bash
# On Sumanth's laptop, verify path exists:
dir C:\Users\VankadaraVenkataSuma\Desktop\diya_december2026\tally-bridge\dist\DIYATallyBridge.exe

# If different location, update application.properties accordingly
```

### Backend can't find bridge exe?
Check backend logs for:
```
DIYA Tally Bridge — Setup Instructions
```

If you see "bridge exe not available" - path is wrong.

---

## **✅ Final Checklist:**

**On Your Laptop:**
- [ ] Rebuild bridge with `build.bat`
- [ ] Verify `dist/DIYATallyBridge.exe` has today's timestamp
- [ ] Copy project to USB/network drive

**On Sumanth's Laptop:**
- [ ] Copy project folder from USB
- [ ] Update `bridge.exe.path` in `application.properties`
- [ ] Open Tally with company loaded
- [ ] Run `backend/start.bat`
- [ ] Run `npm run dev:client` in dashboard folder
- [ ] Test "Download Bridge Setup" → should work
- [ ] Test "Check Tally Connection" → should work!

---

**Questions? Need help with specific step? Let me know!** 🚀
