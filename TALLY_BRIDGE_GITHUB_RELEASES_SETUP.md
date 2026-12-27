# Tally Bridge - GitHub Releases Auto-Build Setup

## 🎯 What This Does

**Problem Solved:** No more manual .exe building and uploading!

**Before:**
1. Developer changes `tally-bridge/main.py`
2. Developer manually runs `pyinstaller`
3. Developer manually uploads .exe to GCP
4. Backend serves the uploaded .exe

**After:**
1. Developer changes `tally-bridge/main.py` and pushes
2. ✨ GitHub automatically builds .exe (2-3 minutes)
3. ✨ GitHub releases it
4. ✨ Backend downloads latest from GitHub automatically
5. ✨ Wholesalers always get the newest version!

---

## 🚀 How It Works

```
Developer pushes code
        ↓
GitHub Actions (Windows runner)
        ↓
Builds .exe automatically
        ↓
Creates GitHub Release (bridge-v1.0.0-123)
        ↓
Backend downloads from release when needed
        ↓
Wholesaler gets latest .exe in ZIP download
```

---

## 📋 Setup Instructions

### Step 1: Configure GitHub Repository

1. **Get your GitHub repo info:**
   - Go to your GitHub repo
   - Copy the owner/repo format
   - Example: `sumanthkumar/diya_december2026`

2. **Update `application.properties`:**

```properties
# For PRODUCTION (GCP server)
bridge.github.enabled=true
bridge.github.repo=YOUR_GITHUB_USERNAME/diya_december2026

# For LOCAL DEVELOPMENT (optional, uses local .exe)
bridge.exe.path=C:/Users/GSaiDeekshitha/Desktop/diya_december2026/tally-bridge/dist/DIYATallyBridge.exe
```

**How it works:**
- Backend tries local path first (for development)
- If not found, downloads from GitHub (for production)
- Downloads are cached for 1 hour (reduces API calls)

---

### Step 2: Push the Workflow File

The workflow file is already created at `.github/workflows/build-tally-bridge.yml`

**What it does:**
- Triggers when you push changes to `tally-bridge/**`
- Runs on Windows (required for .exe building)
- Installs Python 3.11 + dependencies
- Builds .exe using PyInstaller
- Creates GitHub Release with the .exe attached

**To activate it:**
```bash
git add .github/workflows/build-tally-bridge.yml
git commit -m "feat: add automatic Tally Bridge .exe building"
git push origin main
```

---

### Step 3: First Build Test

1. **Make a small change to trigger the build:**
```bash
# Just add a comment to test
cd tally-bridge
# Edit main.py, add a comment somewhere
git add main.py
git commit -m "test: trigger bridge build"
git push origin main
```

2. **Watch it build:**
   - Go to GitHub.com → Your repo → Actions tab
   - You'll see "Build Tally Bridge" workflow running
   - Takes 2-3 minutes

3. **Check the release:**
   - Go to GitHub.com → Your repo → Releases (right sidebar)
   - You should see: `Tally Bridge v1.0.0 (Build 1)`
   - Click it, you'll see `DIYATallyBridge.exe` attached

---

### Step 4: Verify Backend Downloads It

1. **On GCP server, update application.properties:**
```bash
ssh user@your-gcp-ip
nano ~/site/.env  # or wherever your properties are

# Add these lines:
bridge.github.enabled=true
bridge.github.repo=YOUR_GITHUB_USERNAME/diya_december2026
```

2. **Restart backend:**
```bash
cd ~/site
docker compose restart backend
```

3. **Test download:**
   - Log into dashboard
   - Go to Settings → Tally
   - Click "Download Bridge Setup"
   - Extract the ZIP
   - Verify `DIYATallyBridge.exe` is inside

---

## 🔄 Daily Workflow (For Developers)

### When You Need to Update the Bridge:

```bash
# 1. Make your changes
cd tally-bridge
# Edit main.py

# 2. Update version if it's a major change
# In main.py, line 18:
VERSION = "1.1.0"  # Change from 1.0.0

# 3. Commit and push
git add .
git commit -m "feat: add new Tally sync feature"
git push origin main

# 4. Wait 2-3 minutes
# GitHub builds automatically!

# 5. Done! Backend will serve new version on next download
```

**That's it!** No manual building, no SCP uploads, no server SSH!

---

## 🎁 Bonus Features

### Version Check Endpoint

Backend now has a version endpoint:

```bash
curl https://diyadigital.in/api/tally/bridge/version

Response:
{
  "latest_version": "1.0.0",
  "source": "github"
}
```

**Future enhancement:** Bridge can check this on startup and notify users of updates!

---

## 🐛 Troubleshooting

### "No releases found"
**Problem:** Backend can't find any bridge releases on GitHub

**Solution:**
1. Check GitHub → Releases section
2. Make sure at least one release with tag `bridge-v*` exists
3. Push a change to `tally-bridge/` to trigger build

### "GitHub API rate limit"
**Problem:** Too many requests to GitHub API (60/hour for unauthenticated)

**Solution:**
- Backend caches for 1 hour, so shouldn't hit limit
- For high traffic, can add GitHub token for 5000/hour limit

### "Build failed on GitHub Actions"
**Problem:** Workflow fails during PyInstaller step

**Solution:**
1. Go to Actions tab → Click failed run → View logs
2. Common issues:
   - `requirements.txt` out of date
   - PyInstaller version incompatible
   - Windows runner issue (rare)

### "Downloaded .exe is corrupted"
**Problem:** .exe won't run on wholesaler's PC

**Solution:**
1. Download release directly from GitHub
2. Test it locally
3. Check if Windows Defender blocked it (common with new .exe files)

---

## 🔐 Security Notes

**Q: Is it safe to download from GitHub every time?**
**A:** Yes! 
- Backend caches for 1 hour (doesn't hit GitHub on every download)
- Only downloads from your own GitHub repo (controlled by you)
- Uses official GitHub API endpoints

**Q: What if GitHub is down?**
**A:** 
- Backend has local fallback (`bridge.exe.path`)
- Wholesalers who already downloaded keep working
- Only new downloads affected

**Q: Can wholesalers download old versions?**
**A:** 
- Currently: No, backend always serves latest
- Future: Can add version parameter to download specific versions

---

## 📊 Deployment Strategy

### Development Environment
```properties
bridge.github.enabled=false
bridge.exe.path=C:/path/to/local/dist/DIYATallyBridge.exe
```
- Uses local .exe
- Fast iteration (no GitHub needed)

### Staging Environment
```properties
bridge.github.enabled=true
bridge.github.repo=YOUR_GITHUB_USERNAME/diya_december2026
```
- Tests GitHub download
- Verifies releases work

### Production Environment
```properties
bridge.github.enabled=true
bridge.github.repo=YOUR_GITHUB_USERNAME/diya_december2026
# No local path needed!
```
- Always serves latest from GitHub
- Zero manual deployment

---

## 🎯 Benefits Summary

✅ **No manual .exe building** - GitHub does it automatically  
✅ **No manual uploads** - Backend downloads on demand  
✅ **Always latest version** - Wholesalers get newest on download  
✅ **Version history** - All releases archived on GitHub  
✅ **Team collaboration** - Any developer can push bridge updates  
✅ **Rollback easy** - Backend can point to older release if needed  
✅ **Professional workflow** - Like Chrome, VSCode, etc.  

---

## 🚀 Next Steps (Optional Enhancements)

### 1. Auto-Update in Bridge
Bridge checks version on startup and shows notification if outdated.

### 2. A/B Testing
Serve v1.0 to 50% of users, v1.1 to 50%, compare metrics.

### 3. Signed Executables
Sign .exe with code-signing certificate (stops Windows Defender warnings).

### 4. Release Notes in Dashboard
Show "What's new" when wholesaler downloads new version.

---

## 📝 Summary

**You just set up professional software distribution!** 🎉

Your bridge now works like:
- Chrome (auto-updates from Google servers)
- VSCode (downloads latest from GitHub)
- Discord (checks for updates on startup)

The only difference: Wholesalers manually re-download (for now). But the backend always points to the latest, so they're never more than one download away from the newest version!
