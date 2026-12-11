# VendorTrack — Complete Client Perspective & Requirements (Puneet / `@puneets555`)

This document captures **everything Puneet asked for** across the Freelancer discussion and his shared Excel spreadsheet, written strictly from his operational perspective so we never drift away from what actually removes his daily workload.

---

## 1. Who Puneet Is & His Daily Reality

* **Role:** Business owner working actively at the billing counter, often busy until late night (10:30–11:30 PM) and reachable mornings or late evenings.
* **Technical comfort:** Explicitly non-technical (*"not technically sound"*, *"I dont know how to check that"*, *"I hope it is quite easy like copy paste only"*). Struggles with long typing and cannot use voice calling on Freelancer (`calling button is off`).
* **Current workflow:** Manages purchases manually on paper and in a multi-sheet Excel workbook (`MANEARI`, `KARYANA`, `Sheet9`), and frequently forgets what was ordered from which vendor and whether delivery arrived.
* **Core goal:** *"Expecting something that will help me ease my work."* He wants **speed and simplicity at the counter**, NOT accounting charts or complex ERP screens.
* **Future pipeline:** Plans to build a **Grocery Delivery App** (discussed brand ideas such as `Grocigo`) right after VendorTrack is delivered smoothly.

---

## 2. Commercial Agreement & Deliverables

* **Total Agreed Cost:** **₹10,000 INR**
  * Milestone 1 (`firstphase`): **₹4,000 INR**
  * Milestone 2 (`final delivery`): **₹4,000 INR**
  * Milestone 3 (`extened scope`): **₹2,000 INR**
* **Timeline:** **15–18 working days** after award, milestone funding, and receiving server access.
* **Client Infrastructure:** Existing cloud server (**4 CPU cores, 4–8 GB RAM, 100 GB storage**). Any server/domain/third-party costs remain the client's responsibility.
* **Mandatory Handover Deliverables:**
  1. Installable **Android APK** (for 6–8+ phones)
  2. Complete **Android source code**
  3. Complete **Desktop Web Dashboard source code**
  4. Complete **Backend API source code**
  5. **Database structure & setup files**
  6. **Deployment, backup/migration, and usage instructions**

---

## 3. Exact Feature & UX Requirements (Puneet's Perspective)

### A. Overview Screen (Strict Prototype Feedback)
* **MUST NOT show:**
  * ❌ `30-day spend`
  * ❌ `Credit payable`
  * ❌ `Monthly spend trends` / charts
* **Quick Price Search behavior:**
  * When he types a product name (e.g., `"cement"` or `"badam"`) on the Overview screen, it must display **ONLY its latest purchase price** (*"it should just show me latest price only in overview screen — No anyother information"*).
  * Clicking a searched item may open deeper details/history, but the Overview search result itself must stay completely uncluttered.

### B. Purchases (Eliminating Manual Entry)
* **Two entry modes:**
  1. **Item-Wise:** Vendor, Product, Brand, Quantity, Unit, Unit Price, Date, optional Note & Bill Photo.
  2. **Photo / Note Only:** *"For making new purchase or ordering give option of uploading image or writing note Nothing else"* — for busy moments when he just snaps a bill photo or types a quick note without filling item/qty/price fields.
* **Vendor dropdown:** Always sorted **alphabetically (A–Z)** so he can find vendors immediately.
* **Search & Filters:** Keyword search across items/vendors/notes, vendor filter, date range.
* **Price History:** Item-wise price history and vendor-wise price comparison so he knows who gave the best/latest rate.
* **Exports:** Export filtered purchases to **Excel** and **PDF**.

### C. Orders & Receiving (Never Forgetting an Order)
* **Problem solved:** *"I forget that I have order Vendor A 100 pcs X item on date dd/mm/yyyy order status like i have order, when i receive order i can mark order status as received."*
* **Two ways to create an order:**
  1. **Item-Wise Order:** Select alphabetical Vendor + items + quantities + expected price.
  2. **Picture-Wise / Paper Order:** *"If from particular vendor i have finalised order we write on paper and keep with us for refrence"* — snap/upload a photo of the handwritten paper order and/or write a note, with nothing else forced.
* **Order Status & Partial Receiving:**
  * Starts as `Ordered` (`ORDERED`).
  * Supports **partial receiving** in multiple batches (`PARTIALLY_RECEIVED`) and full completion (`RECEIVED`).
  * Optionally records received items into Purchase history automatically so latest prices stay up to date.

### D. Existing Excel Format (`MANEARI` / `KARYANA` Screenshot)
Puneet shared his real spreadsheet showing:
* **Multiple tabs/sheets:** `MANEARI`, `KARYANA`, empty `Sheet9`
* **Columns:** `ITEM NAME` | `BRAND` | `PURCHASE PRICE` | `VENDOR` | `DATE OF ENQUIRY` (no Quantity column)
* **Real-world price formats in `PURCHASE PRICE`:**
  * `100/- per box`
  * `240 /- kg`, `210/- KG`, `180/- Kg`
  * `214/-//kg`
  * `148`, `43.50`, `95/-`
  * `2300-2400/kg` (price range)
  * `165/- 1gm +2% CD` (price + unit + extra cash discount note)
* **Real-world date formats in `DATE OF ENQUIRY`:**
  * `5.12.2024`, `30.06.2026` (`D.M.YYYY` / `DD.MM.YYYY` with dots)
  * `8/12/2024`, `05/05/2026` (`D/M/YYYY` / `DD/MM/YYYY` with slashes)
* **Duplicate item names across dates:** e.g., `BADAM GIRI PASHORI (CHOTTI)` appears on `15.05.2026` (`1010/- KG`, `SHREE RAM`) and `18.07.2026` (`1035/- KG`, `SONU`). Importing all rows must keep full history and set `latestPrice` to the newest date (`1035`).

### E. 6–8+ Phones, Individual Logins & Admin Controls
* **Minimum 6–8 Android phones** + Desktop Web access, all sharing the same company data.
* **Individual logins:** Every user has their own account so Puneet can see who recorded what and control access.
* **Real-time sync + Offline support:** Changes sync automatically across all phones and desktop, and phones can still record entries when internet drops and sync when back online.
* **Admin User Controls:**
  * Add/deactivate users (instantly blocks deactivated phones).
  * Granular permissions (view-only vs add/edit purchases vs create/receive orders vs manage vendors/items vs export vs bulk upload).
  * Easy staff profile view (photo, contact info, assigned phone/device, activity log, password reset, force logout).

### F. Desktop Web Dashboard
* Same shared live data as the Android phones.
* **Bulk Excel Upload** for products, vendors, and purchase records (including his existing multi-sheet format).
* **Excel & PDF Exports** for purchases, orders, vendors, products/latest prices, and full master backup.

### G. Hosting, Data Ownership & Easy Server Migration
* **Self-hosted on Puneet's cloud server** — no third-party SaaS subscription or lock-in.
* **Data stays permanently** (no 30-day expiry) until deleted by an authorized user.
* **Copy-paste portability:** One-command backup (`pg_dump` + uploaded photos) and restore so migrating to a new server is straightforward.
* **Storage monitoring:** Visible inside Admin Dashboard so Puneet does not need SSH/CLI knowledge to check disk usage.

---

## 4. Current Build Alignment Status

| Area | Status | Notes |
| :--- | :--- | :--- |
| **Backend API (NestJS + Postgres + Prisma + Redis/BullMQ + MinIO + Centrifugo)** | **Complete & Tested (9/9 e2e)** | Includes multi-sheet Excel/CSV import preview & Puneet price/date parser, all Excel/PDF exports, staff photos/profiles/permissions, offline delta sync, and real-time Centrifugo events. |
| **Desktop Web Dashboard (Next.js)** | **Complete & Type-Checked** | Fixed sidebar, rigid elevated cards, Overview latest-price-only search, detail pages for Purchases, Orders, Vendors, Items, Staff (with photos), Imports & Exports center, and My Profile. |
| **Server Deployment & Backup/Restore (`deploy/`)** | **Ready** | Docker Compose stack + `backup.sh` & `restore.sh` verified locally; awaiting Puneet's server access for production deployment + HTTPS setup. |
| **Android App (Kotlin + Jetpack Compose + Room + WorkManager + Centrifugo)** | **Implemented (Polishing 3 items + APK build)** | Has Room offline cache, Centrifugo WebSocket live sync, JWT auto-refresh, Camera/Gallery capture, Overview latest-price-only search, Purchases/Orders/Catalog/Staff detail screens, and Excel/PDF export. Pending: multi-item rows in New Order dialog, removing unused `CAMERA` manifest declaration so `TakePicture` never throws `SecurityException`, HTTPS `:443` WSS URL handling, and finalizing the compiled APK. |

---

## 5. Immediate Next Non-Technical Ask for Puneet (For Server Access)

Because Puneet is non-technical and got stuck when asked for OS/SSH/specs, ask him in plain language:
> *"No problem at all, Puneet — you don't need to check any technical details yourself. Just tell me which website/company you bought your server from (for example Hostinger, AWS, DigitalOcean, GoDaddy, or Contabo) and share a screenshot or login to that hosting panel. I will check the OS, specs, and set everything up for you."*
