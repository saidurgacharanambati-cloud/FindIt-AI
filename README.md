# FindIt AI

AI-powered campus Lost & Found platform built on a **zero-cost stack** using React, Express, **Supabase** (Auth, PostgreSQL, Storage, Realtime), **Leaflet + OpenStreetMap**, and **Google Gemini API** (`@google/genai`).

## Monorepo Structure

```text
FindIt-AI/
├── client/                  # React + Vite + Tailwind CSS v4 frontend
├── server/                  # Node.js + Express.js REST API backend (ES modules)
├── supabase/
│   └── migrations/          # Additive PostgreSQL schema, RLS, storage, seed, and GRANT files
├── .gitignore
└── README.md
```

## Tech Stack & Zero-Cost Architecture

- **Frontend:** React 19, Vite, Tailwind CSS (Light & Dark themes), React Router, Axios, Lucide React, `@supabase/supabase-js`, `leaflet`, `react-leaflet`
- **Backend:** Node.js, Express.js (ES modules), Multer, `@supabase/supabase-js`, `@google/genai`
- **Supabase Ecosystem (Free Plan):**
  - Supabase Authentication (Email/Password registration, email confirmation, password recovery)
  - Supabase PostgreSQL with Row Level Security (RLS) & explicit least-privilege `GRANT`s
  - Supabase Private Storage (`item-images` bucket with 5 MB limit and signed URLs)
  - Supabase Realtime (live user-scoped notifications)
- **AI Engine:** Google Gemini API (`@google/genai`) multi-agent pipeline (Image Analysis, Description Analysis, Semantic Matching with heuristic fallback, Advisory Ownership Verification, Notification Agent)
- **GPS Location Capture & Maps:** Leaflet + OpenStreetMap (`https://tile.openstreetmap.org/{z}/{x}/{y}.png`) integrated directly into reporting and item details with official zero-cost Google Maps URL directions (`api=1`)
- **Deployment:** Independent frontend and backend deployments on Vercel

## Application Architecture & Routes

### Public Website (Unauthenticated — Shared `PublicLayout`)
- `/` — Landing Home page (Hero section, Guided Recovery Workflow preview, quick explore cards)
- `/about` — Problem statement, project objective, AI & privacy approach, student/institution benefits
- `/features` — Capabilities showcase (Gemini Vision, GPS capture, manual map pins, recovery navigation, Realtime alerts)
- `/how-it-works` — 10-step recovery flow explaining fixed found coordinates and separate recovery updates
- `/faq` — Interactive accordion FAQ covering reporting, GPS privacy, AI matching, and verification
- `/privacy`, `/terms` — Privacy Policy and Terms of Use
- `/login`, `/register`, `/forgot-password`, `/reset-password`, `/auth/callback` — Dedicated Supabase authentication, email confirmation, and password recovery flows

### Authenticated Workspace (`AppShell` + `ProtectedRoute`)
- `/dashboard` — Personalized student overview, real DB-derived metrics, recent matches, claims, and alerts
- `/explore` — Search, filter (type, category, location, date range, status), sort, grid/list toggle, and pagination
- `/report` — Guided lost/found reporting form with drag-and-drop image upload, compression, Gemini AI auto-fill, verification prompts, and GPS / Leaflet pin picker
- `/my-reports` — Manage own lost & found listings (view, edit, resolve/reopen, delete with confirmation)
- `/ai-matches` — Side-by-side AI match comparison and manual scan trigger
- `/claims` — Incoming & outgoing ownership claims, advisory AI verification, and human-approved handover workflow
- `/notifications` — Realtime alert center with filter and mark-all-read
- `/profile` — Personal profile details, read-only role badge, and personal activity metrics
- `/settings` — Light/dark theme switcher, Supabase Auth password change, and notification preferences
- `/items/:id` — Full item inspection, editing, AI scanning, Google Maps links, and verification claim submission
- `/admin` (`AdminRoute`) — Admin-only governance console (overview analytics, user role management, report & claim moderation, recovery records, activity logs)

## Environment Setup

Copy the example environment files locally (never commit `.env` files):

### Frontend (`client/.env`)

```env
VITE_API_BASE_URL=http://localhost:5000/api
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
```

### Backend (`server/.env`)

```env
PORT=5000
CLIENT_URL=http://localhost:5173

SUPABASE_URL=your_supabase_project_url
SUPABASE_SECRET_KEY=your_supabase_secret_key

GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash
```

> **Security note:** Never place `GEMINI_API_KEY` or `SUPABASE_SECRET_KEY` in `client/.env` or any `VITE_*` variable. Both `.env` files are excluded by `.gitignore`.

## Supabase Setup & Migrations

### 1. Apply SQL Migrations in Order
Run inside your Supabase SQL Editor (after reviewing):
1. `supabase/migrations/202612150001_initial_schema.sql`
2. `supabase/migrations/202612150002_rls_policies.sql`
3. `supabase/migrations/202612150003_storage_buckets.sql`
4. `supabase/migrations/202612150004_seed_campus_locations.sql`
5. `supabase/migrations/202612150005_explicit_grants.sql`
6. `supabase/migrations/202612270001_map_and_profile_upgrade.sql` *(additive upgrade adding `latitude`, `longitude`, `is_verified_coordinate`, `google_maps_query` on locations/items and optional student profile fields + notification preferences with explicit column `GRANT`s)*
7. `supabase/migrations/202701020001_gps_and_recovery_locations.sql` *(incremental GPS metadata & separate `recovery_*` handover location columns with constraints; backend `service_role` access only)*

### 2. Supabase Authentication Configuration
In **Supabase Dashboard → Authentication → URL Configuration**:
- Set **Site URL** to `http://localhost:5173` (or your production frontend URL).
- Add **Redirect URLs**:
  - `http://localhost:5173/auth/callback`
  - `http://localhost:5173/reset-password`
  - *(Add your deployed Vercel domain equivalents before going live.)*
- Under **Authentication → Providers → Email**, keep email confirmation enabled if required by your project policy (the UI supports resend confirmation and `/auth/callback` link handling). For custom SMTP or higher email volume beyond Supabase's built-in email limits, configure your own SMTP in Supabase Dashboard.
- Google OAuth stays hidden/disabled until OAuth client credentials are explicitly configured in Supabase.

## GPS Location Capture, Interactive Map & Google Maps

- **Consent-Driven GPS & Interactive Map Selection:** Lost and found reports support browser Geolocation (`navigator.geolocation.getCurrentPosition()` triggered explicitly by **Use My Current Location**) as well as clicking/dragging markers on Leaflet + OpenStreetMap (`https://tile.openstreetmap.org/{z}/{x}/{y}.png` with mandatory `© OpenStreetMap contributors` attribution). Do not enable tile scraping or bulk offline tile prefetching.
- **Fixed Found Coordinates & Separate Recovery Locations:** Saved original found-item coordinates stay fixed; authorized handovers or moved items update `recovery_*` fields separately via `PATCH /api/items/:id/recovery-location`.
- **Google Maps Links:** External **Open in Google Maps**, **Get Walking Directions**, and **Navigate to Recovery Location** buttons use official zero-cost `https://www.google.com/maps/search/?api=1&query=...` and `https://www.google.com/maps/dir/?api=1&destination=...&travelmode=walking` URLs without requiring paid Google Maps APIs.

## Running Locally

```bash
# Terminal 1: Express backend (port 5000)
cd FindIt-AI/server
npm install
npm run dev

# Terminal 2: React + Vite frontend (port 5173)
cd FindIt-AI/client
npm install
npm run dev
```

Verify backend health:

```bash
curl http://localhost:5000/api/health
```

## Testing & Verification

```bash
# Backend syntax & automated unit/security regression suite
cd FindIt-AI/server
npm run check
npm test

# Frontend lint & production build
cd ../client
npm run lint
npm run build
```

## Single-Project Vercel Deployment (One Public URL)

FindIt AI is configured at the repository root (`FindIt-AI/vercel.json` + `FindIt-AI/api/index.js`) to deploy both the React/Vite frontend and the Express serverless API under **one Vercel project and one public URL**:

1. **Vercel Import Settings:**
   - **Root Directory:** `FindIt-AI` *(or `.` if `FindIt-AI` is the Git repository root)*
   - **Framework Preset:** `Other` (or `Vite`; overridden cleanly by root `vercel.json`)
   - **Install Command:** `npm install --prefix client && npm install --prefix server` *(set in `vercel.json`)*
   - **Build Command:** `npm run build --prefix client` *(set in `vercel.json`)*
   - **Output Directory:** `client/dist` *(set in `vercel.json`)*
2. **Required Environment Variables (Vercel Project Settings):**
   - Frontend build variables: `VITE_API_BASE_URL` (`/api`), `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`
   - Serverless backend variables *(never prefixed with `VITE_`)*: `CLIENT_URL` (`https://<your-vercel-domain>`), `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL`
3. **Supabase Auth Redirects:**
   - Set **Site URL** to `https://<your-vercel-domain>` and add `https://<your-vercel-domain>/auth/callback` and `https://<your-vercel-domain>/reset-password` under **Redirect URLs**.
4. **Vercel Hobby Plan Limits:**
   - **Request Body Cap:** 4.5 MB per serverless request (in-browser image compression shrinks photos well below this; uncompressed uploads > 4.2 MB are blocked client-side).
   - **Execution Duration:** Configured `maxDuration: 30` seconds on `api/index.js` for Gemini Vision calls and retries.
   - **Rate Limiting:** In-memory rate limits and scan cooldowns run per warm serverless instance rather than globally across cold starts.
