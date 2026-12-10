# FindIt AI

AI-powered Lost & Found platform for a college campus.

## Monorepo Structure

```text
FindIt-AI/
├── client/          # React + Vite + Tailwind CSS frontend
├── server/          # Node.js + Express.js REST API backend (ES modules)
├── firebase/        # Firestore & Firebase Storage security rules
├── .gitignore
└── README.md
```

## Tech Stack

- **Frontend:** React, Vite, Tailwind CSS, React Router, Axios, Lucide React, Firebase Web SDK
- **Backend:** Node.js, Express.js (ES modules), Multer, Firebase Admin SDK, `@google/genai`
- **Google & Firebase Ecosystem:** Firebase Authentication, Cloud Firestore, Firebase Storage, Firebase Cloud Messaging (FCM), Gemini API (`@google/genai`), Google Maps Platform
- **Deployment:** Independent frontend and backend deployments on Vercel

## Implemented Features

- **Authentication (`client/src/pages/AuthPage.jsx`):** Google Sign-In and Email/Password auth via Firebase Authentication, with automatic ID token injection on API requests.
- **AI Smart Report Form (`client/src/pages/ReportItemPage.jsx`, `POST /api/ai/analyze`):** Upload an item photo and/or notes to auto-extract title, category, color, brand, tags, description, and ownership verification question via Gemini.
- **Explore & Search (`client/src/pages/ExplorePage.jsx`, `GET /api/items`):** Filter campus lost & found reports by type, category, building, status, and keywords.
- **Semantic AI Matching (`client/src/pages/ItemDetailPage.jsx`, `POST /api/ai/match/:itemId`):** Matches lost and found items semantically via Gemini (with keyword heuristic fallback).
- **Campus Map (`client/src/pages/CampusMapPage.jsx`):** Renders live Google Maps pins when `VITE_GOOGLE_MAPS_API_KEY` is provided, with an interactive Campus Zone Schematic fallback.
- **Claims & Push Notifications (`client/src/pages/DashboardPage.jsx`, `/api/claims`, `/api/notifications`):** Submit ownership verification claims, approve/reject handovers, and opt into Firebase Cloud Messaging alerts.

## Prerequisites

- Node.js 20+ (tested on Node.js 24)
- npm 10+

## Environment Setup

Copy the example environment files and populate them with your own credentials locally (never commit `.env` files):

### Frontend (`client/.env`)

```bash
cp client/.env.example client/.env
```

### Backend (`server/.env`)

```bash
cp server/.env.example server/.env
```

> **Security note:** Never place `GEMINI_API_KEY` or Firebase Admin credentials in `client/.env` or any `VITE_*` variable.

## Running Locally

Open two terminal windows from the `FindIt-AI/` root directory.

### 1. Start the Backend (`server/`)

```bash
cd server
npm install
npm run dev
```

The API server runs at `http://localhost:5000` by default. Verify the health endpoint:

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

- `GET /api/health` — Server & integration status (`firebaseAdmin`, `gemini` booleans)
- `GET /api/items/stats` — Campus open/lost/found/resolved recovery metrics
- `GET /api/items` — List/filter lost & found reports
- `GET /api/items/:id` — Fetch single item detail
- `POST /api/items` — Create item (auth required; supports multipart image upload)
- `PATCH /api/items/:id` — Update own item (auth required)
- `DELETE /api/items/:id` — Delete own item (auth required)
- `POST /api/ai/analyze` — Analyze item photo/notes with Gemini (auth required)
- `POST /api/ai/match/:itemId` — Rank potential opposite-type matches
- `POST /api/ai/verify-claim/:claimId` — AI ownership claim assessment (auth required)
- `GET /api/claims` — List incoming & outgoing claims (auth required)
- `POST /api/claims` — Submit ownership claim (auth required)
- `PATCH /api/claims/:id` — Approve or reject claim (auth required)
- `GET /api/notifications` — List user notifications (auth required)
- `PATCH /api/notifications/:id/read` — Mark notification read (auth required)
- `POST /api/notifications/fcm-token` — Register FCM push token (auth required)

## Testing & Verification

```bash
# Backend unit & API tests
cd server
npm run check
npm test

# Frontend lint & production build
cd ../client
npm run lint
npm run build
```

## Firebase Security Rules

Deploy Firestore and Storage security rules from `FindIt-AI/firebase/`:

```bash
cd firebase
firebase deploy --only firestore:rules,storage
```

## Vercel Deployment (Independent Projects)

1. **Frontend Vercel Project:** Set Root Directory to `FindIt-AI/client` (Framework Preset: Vite). `client/vercel.json` handles SPA routing rewrites.
2. **Backend Vercel Project:** Set Root Directory to `FindIt-AI/server`. `server/vercel.json` and `server/api/index.js` expose the Express app as a Vercel serverless handler.
3. Configure environment variables separately in each Vercel project dashboard.
