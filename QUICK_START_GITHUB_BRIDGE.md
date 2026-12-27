# Quick Start: GitHub Auto-Build for Tally Bridge

## 🎯 What Changed?

**Before:** Developer manually builds .exe → uploads to server  
**After:** Developer pushes code → GitHub builds .exe → Backend serves latest automatically

---

## ⚡ Quick Setup (5 Minutes)

### 1. Update `application.properties`

Add these two lines:

```properties
bridge.github.enabled=true
bridge.github.repo=YOUR_USERNAME/diya_december2026
```

Replace `YOUR_USERNAME` with your GitHub username.

### 2. Push the workflow file

```bash
git add .github/workflows/build-tally-bridge.yml
git add backend/
git commit -m "feat: add automatic bridge building from GitHub releases"
git push origin main
```

### 3. Trigger first build

```bash
# Touch the bridge file to trigger build
cd tally-bridge
# Add a comment in main.py or just:
git commit --allow-empty -m "test: trigger first bridge build"
git push origin main
```

### 4. Wait 2-3 minutes

Go to GitHub → Actions tab → Watch "Build Tally Bridge" run

### 5. Check release

GitHub → Releases → You should see `Tally Bridge v1.0.0 (Build 1)`

### 6. Test download

Dashboard → Settings → Download Bridge Setup → Verify .exe is included

---

## 🔄 Daily Usage

**When you change bridge code:**

```bash
cd tally-bridge
# Edit main.py
git add .
git commit -m "feat: your change description"
git push

# That's it! GitHub builds automatically
# Backend serves new version on next download
```

---

## 🎁 What You Get

✅ No more manual PyInstaller builds  
✅ No more SCP uploads to server  
✅ Backend always serves latest .exe  
✅ Version history on GitHub  
✅ Any developer can update  

---

## 📌 Important Notes

**For GCP Production:**
- Update `application.properties` on the server with your GitHub repo
- Restart backend: `docker compose restart backend`

**For Local Development:**
- Keep `bridge.exe.path` pointing to local file
- Backend tries local first, GitHub second
- Faster iteration without waiting for GitHub

**Caching:**
- Backend caches GitHub download for 1 hour
- Saves API calls and speeds up downloads
- Cache clears automatically after 1 hour

---

## 🆘 Troubleshooting

**"No releases found"**
→ Make sure you pushed changes to `tally-bridge/` folder  
→ Check GitHub Actions completed successfully  
→ Verify release tag starts with `bridge-v`  

**"Build failed"**
→ Check GitHub Actions logs  
→ Usually `requirements.txt` or PyInstaller issue  

**"Backend still serves old version"**
→ Cache! Wait 1 hour or restart backend to clear cache  

---

## 🚀 Next Level (Future)

- [ ] Bridge checks version on startup, notifies if outdated
- [ ] Code-sign .exe to avoid Windows Defender warnings
- [ ] Release notes in dashboard
- [ ] A/B testing different versions

---

**You're all set!** Push code and watch the magic happen! 🎉
