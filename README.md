# VendorTrack

Private Vendor Price Tracker, Purchase Enquiry & Order Management System built for **Puneet (`@puneets555`)** by **Telestack Technologies**.

---

## Repository Structure

```text
vendortrack/
├── backend/     # NestJS + TypeScript + Prisma + PostgreSQL + Redis/BullMQ + MinIO + Centrifugo
├── web/         # Next.js Desktop Web Dashboard (bulk Excel upload, exports, staff/admin, backup/restore)
├── android/     # Kotlin + Jetpack Compose + Room + WorkManager + Centrifugo (offline-first Android app)
├── deploy/      # Docker Compose stack, Windows Server one-click setup, Centrifugo config, backup/restore scripts
├── docs/        # Client specification & alignment notes (docs/PUNEET_REQUIREMENTS.md)
└── 1-CLICK-WINDOWS-SERVER-START.bat
```

---

## Complete Client Requirements & Completion Checklist

### 1. Overview & Quick Price Lookup
- [x] **No accounting clutter on Overview** — removed `30-day spend`, `credit payable`, and monthly spend trend charts from both Web (`web/src/components/OverviewPanel.tsx`) and Android (`OverviewAndPurchasesScreens.kt`).
- [x] **Latest-price-only search on Overview** — searching an item (or `#` to list all) displays only product name and latest recorded rate/unit; clicking opens the product detail screen.
- [x] **Global search (`Ctrl/Cmd + K` on Web, top search in Android)** — searches products, vendors, purchase `#bill` numbers, and `#order` numbers.

### 2. Purchases & Price Enquiries
- [x] **Two purchase entry modes**:
  - **Item-Wise**: Vendor (sorted A–Z), Product, Brand, Qty, Unit, Unit Price, Date, Bill #, GST %, Discount Note, Notes, Bill Photo.
  - **Photo / Note Only (`IMAGE_NOTE`)**: Fast bill photo/note capture without forcing product/qty/price fields.
- [x] **Rate Enquiry vs. Actual Purchase (`ENQUIRY` vs. `PURCHASE`)** — separates vendor price quotes from completed bills while still updating latest rate lookup.
- [x] **Rate Check alert** — compares entered rate against previous historical rates while recording purchases on both Web and Android.
- [x] **Multi-line Purchase Bill (`POST /purchases/bulk-bill`)** — supported on Web Desktop Dashboard (`PurchasesPanel.tsx`).
- [ ] **Multi-line Purchase Bill on Android** — Web supports bulk-bill entry; Android currently records one purchase item (or one photo/note slip) per entry.
- [x] **Keyword search, filters & item-wise vendor rate comparison** — filter by vendor, product, mode, record type, `#bill` number, or date range; compare rates per vendor per product.
- [x] **Purchase Detail view** — clickable cards/rows open dedicated detail pages/screens to edit notes, GST/discount details, photos, or delete to recycle bin.

### 3. Order Tracking & Partial Receiving
- [x] **Two order creation modes**:
  - **Item-Wise Order**: A–Z Vendor, multi-item rows (`OrderRowDraft` on Android & multi-row table on Web), ordered qty, unit, expected rate, expected date, notes.
  - **Paper / Picture-Wise Order (`IMAGE_NOTE`)**: Select vendor + attach handwritten paper order photo and/or note without forcing item lines.
- [x] **Order status workflow** — starts as `ORDERED`, supports multi-batch **partial receiving** (`PARTIALLY_RECEIVED`), full completion (`RECEIVED`), or `CANCELLED`.
- [x] **Overdue tracking & 1-tap Fill Remaining / Repeat Order** — highlights overdue deliveries and allows repeating any previous order or filling remaining quantities.
- [x] **Auto-record received items** — receiving item-wise quantities with rates updates product latest rates/purchase history.

### 4. Catalog (Vendors & Items)
- [x] **Alphabetical (A–Z) vendor sorting everywhere** — enforced in backend queries (`orderBy: { name: 'asc' }`), Web dropdowns, and Android dropdowns.
- [x] **Quick-add vendor/product inline** — add a new vendor or item without leaving Purchase or Order creation.
- [x] **Dedicated Vendor & Product Detail pages** — view vendor phone/address/notes, item specs/brand, vendor rate comparison table, and price history.

### 5. Puneet's Real Excel Format, Bulk Import & Exports
- [x] **Multi-sheet Excel import preview & commit** — supports Puneet's shared workbook tabs (`MANEARI`, `KARYANA`, `DATE OF ENQUIRY`).
- [x] **Non-standard Indian price & date parser (`backend/src/imports/imports.parser.ts`)** — handles strings like `100/- per box`, `214/-//kg`, `2300-2400/kg`, `165/- 1gm +2% CD`, `5.12.2024`, `30.06.2026`, `8/12/2024`.
- [x] **Excel (`.xlsx`) & PDF exports** — available on both Web Desktop Dashboard and Android for Purchases, Orders, Catalog, and Filtered Reports.

### 6. 6–8+ Android Phones, Sync, Offline Support & Auth
- [x] **Individual staff logins & admin user controls** — Admin can create/deactivate users, reset passwords, upload/remove circular staff photos, revoke active sessions across devices, and toggle granular permissions (`canView`, `canCreatePurchase`, `canEditPurchase`, `canDeletePurchase`, `canCreateOrder`, `canReceiveOrder`, `canManageCatalog`, `canExport`, `canBulkImport`, `canManageUsers`).
- [x] **Backend-enforced security & auditability** — `PermissionsGuard` enforces permissions server-side; `AuditLog` tracks changes; soft-deleted records go to 1-click **Recycle Bin Restore**.
- [x] **Real-time live sync** — Centrifugo WebSockets update connected Web and Android clients automatically (`wss://`/`:443` and local `ws://:8000` supported).
- [x] **Android offline-first Room + WorkManager queue** — Room DB caches catalog/purchases/orders; `PendingMutationEntity` queues offline writes and bill/order photos with unique `clientMutationId` keys.
- [x] **Demo Mode built into Android APK** — includes offline pre-seeded `DemoSeeder` sample data matching Puneet's Karyana items so the APK can be evaluated without a server.
- [x] **Installable APK & Web Download Link** — `android/app/build/outputs/apk/debug/app-debug.apk` synced to `web/public/downloads/vendortrack.apk` (`http://<SERVER-IP>:3000/downloads/vendortrack.apk`).
- [ ] **Keystore-signed Release APK** — current APK is a side-loadable debug build (`assembleDebug`); generate a signed `assembleRelease` APK for final long-term staff rollout.
- [ ] **Firebase Auth integration (optional alternative)** — currently uses self-hosted JWT + refresh tokens so zero third-party auth service is needed on Puneet's server; Firebase Auth was not added.

### 7. Self-Hosted Cloud Server (Windows / Linux) & Data Ownership
- [x] **Runs 100% on client's server** — PostgreSQL, Redis, MinIO (attachments), Centrifugo, NestJS API, and Next.js Web packaged in `deploy/docker-compose.yml` (no data expiry).
- [x] **One-Click Windows Server Setup** — `1-CLICK-WINDOWS-SERVER-START.bat` + `deploy/windows/setup-vendortrack.ps1` + `VendorTrack-Control-Center.bat` + `deploy/WINDOWS_SERVER_GUIDE.md` auto-configure `.env`, Windows Firewall (`3000`, `3001`, `8000`), desktop shortcuts, and 11:00 PM daily scheduled backups.
- [x] **Non-technical Backup, Restore & Migration** — 1-click `.zip` Backup Download & Restore inside the Web Dashboard (`BackupRestorePanel.tsx`), plus Linux (`backup.sh` / `restore.sh`) and Windows (`Backup-VendorTrack.ps1` / `Restore-VendorTrack.ps1`) scripts and Admin storage usage metrics.
- [x] **Complete Source Code Handover** — Android, Web, Backend, Prisma schema/migrations, and deployment scripts included in this repository.

### 8. Testing & Deployment Verification
- [x] **Backend Unit Tests (`cd backend && pnpm test`)** — 20/20 Jest suites, 75/75 tests passing.
- [x] **Backend E2E Integration Tests (`cd backend && pnpm test:e2e`)** — 2/2 suites, 15/15 tests passing against local PostgreSQL/Redis/MinIO.
- [x] **Web Frontend Tests, Typecheck & Build (`cd web && pnpm test && npx tsc --noEmit && pnpm build`)** — 6/6 Vitest/RTL suites (8/8 tests), TypeScript check, and Next.js production build passing.
- [ ] **Interactive Headless Browser E2E** — headless Chrome DevTools was unavailable inside the Linux dev container; web UI was verified via Vitest + RTL (`jsdom`), production build, and live HTTP checks (`:3000`, `:3001/api/v1/health`).
- [ ] **Android Instrumented / Multi-Device Hardware Verification** — `android/app/src/test/.../ModelDefaultsTest.kt` exists; real 6–8 phone multi-device sync & offline-reconnection QA on physical Android devices remains to be tested against the live server.
- [ ] **Final Production Deployment on Puneet's Windows Server** — awaiting Puneet's hosting panel access / RDP to run `1-CLICK-WINDOWS-SERVER-START.bat`, open cloud firewall ports (`3000`, `3001`, `8000`), and configure HTTPS/domain if exposed over the public internet.

---

## Quick Start

### Option A — Client Windows Server (1-Click)
See [deploy/WINDOWS_SERVER_GUIDE.md](./deploy/WINDOWS_SERVER_GUIDE.md) or double-click:
```bat
1-CLICK-WINDOWS-SERVER-START.bat
```

### Option B — Linux / Docker Compose Stack
```bash
cd deploy
cp .env.example .env
docker compose up -d --build
```
See [deploy/README.md](./deploy/README.md) for backup (`./backup.sh`) and server migration (`./restore.sh`) commands.

### Running Tests Locally
```bash
# Backend unit & E2E integration tests
cd backend && pnpm test && pnpm test:e2e

# Web frontend tests, typecheck & build
cd web && pnpm test && npx tsc --noEmit && pnpm build
```
