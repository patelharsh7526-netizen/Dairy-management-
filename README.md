# Dairy Manager — VASNA (BO) M.P.C.S.LTD. - 68 (Windows 7 32-bit Electron App)

Offline-first desktop application built with **Electron 22.3.27 (`ia32` / 32-bit x86)**, local **SQLite** storage (`sql.js` persisted to Electron `userData`), and optional **Supabase** HTTPS cloud synchronization.

## Features Preserved
All 4 unified modules, 16 views, 7 modals, keyboard shortcuts, Gujarati/English typography, and print layouts (A4 + 80mm thermal POS) are preserved identically:
1. **Dairy Payroll & PF (`Alt+1`)**: Dashboard, Salary Sheet, KDCC Bank Statement, Bonus, Leave Pay (`total / 365 * days`), PF Ledger (`12%` rate), Employee Master.
2. **Sign Register (`Alt+2`)**: PDF/Excel/CSV/Text import, Gujarati/English amount-in-words, withdrawable amounts, A4 print register.
3. **Deposit Slip & Milk POS (`Alt+3`)**: Instant silent thermal printing (via Electron `webContents.print({ silent: true })` with dialog fallback), Milk Sales (Buffalo/Cow, Cash/Deposit), POS Summary, Meal Passes.
4. **Sabhasad Transactions (`Alt+4`)**: Dashboard, New Sabhasad Transaction Entry (`0.5%` fee capped at `₹20`), Daily/Monthly Summary.
5. **Unified Settings & Shortcuts**: Society branding, Payroll/POS/Fee rates, Unified JSON Backup/Restore, SQLite `.sqlite` Export/Restore, and Cloud Sync settings.

---

## Windows 7 32-bit (`ia32`) Target Details
- **Electron Version**: Pinned to **`22.3.27`**, the final Electron 22 release with verified Windows 7 / 8 / 8.1 `ia32` support.
- **SQLite Engine**: Uses `sql.js` (WebAssembly SQLite) persisted atomically to `%APPDATA%\MyDesktopApp\vasna_dairy.sqlite`. This avoids native C++ (`node-gyp`) `ia32` compilation issues on CI runners and Windows 7.
- **Installer Output**: `dist/MyDesktopApp-Setup-Windows7-32bit.exe` (NSIS `ia32` installer). No `x64` or Windows 10/11-only targets are configured.
- **Testing Caveat**: Automated unit tests run on Node.js, and GitHub Actions builds on `windows-2022` targeting `ia32`. Because a live Windows 7 32-bit machine is not part of the automated CI environment, **actual runtime execution on Windows 7 32-bit has not been verified yet**—please test the generated `MyDesktopApp-Setup-Windows7-32bit.exe` on your target Windows 7 PC.

---

## Project Structure
```text
MyDesktopApp/
├── .github/workflows/build-win32.yml
├── build/icon.ico
├── cloud/
│   ├── supabase-client.js
│   ├── supabase-schema.sql
│   └── sync-engine.js
├── database/
│   ├── backup.js
│   ├── migrations.js
│   ├── schema.sql
│   └── sqlite-store.js
├── scripts/test-app.js
├── src/
│   ├── assets/icon.png
│   ├── css/{theme,layout,print}.css
│   └── js/{core,payroll,sign-register,pos,transactions,settings,app}.js
├── index.html
├── main.js
├── preload.js
├── package.json
├── package-lock.json
├── .env.example
├── .gitignore
└── README.md
```

---

## Local Development & Build Commands
```bash
# 1. Install dependencies
npm install

# 2. Run automated tests
npm test

# 3. Launch desktop app locally
npm start

# 4. Build Windows 7 32-bit (ia32) NSIS EXE installer
npm run build:win32
```
The installer is created at `dist/MyDesktopApp-Setup-Windows7-32bit.exe`.

---

## Cloud Synchronization Setup (Supabase)
1. Create a free project at [Supabase](https://supabase.com/).
2. Open **SQL Editor** in Supabase and run the entire script in `cloud/supabase-schema.sql`. This creates `public.dairy_snapshots` with Row Level Security (`auth.uid() = user_id`).
3. Under **Authentication -> Users**, create an email/password user for your dairy operator(s).
4. Copy your **Project URL** (`https://...supabase.co`) and **Anon Public Key** (never use `service_role` in a desktop app).
5. Either copy `.env.example` to `.env` before building, **or** enter the URL, Anon Key, Email, and Password inside the app under **Settings -> Desktop SQLite & Cloud Synchronization**.
6. All edits save to local SQLite first (`userData/vasna_dairy.sqlite`), queue offline changes automatically, and sync over HTTPS with TLS certificate verification enabled.

---

## GitHub Upload & Automated Windows 7 32-bit EXE Build
1. Create a new repository on GitHub (e.g., `vasna-dairy-win32`).
2. Upload/push all files inside `MyDesktopApp/` to the `main` branch:
   ```bash
   git init
   git add .
   git commit -m "Initial Windows 7 32-bit Electron app"
   git branch -M main
   git remote add origin https://github.com/<YOUR_USERNAME>/<YOUR_REPO>.git
   git push -u origin main
   ```
3. Go to **GitHub -> Actions -> Build Windows 7 32-bit Installer (ia32)** and download the **`MyDesktopApp-Setup-Windows7-32bit`** artifact.
4. To create a GitHub Release automatically with the `.exe` attached:
   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```
