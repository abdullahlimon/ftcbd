# 🚀 Deploy Guide — Railway (Backend) + Hostinger (Frontend)

## Overview
- **Backend** (Node.js + Socket.io) → Railway (free)
- **Frontend** (React) → Hostinger (your existing hosting)

---

## PART 1 — Deploy Backend to Railway

### Step 1 — Create GitHub Repo
1. Go to github.com → New repository → name it `conference-server`
2. Upload the entire project folder contents to the repo

### Step 2 — Deploy on Railway
1. Go to **railway.app** → Sign up/login (free)
2. Click **"New Project"** → **"Deploy from GitHub repo"**
3. Select your `conference-server` repo
4. Railway auto-detects Node.js and deploys ✅

### Step 3 — Get Your Backend URL
1. In Railway dashboard → click your project
2. Go to **Settings → Networking → Generate Domain**
3. Copy the URL — it looks like: `https://conference-server-xxxx.railway.app`

---

## PART 2 — Build Frontend with Backend URL

### Step 1 — Set the Backend URL
Open `client/src/App.js` and find this line near the top:
```js
const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || "http://localhost:4000";
```

Create a file called `.env` in the `client/` folder:
```
REACT_APP_BACKEND_URL=https://your-railway-url.railway.app
```
Replace with your actual Railway URL from Part 1.

### Step 2 — Build the React App
On your computer (Node.js required):
```bash
cd client
npm install
npm run build
```
This creates a `client/build/` folder.

---

## PART 3 — Upload Frontend to Hostinger

### Step 1 — Upload via hPanel File Manager
1. Login to **hPanel** (hostinger.com)
2. Go to **Files → File Manager**
3. Open `public_html/`
4. Delete the default `index.html`
5. Upload ALL contents of `client/build/` folder

### Step 2 — Add .htaccess for React routing
Create a file `.htaccess` with:
```apache
Options -MultiViews
RewriteEngine On
RewriteCond %{REQUEST_FILENAME} !-f
RewriteRule ^ index.html [QSA,L]
```
Upload this to `public_html/`

### Step 3 — Done!
Visit `yourdomain.com` — your conference platform is live 🎉

---

## Testing
1. Go to `yourdomain.com` → Admin Dashboard → Create a session
2. Copy the invite link
3. Open link on a **different device or browser**
4. Enter name + password → you'll sync in real-time!

---

## Features Checklist
- ✅ Password-protected sessions
- ✅ 200+ participant support
- ✅ Real-time mic control (admin mute all / per-person)
- ✅ ✋ Hand raise with queue order
- ✅ 😄 Floating emoji reactions
- ✅ 🖥️ Screen share (WebRTC peer-to-peer)
- ✅ 💬 Live group chat
- ✅ Kick participants
- ✅ Admin dashboard with session management
- ✅ Shareable invite links
- ✅ Toast notifications

---

## Updating the App
After making changes to the frontend:
```bash
cd client && npm run build
```
Re-upload `build/` contents to Hostinger.

For backend changes: push to GitHub → Railway auto-redeploys.

---

## Troubleshooting

**Screen share not working?**
- Must use HTTPS (your domain needs SSL — free on Hostinger)
- Only works in Chrome/Edge/Firefox desktop

**"Cannot reach server"?**
- Check your Railway URL is correct in `.env`
- Check Railway dashboard → your service is running (green)

**Participants not syncing?**
- Make sure REACT_APP_BACKEND_URL points to Railway, not localhost
- Rebuild frontend after changing .env
