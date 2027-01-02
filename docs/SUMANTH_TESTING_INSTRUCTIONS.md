# 🧪 Testing Instructions for Sumanth

## **Hey Sumanth! Follow these steps to test the Tally Connection fix:**

---

## **📋 Prerequisites (One Time Setup):**

Make sure you have:
- ✅ Git installed
- ✅ Java 17+ installed
- ✅ Node.js installed (for dashboard)
- ✅ Python 3.9+ installed (for building bridge)
- ✅ Tally ERP installed with a company loaded

---

## **Step 1: Pull Latest Code from GitHub**

```bash
cd C:\Users\VankadaraVenkataSuma\Desktop
git clone <repo-url>
# OR if already cloned:
cd diya_december2026
git pull origin main
```

---

## **Step 2: Build the Bridge (Critical!)**

The bridge exe needs TALLY_PING support. Build it on your laptop:

```bash
cd tally-bridge
build.bat
```

**What you'll see:**
```
Installing build dependencies...
Building DIYATallyBridge.exe...
Build complete!
Find DIYATallyBridge.exe in the dist\ folder
```

**This creates:** `tally-bridge\dist\DIYATallyBridge.exe` (NEW version)

---

## **Step 3: Update Backend Configuration**

Open: `backend\src\main\resources\application.properties`

**Find this line:**
```properties
bridge.exe.path=C:/Users/GSaiDeekshitha/Desktop/diya_december2026/tally-bridge/dist/DIYATallyBridge.exe
```

**Change it to YOUR path:**
```properties
bridge.exe.path=C:/Users/VankadaraVenkataSuma/Desktop/diya_december2026/tally-bridge/dist/DIYATallyBridge.exe
```

**Or whatever your actual project path is!**

---

## **Step 4: Start Backend**

```bash
cd backend
start.bat
```

**Wait for this message:**
```
Started BackendApplication in X.XXX seconds
```

✅ Backend is running on `http://localhost:8081`

---

## **Step 5: Start Dashboard**

**Open a NEW terminal** (keep backend running) and:

```bash
cd DiyaWholesalerDashboard
npm install          # First time only
npm run dev:client
```

**Wait for:**
```
Local: http://localhost:5000/
```

✅ Dashboard is running on `http://localhost:5000`

---

## **Step 6: Open Tally**

Just launch Tally ERP on your laptop.

**Important:** Make sure a company is loaded (you should see the company name in Tally's window title bar).

---

## **Step 7: Test in Browser**

### 7.1 Open Dashboard
Open browser and go to: **`http://localhost:5000`**

### 7.2 Login
Login with your wholesaler credentials.

### 7.3 Go to Settings
Navigate to: **Settings → Tally Integration** tab

---

## **Step 8: Download Bridge Setup**

In the Tally Integration tab:

1. Click: **"Download Bridge Setup"** button
2. Save the ZIP file (e.g., to Desktop)
3. Extract the ZIP - you'll get:
   - `DIYATallyBridge.exe`
   - `diya_bridge.json`
   - `README.txt`

---

## **Step 9: Run the Bridge**

1. **Double-click:** `DIYATallyBridge.exe`
2. **Look at system tray** (bottom-right, near clock)
3. **You should see:** A **green dot** icon

✅ Bridge is running and connected!

**Tip:** Right-click the green dot → see menu options:
- DIYA Tally Bridge (name)
- Status message
- Open Log File
- Exit

---

## **Step 10: Test Tally Connection!**

Back in the browser (Settings → Tally Integration):

1. Click: **"Check Tally Connection"** button
2. Wait: 5-15 seconds (bridge polls every 10 seconds)
3. **Expected Result:**

```
✅ Connected to Tally
Company: [Your Tally Company Name]
```

**THIS IS THE FIX WE'RE TESTING!** 🎉

---

## **Step 11: Test Import Products (Bonus)**

While you're at it, test the import feature too:

1. Click: **"Import from Tally"** link (or go to that page)
2. Click: **"Preview Import"**
3. Wait for bridge to fetch data
4. Should show all your Tally products!

---

## **✅ Success Criteria:**

You know everything is working when:

- [x] Backend started without errors
- [x] Dashboard loaded in browser
- [x] Downloaded bridge setup ZIP
- [x] Green dot appeared in system tray
- [x] "Check Tally Connection" shows: **✅ Connected to Tally - Company: [name]**
- [x] Import preview shows your products

---

## **❌ Troubleshooting:**

### Problem 1: "Bridge did not respond"

**Checks:**
- Is green dot in system tray? (If no, bridge isn't running)
- Is green dot RED? (Right-click → Open Log File to see error)

**Fix:**
- Right-click green dot → Exit
- Double-click `DIYATallyBridge.exe` again

---

### Problem 2: "Tally not detected"

**Checks:**
- Is Tally open?
- Is a company loaded in Tally?
- In Tally, press F12 → Advanced Configuration → Check "Enable HTTP Server" = ON

**Fix:**
- Open Tally
- Load a company (Gateway of Tally → Company Info → Select Company)
- Try "Check Tally Connection" again

---

### Problem 3: Backend won't start

**Error:** "Port 8081 already in use"

**Fix:**
```bash
# Kill existing Java process
taskkill /F /IM java.exe
# Start again
cd backend
start.bat
```

---

### Problem 4: Bridge build failed

**Error:** "pyinstaller not found"

**Fix:**
```bash
pip install pyinstaller requests pystray Pillow
cd tally-bridge
build.bat
```

---

### Problem 5: Path not found in backend

**Error in backend logs:** "bridge exe not found"

**Fix:**
1. Open `backend\src\main\resources\application.properties`
2. Update `bridge.exe.path=` to your actual project path
3. Restart backend

**To find your path:**
```bash
cd tally-bridge\dist
dir DIYATallyBridge.exe
# Copy the full path shown
```

---

## **📸 What to Report Back:**

After testing, please share:

1. **Screenshot** of "Check Tally Connection" result (success or error)
2. **Company name** shown (to verify it's reading from your Tally)
3. **Any errors** you encountered
4. **Bridge log file** if something failed:
   - Right-click green dot → Open Log File
   - Copy last 20-30 lines

---

## **🎯 Quick Command Summary:**

```bash
# 1. Pull code
git pull origin main

# 2. Build bridge
cd tally-bridge
build.bat

# 3. Update path in backend\src\main\resources\application.properties
# (Edit the bridge.exe.path line)

# 4. Start backend
cd backend
start.bat

# 5. Start dashboard (new terminal)
cd DiyaWholesalerDashboard
npm run dev:client

# 6. Open Tally (with company loaded)

# 7. Browser: http://localhost:5000
#    Settings → Tally → Download Bridge → Run exe → Test connection
```

---

## **📞 Need Help?**

If you get stuck:
1. Check the troubleshooting section above
2. Send screenshot of the error
3. Send the bridge log file (right-click green dot → Open Log File)

---

**Good luck with testing!** 🚀

This fix makes "Check Tally Connection" work using the same bridge that makes imports work!
