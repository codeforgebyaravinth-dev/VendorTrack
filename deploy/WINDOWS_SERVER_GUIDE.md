# VendorTrack Windows Server Deployment & Operations Guide

Written for non-technical business owners running **Windows Cloud Server** (4–8 GB RAM, 4 Cores, 100 GB SSD) with normal Windows GUI.

---

## Step 1 — First-Time Install (1 Click)

1. Install **Docker Desktop for Windows** if not already installed:
   - Open Edge/Chrome on your Windows Server and download from `https://www.docker.com/products/docker-desktop/` (the installer inside `1-CLICK-WINDOWS-SERVER-START.bat` can also install it via `winget`).
   - Make sure Docker Desktop is running (steady green icon in bottom-right Windows tray).
2. Double-click **`1-CLICK-WINDOWS-SERVER-START.bat`** inside the `vendortrack\` folder.
3. Click **Yes** when Windows asks for Administrator permission.

The script automatically handles everything:
- Generates secure unique passwords/JWT keys in `deploy\.env`
- Opens Windows Firewall TCP ports **`3000`** (Web Dashboard), **`3001`** (Mobile API), and **`8000`** (Real-Time Sync)
- Builds & launches PostgreSQL, Redis, MinIO, Centrifugo, API, and Desktop Web Dashboard (with automatic restart if server reboots)
- Creates the initial Owner login (`admin@vendortrack.local` / `ChangeMe123!`)
- Adds **2 shortcuts on your Desktop**:
  - `VendorTrack Dashboard` (opens the web app directly)
  - `VendorTrack Control Center` (1-key menu for Status, Backup, Restore, Start/Stop)
- Schedules an **automatic daily full backup every night at 11:00 PM** into `deploy\backups\` (keeping the latest 14 days).

---

## Step 2 — Cloud Hosting Panel Firewall (IMPORTANT)

In addition to Windows Firewall (which the installer opens automatically), check your hosting provider's dashboard (Hostinger / AWS / Contabo / DigitalOcean / Azure) and allow **Inbound TCP Ports**:

| Port | Purpose |
| :--- | :--- |
| **`3000`** | Desktop Web Dashboard + APK Download link |
| **`3001`** | Android App REST API connection |
| **`8000`** | Live Real-Time Sync across 6–8 phones |

*(PostgreSQL `5432`, Redis `6379`, and MinIO `9000` stay internal and safe — do NOT expose them publicly.)*

---

## Step 3 — Setting Up Your 6–8 Android Phones in 30 Seconds

1. On each phone's browser (Chrome), open:
   `http://<YOUR-SERVER-IP>:3000/downloads/vendortrack.apk`
   *(or tap "Download Android App (.apk)" at the bottom of the Web Dashboard login screen).*
2. Install the APK (allow Chrome to install unknown apps if prompted).
3. On the Android App Server Setup / Login screen, enter Server URL:
   `http://<YOUR-SERVER-IP>:3001`
4. Sign in with the staff email/password you created inside **Staff & Admin** on your Desktop Web Dashboard!

---

## Step 4 — 1-Click Backup & Server Migration (Zero Technical Knowledge Needed)

You have **two effortless ways** to back up or move servers anytime:

- **Method A (Inside Web Dashboard — Fastest, 1 Click):**
  1. Log in as Admin -> click **Backup & Restore** in the left sidebar.
  2. Click **Download Complete Backup Archive (.zip)**. Save the file to Google Drive / pen drive / laptop.
  3. On any new Windows or Linux server, open **Backup & Restore**, upload that `.zip` file, and click **Confirm & Restore Everything**. All items, vendors, bills, orders, staff permissions, and photos come back instantly!
- **Method B (From Server Desktop):**
  - Double-click **VendorTrack Control Center** on Desktop -> Press **`3`** to create a full `.tar.gz` backup, or **`4`** to restore onto a new server.
