# FindIt AI

AI-powered Lost & Found platform for a college campus, built on a **zero-cost stack** using React, Express, **Supabase** (Auth, PostgreSQL, Storage, Realtime), and **Google Gemini API** (`@google/genai`).

## Monorepo Structure

```text
FindIt-AI/
├── client/                  # React + Vite + Tailwind CSS frontend
├── server/                  # Node.js + Express.js REST API backend (ES modules)
├── supabase/
│   └── migrations/          # PostgreSQL schema, RLS policies, storage bucket, seed data
├── .gitignore
└── README.md
```

## Tech Stack

- **Frontend:** React, Vite, Tailwind CSS, React Router, Axios, Lucide React, `@supabase/supabase-js`
- **Backend:** Node.js, Express.js (ES modules), Multer, `@supabase/supabase-js`, `@google/genai`
- **Supabase Ecosystem (Free Plan):**
  - Supabase Authentication (Email/Password + Google OAuth)
  - Supabase PostgreSQL with Row Level Security (RLS)
  - Supabase Private Storage (`item-images` bucket with signed URLs)
  - Supabase Realtime (live persistent in-app notifications)
- **AI Engine:** Google Gemini API (`@google/genai`) multi-agent pipeline (Image Analysis, Description Analysis, Semantic Matching, Ownership Verification, Notification Orchestration)
- **Interactive Map:** Custom SVG/CSS Interactive Campus Map (zero billing required)
- **Deployment:** Independent frontend and backend deployments on Vercel

## Prerequisites

- Node.js 20+ (tested on Node.js 24)
- npm 10+
- A free Supabase project and Google Gemini API key

## Environment Setup

Copy the example environment files and populate them locally (never commit `.env` files):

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

> **Security note:** Never place `GEMINI_API_KEY` or `SUPABASE_SECRET_KEY` in `client/.env` or any `VITE_*` variable.

## Database & Storage Setup (Supabase)

Apply the SQL migrations inside `supabase/migrations/` in order via the Supabase SQL Editor or Supabase CLI (`supabase db push`) once your project is linked:

1. `202612150001_initial_schema.sql` — Relational tables (`profiles`, `campus_locations`, `lost_items`, `found_items`, `item_images`, `verification_questions`, `ai_matches`, `ownership_claims`, `verification_responses`, `notifications`, `recovery_records`, `admin_activity_logs`), indexes, and auth triggers.
2. `202612150002_rls_policies.sql` — Row Level Security policies, private verification hint protection, role-escalation guards, and Realtime publication on `notifications`.
3. `202612150003_storage_buckets.sql` — Private `item-images` bucket (5 MB max, JPEG/PNG/WebP/GIF) and storage RLS policies.
4. `202612150004_seed_campus_locations.sql` — Seeds the 8 campus zones for the interactive map.

## Running Locally

Open two terminal windows from `FindIt-AI/`:

### 1. Start the Backend (`server/`)

```bash
cd server
npm install
npm run dev
```

Verify health endpoint:

```bash
curl http://localhost:5000/api/health
```

### 2. Start the Frontend (`client/`)

```bash
cd client
npm install
npm run dev
```

The Vite dev server runs at `http://localhost:5173` by default.

## REST API Endpoints

- `GET /api/health` — Server & integration status (`supabase`, `gemini` booleans)
- `GET /api/auth/me` — Get current authenticated user profile & role (`student` / `admin`)
- `PATCH /api/auth/me` — Update own display name (role cannot be self-modified)
- `GET /api/items/locations` — List campus map zones
- `GET /api/items/stats` — Campus open/lost/found/resolved recovery metrics
- `GET /api/items` — List/filter lost & found reports
- `GET /api/items/:id` — Fetch single item detail (with signed image URL)
- `POST /api/items` — Create item (auth required; supports multipart image upload)
- `PATCH /api/items/:id` — Update own item or moderate as admin
- `DELETE /api/items/:id` — Delete own item & storage images (or moderate as admin)
- `POST /api/ai/analyze` — Analyze item photo/notes with Gemini agents (auth required)
- `POST /api/ai/match/:itemId` — Rank potential opposite-type matches & persist `ai_matches`
- `POST /api/ai/verify-claim/:claimId` — Advisory AI ownership claim assessment (auth required)
- `GET /api/claims` — List incoming & outgoing claims (auth required)
- `POST /api/claims` — Submit ownership claim & verification response (auth required)
- `PATCH /api/claims/:id` — Approve/reject claim & record handover in `recovery_records`
- `GET /api/notifications` — List persistent notifications (auth required)
- `PATCH /api/notifications/:id/read` — Mark notification read (auth required)
- `GET /api/admin/overview` — Platform metrics & `admin_activity_logs` (admin only)

## Testing & Verification

```bash
# Backend syntax & unit/API tests
cd server
npm run check
npm test

# Frontend lint & production build
cd ../client
npm run lint
npm run build
```

## Vercel Deployment (Independent Projects)

1. **Frontend Vercel Project:** Set Root Directory to `FindIt-AI/client` (Framework Preset: Vite). Add `VITE_API_BASE_URL`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_PUBLISHABLE_KEY`. `client/vercel.json` handles SPA rewrites.
2. **Backend Vercel Project:** Set Root Directory to `FindIt-AI/server`. Add `CLIENT_URL`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `GEMINI_API_KEY`, and `GEMINI_MODEL`. `server/vercel.json` and `server/api/index.js` expose the Express app as a Vercel serverless handler.
