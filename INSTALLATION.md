> **Release safety update (2027-01-01):** [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) supersedes automatic database initialization, demo credential, backup, and financial import instructions below. Use the explicit guarded provisioner and additive patch.

# Shauoor Welfare Society — Installation & Deployment Guide

This guide explains how to install, configure the PostgreSQL database (with all 45 tables and demo data), and run the **Shauoor Welfare Society NGO Management & ERP** application on **Windows**, **Linux**, and **Web / Cloud** environments using **Node.js 24.14.x (LTS)**.

<!-- SYNC:METRICS:START -->
- **Node.js Target:** `24.14.1` (`.nvmrc` / `.node-version`) · **TypeScript Target:** `ES2024`
- **Framework:** Next.js `^16.5.3` (App Router + `(erp)` server-layout auth guard) · React `^19.3.1` · Tailwind CSS `^4.3.5`
- **Database:** PostgreSQL + Drizzle ORM `^0.45.4` (`pg` `^8.23.1`)
- **Scale:** `46` PostgreSQL tables · `106` explicit Drizzle indexes (`152` total PG indexes) · `99` API route handlers · `51` UI pages · `199` source files under `src/`
- **Last Synced:** `2026-12-29`
<!-- SYNC:METRICS:END -->

---

## Table of Contents

1. [System Requirements](#1-system-requirements)
2. [Environment Variables (`.env`)](#2-environment-variables-env)
3. [Database Setup & Importing `database/shauoor_ngo_complete.sql`](#3-database-setup--importing-databaseshauoor_ngo_completesql)
4. [Installing on Windows (10 / 11 / Windows Server)](#4-installing-on-windows-10--11--windows-server)
5. [Installing on Linux (Ubuntu / Debian)](#5-installing-on-linux-ubuntu--debian)
6. [Deploying to the Web (VPS + Nginx/SSL, Docker, or Cloud PaaS)](#6-deploying-to-the-web-vps--nginxssl-docker-or-cloud-paas)
7. [Verifying Installation & Demo Logins](#7-verifying-installation--demo-logins)
8. [Keeping Docs & Database Updated During Development](#8-keeping-docs--database-updated-during-development)

---

## 1. System Requirements

- **Node.js:** `24.14.x` LTS (`.nvmrc` and `.node-version` are pinned to `24.14.1`)
- **npm:** `11.x` (bundled with Node.js 24.14.x)
- **Database:** PostgreSQL `15.x`, `16.x`, or `17.x`
- **RAM:** Minimum 2 GB (4 GB recommended for builds)
- **Disk Space:** ~1.5 GB including `node_modules` and production build

---

## 2. Environment Variables (`.env`)

Create a `.env` file in the project root directory (same folder as `package.json`):

```env
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/app_db
JWT_SECRET=replace-with-a-strong-random-64-char-secret-for-production
```

> **Security Tip:** Always replace `JWT_SECRET` with a long random string before deploying to production (e.g., generate one using `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`).

---

## 3. Database Setup & Importing `database/shauoor_ngo_complete.sql`

This project includes a complete, ready-to-import SQL file:

- **File path:** `database/shauoor_ngo_complete.sql`
- **Contains:** All **45 tables**, **103 explicit secondary/unique indexes (148 total PostgreSQL indexes)**, foreign keys, sequences, and **complete realistic demo data** (8 campaigns, donors, donees, receipts, disbursements, balanced double-entry vouchers, Finance Act 2024–25 tax slabs, employees, NADRA lookup records, field missions, stories, and media).

### Step 3.1: Create an empty PostgreSQL database

```sql
CREATE DATABASE app_db;
```

### Step 3.2: Choose ANY of the 4 methods below to load the database

#### Method A — Using `psql` CLI (Recommended if PostgreSQL CLI tools are installed)
```bash
psql -U postgres -d app_db -f database/shauoor_ngo_complete.sql
```
Or using a full connection string (works locally and on cloud PostgreSQL like Neon/Supabase/RDS):
```bash
psql "postgresql://postgres:postgres@127.0.0.1:5432/app_db" -v ON_ERROR_STOP=1 -f database/shauoor_ngo_complete.sql
```

#### Method B — Using the Built-In Node.js 24 Importer (No `psql` CLI required!)
Works out of the box on Windows, Linux, macOS, and Cloud shells using Node.js 24:
```bash
node --env-file=.env database/import-db.mjs
```

#### Method C — Using pgAdmin 4 / DBeaver (GUI — Ideal for Windows Desktop Users)
1. Open **pgAdmin 4** and connect to your PostgreSQL server.
2. Right-click **Databases** → **Create** → **Database...** → Name it `app_db` → Click **Save**.
3. Right-click `app_db` → **Query Tool**.
4. Click the **Open File** folder icon in the Query Tool toolbar and select `database/shauoor_ngo_complete.sql`.
5. Click **Execute / Run (F5)**. All 45 tables, 103 explicit indexes, and demo rows will be created immediately.

#### Method D — Drizzle Schema Push + Automatic Runtime Seeding (Alternative Clean Start)
If you prefer starting from Drizzle schema directly instead of the SQL dump:
```bash
npx drizzle-kit push
```
Then start the app and visit `/` or `/api/public/home` — the built-in idempotent `ensureSeeded()` in `src/db/seed.ts` will automatically populate all demo data on first load if the `companies` table is empty.

---

## 4. Installing on Windows (10 / 11 / Windows Server)

### Step 1: Install Node.js 24.14.x & PostgreSQL
Option 1 — Using **winget** in PowerShell (Run as Administrator):
```powershell
winget install OpenJS.NodeJS.LTS
winget install PostgreSQL.PostgreSQL.16
```
Option 2 — Manual Installers:
- Download **Node.js 24.14.x LTS (64-bit Windows `.msi`)** from https://nodejs.org/
- Download **PostgreSQL 16 (Windows x86-64 installer + pgAdmin 4)** from https://www.postgresql.org/download/windows/

Verify in a **new PowerShell window**:
```powershell
node -v   # Should show v24.14.x
npm -v    # Should show 11.x
```

### Step 2: Create the Database & Import Demo Data
Open **PowerShell** inside the project folder:
```powershell
# 1. Create database (enter your postgres password when prompted)
& "C:\Program Files\PostgreSQL\16\bin\psql.exe" -U postgres -c "CREATE DATABASE app_db;"

# 2. Configure .env
Copy-Item .env.example .env -ErrorAction SilentlyContinue
@"
DATABASE_URL=postgresql://postgres:YOUR_POSTGRES_PASSWORD@127.0.0.1:5432/app_db
JWT_SECRET=change-this-to-a-long-random-secret-key
"@ | Set-Content -Encoding UTF8 .env

# 3. Install npm packages
npm install

# 4. Import all 45 tables & demo data using Node 24 importer (no psql PATH needed!)
node --env-file=.env database/import-db.mjs
```

### Step 3: Build & Run on Windows
For development:
```powershell
npm run dev
```
For production:
```powershell
npm run build
npm run start
```
Open your browser to **http://localhost:3000**.

### Optional: Keep Running in Background on Windows (PM2)
```powershell
npm install -g pm2
pm2 start npm --name "shauoor-ngo" -- start
pm2 save
```

---

## 5. Installing on Linux (Ubuntu / Debian)

### Step 1: Install Node.js 24.14.x & PostgreSQL
```bash
# Install curl, git & PostgreSQL
sudo apt update && sudo apt install -y curl git postgresql postgresql-contrib

# Install nvm and Node.js 24.14.1
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
source ~/.bashrc
nvm install 24.14.1
nvm use 24.14.1
node -v   # v24.14.1
```

### Step 2: Configure PostgreSQL User & Database
```bash
sudo -u postgres psql -c "ALTER USER postgres WITH PASSWORD 'StrongDbPassword123';"
sudo -u postgres psql -c "CREATE DATABASE app_db;"
```

### Step 3: Clone/Copy Project, Install Dependencies & Import Database
```bash
cd /var/www/shauoor-ngo   # or your project folder

cat << 'EOF' > .env
DATABASE_URL=postgresql://postgres:StrongDbPassword123@127.0.0.1:5432/app_db
JWT_SECRET=replace-with-openssl-rand-hex-48-output
EOF

npm ci
psql "postgresql://postgres:StrongDbPassword123@127.0.0.1:5432/app_db" -v ON_ERROR_STOP=1 -f database/shauoor_ngo_complete.sql
# Or: node --env-file=.env database/import-db.mjs
```

### Step 4: Build & Run as a `systemd` Service
```bash
npm run build
```

Create `/etc/systemd/system/shauoor-ngo.service`:
```ini
[Unit]
Description=Shauoor Welfare Society NGO ERP (Next.js 16 + Node 24)
After=network.target postgresql.service

[Service]
Type=simple
User=www-data
WorkingDirectory=/var/www/shauoor-ngo
Environment=NODE_ENV=production
EnvironmentFile=/var/www/shauoor-ngo/.env
ExecStart=/root/.nvm/versions/node/v24.14.1/bin/npm run start
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

Enable and start the service:
```bash
sudo chown -R www-data:www-data /var/www/shauoor-ngo
sudo systemctl daemon-reload
sudo systemctl enable --now shauoor-ngo
sudo systemctl status shauoor-ngo
```

---

## 6. Deploying to the Web (VPS + Nginx/SSL, Docker, or Cloud PaaS)

### Option A — Public Web Server with Nginx Reverse Proxy + Let's Encrypt HTTPS
1. Install Nginx & Certbot on your Ubuntu/Debian VPS:
   ```bash
   sudo apt install -y nginx certbot python3-certbot-nginx
   ```
2. Create `/etc/nginx/sites-available/shauoor.org`:
   ```nginx
   server {
       listen 80;
       server_name shauoor.org www.shauoor.org;

       client_max_body_size 25M;

       location / {
           proxy_pass http://127.0.0.1:3000;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection 'upgrade';
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
           proxy_cache_bypass $http_upgrade;
       }
   }
   ```
3. Enable site & issue free SSL certificate:
   ```bash
   sudo ln -s /etc/nginx/sites-available/shauoor.org /etc/nginx/sites-enabled/
   sudo nginx -t && sudo systemctl reload nginx
   sudo certbot --nginx -d shauoor.org -d www.shauoor.org
   ```

### Option B — Docker Deployment (Node.js 24.14.1 + PostgreSQL 16)
Create a `Dockerfile`:
```dockerfile
FROM node:24.14.1-slim AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:24.14.1-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app ./
RUN mkdir -p /app/public/uploads
EXPOSE 3000
CMD ["npm", "run", "start"]
```

And `docker-compose.yml`:
```yaml
services:
  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: StrongDbPassword123
      POSTGRES_DB: app_db
    volumes:
      - pgdata:/var/lib/postgresql/data
      - ./database/shauoor_ngo_complete.sql:/docker-entrypoint-initdb.d/01-init.sql:ro
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres -d app_db"]
      interval: 5s
      timeout: 5s
      retries: 10

  web:
    build: .
    ports:
      - "3000:3000"
    environment:
      DATABASE_URL: postgresql://postgres:StrongDbPassword123@db:5432/app_db
      JWT_SECRET: replace-with-strong-production-secret
    depends_on:
      db:
        condition: service_healthy
    volumes:
      - uploads_data:/app/public/uploads

volumes:
  pgdata:
  uploads_data:
```
Start both containers with:
```bash
docker compose up -d --build
```
PostgreSQL automatically executes `database/shauoor_ngo_complete.sql` on first startup!

### Option C — Vercel (Recommended Cloud Hosting) + Neon / Supabase PostgreSQL

The application is fully Vercel-compatible: no `middleware.ts`/`proxy.ts` (ERP pages are protected by the server layout `src/app/(erp)/layout.tsx`), serverless-tuned PostgreSQL pooling with automatic TLS, inline media uploads for the read-only filesystem, and **automatic database creation on first request**.

**Step 1 — Clean the Git repository (one time)**
`.env`, `.next/`, and `node_modules/` must never be committed. The project ships a `.gitignore`; if these were committed earlier, untrack them:
```bash
git rm -r --cached .env .next node_modules 2>/dev/null
git add .gitignore
git commit -m "chore: ignore env, build output and dependencies"
git push
```

**Step 2 — Create a cloud PostgreSQL database**
- In Vercel: **Project → Storage → Create Database → Neon (Postgres)** — this automatically adds `DATABASE_URL` to the project; or
- Create one manually at **neon.tech** / **supabase.com** and copy its connection string (keep `?sslmode=require`).

**Step 3 — Set Environment Variables** (Vercel → Project → Settings → Environment Variables, for *Production*, *Preview* and *Development*)

| Name | Value |
|---|---|
| `DATABASE_URL` | `postgresql://USER:PASSWORD@HOST/DB?sslmode=require` (use the **pooled** connection string for Neon/Supabase) |
| `JWT_SECRET` | Long random string, e.g. output of `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"` |

**Step 4 — Project settings**
- Framework Preset: **Next.js** · Build Command: `npm run build` · Output: default · Install: `npm install`
- Settings → General → **Node.js Version: 24.x**

**Step 5 — Deploy**
Push to `main` (or click **Redeploy**, unticking *Use existing Build Cache*). On the first visit to `/`, `/login`, or any portal page, the app detects an empty database and automatically executes `database/shauoor_ngo_complete.sql` (45 tables, indexes, FKs, demo data). Concurrent cold starts are serialized with a PostgreSQL advisory lock.
*Prefer manual import?* Run locally once:
```bash
psql "postgresql://USER:PASSWORD@HOST/DB?sslmode=require" -v ON_ERROR_STOP=1 -f database/shauoor_ngo_complete.sql
# or
DATABASE_URL="postgresql://USER:PASSWORD@HOST/DB?sslmode=require" node database/import-db.mjs
```

**Step 6 — Verify**: open `https://YOUR-APP.vercel.app/api/health` → `{"ok":true}`, then sign in at `/login` with `admin@shauoor.org` / `[obsolete credential removed; set a unique password]` (change the password immediately in **Administration → Users**).

**Media uploads on Vercel:** the serverless filesystem is read-only, so `/api/upload` stores images/videos (max 4 MB) as inline base64 data URLs in PostgreSQL. On Docker/VPS installs files are written to `public/uploads/`. Set `UPLOAD_MODE=inline` to force inline storage anywhere.

#### Vercel Troubleshooting

| Build / runtime error | Cause | Fix |
|---|---|---|
| `ENOENT: ... .next/server/middleware.js.nft.json` | Next.js 16 `proxy.ts`/`middleware.ts` trace-file bug in Vercel builds | Fixed in this codebase — `src/proxy.ts` was removed and auth moved to `src/app/(erp)/layout.tsx`. Ensure no `middleware.ts`/`proxy.ts` exists in your repo and redeploy without build cache. |
| `DATABASE_URL is required` | Env var not set for that environment | Add `DATABASE_URL` for Production **and** Preview, then redeploy |
| `self-signed certificate` / `no pg_hba.conf entry ... SSL off` | TLS required by cloud DB | Keep `?sslmode=require` in `DATABASE_URL` (TLS is auto-enabled on Vercel) |
| `too many clients already` | Direct (non-pooled) connection string | Use the provider's **pooled** connection string (Neon `-pooler` host / Supabase port `6543`) |
| Login works locally but not on Vercel | `.env` with `127.0.0.1` committed and overriding | Remove `.env` from Git (Step 1); Vercel env vars are then used |
| `npm warn Unknown env config "cache-dir"`, `DEP0205 module.register()` | Informational warnings from Vercel tooling / dependencies | Safe to ignore — they do not fail the build |
| `You cannot have two parallel pages that resolve to the same path. Please check /(erp)/dashboard and /dashboard` | Old ERP folders (`src/app/dashboard`, `src/app/hrm`, …) still exist next to the new `src/app/(erp)/…` folders — happens when updated files are copied/extracted over an older project | Run `node scripts/cleanup-legacy-routes.mjs` then `npm run build` (see [Upgrading an Existing Installation](#upgrading-an-existing-installation-windows--linux)) |

### Upgrading an Existing Installation (Windows / Linux)

ERP pages now live in the route group `src/app/(erp)/` (URLs such as `/dashboard` and `/hrm/employees` are unchanged) and `src/proxy.ts` was removed. **Copying new files over an old folder does not delete moved files**, which causes the *"two parallel pages"* build error. Fix it with the built-in safe cleanup tool (it only deletes an old folder when its `(erp)` replacement exists):

**Windows (PowerShell):**
```powershell
cd C:\NGO\NGO-B
node scripts/cleanup-legacy-routes.mjs
npm install
npm run build
```

**Manual alternative (PowerShell)** — if you prefer deleting by hand:
```powershell
cd C:\NGO\NGO-B
$legacy = "accounting","administration","crm","dashboard","database","donations","field","hrm","media","posts","setup","vendors"
foreach ($d in $legacy) { if (Test-Path "src\app\$d") { Remove-Item -Recurse -Force "src\app\$d" } }
Remove-Item -Force src\proxy.ts, src\middleware.ts -ErrorAction SilentlyContinue
Remove-Item -Recurse -Force .next -ErrorAction SilentlyContinue
npm run build
```

**Linux / macOS:**
```bash
node scripts/cleanup-legacy-routes.mjs && npm install && npm run build
```

#### "The database schema is out of date" / lists fail to load after an upgrade

Every release that adds columns or tables must be pushed to the database, otherwise a page
that selects those columns fails (for example the Donees page showing
*"Failed to fetch Donee records."*). The API now reports this explicitly:

> The database schema is out of date, so this screen cannot load. Missing: donees.mobile.
> Run "npx drizzle-kit push" against the live database (or apply the files in database/patches/), then reload.

Fix it — with the app's `.env` (containing `DATABASE_URL`) present, from the project folder:

```bash
npx drizzle-kit push
```

If you cannot run Node tooling on the server (shared hosting, phpPgAdmin/pgAdmin only), apply the
matching SQL patch by hand instead, e.g. `database/patches/2026-12-28-donations-fields-and-case-coordinators.sql`.

Then reload the ERP — no rebuild or restart is required.

> **Best practice:** update with `git pull` (Git removes moved/deleted files automatically) or extract each new release into a **fresh empty folder** and copy only your `.env` across.

### Option D — Railway / Render (Long-running Node server)
1. Create a PostgreSQL service and copy its `DATABASE_URL`.
2. Set `DATABASE_URL` and `JWT_SECRET` environment variables; Node version **24.x**.
3. Build command: `npm run build` · Start command: `npm run start`.
4. The database bootstraps automatically on first request (or import `database/shauoor_ngo_complete.sql` manually). Uploads are written to `public/uploads/` — attach a persistent disk to keep them across redeploys, or set `UPLOAD_MODE=inline`.

---

## 7. Verifying Installation & Demo Logins

1. Check the database health endpoint:
   ```bash
   curl http://localhost:3000/api/health
   # Expected: {"ok":true}
   ```
2. Open the application in your browser:
   - **Public Website:** `http://localhost:3000/`
   - **ERP Staff Login:** `http://localhost:3000/login` → `admin@shauoor.org` / `[obsolete credential removed; set a unique password]`
   - **Donor Portal:** `http://localhost:3000/donor/login` → `donor@demo.org` / `[obsolete credential removed; set a unique password]`
   - **Volunteer Portal:** `http://localhost:3000/volunteer/login` → `volunteer@demo.org` / `[obsolete credential removed; set a unique password]`

---

## 8. Keeping Docs & Database Updated During Development

After modifying `src/db/schema.ts`, adding pages (`src/app/**/page.tsx`), or adding API endpoints (`src/app/api/**/route.ts`), run:

```bash
# 1. Push schema updates to PostgreSQL
npx drizzle-kit push

# 2. Refresh TECHNICAL_ARCHITECTURE.md, FEATURES.md, and INSTALLATION.md automatically
node scripts/sync-docs.mjs

# 3. Optional: Refresh database/shauoor_ngo_complete.sql from your updated PostgreSQL DB
node --env-file=.env scripts/sync-docs.mjs --dump-db

  # 4. Verify clean route structure, strict database table/column parity and documentation sync
  node scripts/cleanup-legacy-routes.mjs --check
  node --env-file=.env scripts/verify-schema.mjs
  node scripts/sync-docs.mjs --check
```
