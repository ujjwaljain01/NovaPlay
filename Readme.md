> **Last Updated:** 2026-12-14 09:11 UTC  
> **Synced With Commit:** `4751d15` (`vps-worker` branch + uncommitted working-tree changes)  
> **Scope:** Repository overview, current three-service architecture, tech stack, local and Docker Compose setup, environment variables, and links to consolidated specifications.

# NovaPlay

NovaPlay is a full-stack video-sharing and community platform that pairs adaptive video publishing and playback with short written community posts (Tweets), 1-level threaded comments, public channel profiles, playlists, watch history, global search, and Creator Studio analytics.

## Documentation & Specifications

- **Consolidated Technical Specs:**
  - [Frontend Specification](docs/specs/frontend-spec.md) — SPA routing, TanStack Query + Zustand + `next-themes` state, auth flow, 12-byte MP4 pre-check & R2 upload pipeline, Vidstack + `hls.js` instant-play / CMAF cutover, and Creator Studio.
  - [Backend Specification](docs/specs/backend-spec.md) — Express 5 API architecture, JWT + Google OAuth, Mongoose models, route groups, 4 KB R2 magic-byte validation, BullMQ producer, R2 storage helpers, and proxy/container setup.
  - [Video Worker Specification](docs/specs/video-worker-spec.md) — Standalone BullMQ consumer, `ffprobe` validation, no-upscaling CMAF/fMP4 HLS transcoding ladder, R2 segment upload, MongoDB status updates, and Docker resource limits.
- **OpenSpec Reference:** [openspec/project.md](openspec/project.md) and granular feature specs under [openspec/specs/](openspec/specs/).

## Architecture Overview

NovaPlay consists of three applications plus shared backing infrastructure:

```text
NovaPlay/
├── frontend/          # React 19 + TypeScript + Vite SPA (Vercel / Vite dev server)
├── backend/           # Node.js + Express 5 + MongoDB + BullMQ producer REST API
├── video-worker/      # Standalone Node.js + BullMQ + FFmpeg CMAF/HLS transcoding worker
├── docs/specs/        # Consolidated Frontend, Backend, and Video Worker specs
├── openspec/          # OpenSpec project reference, granular feature specs, and changes
└── docker-compose.yml # Single-VPS stack: redis (7-alpine) + api + worker
```

### End-to-End Media Pipeline
1. **Pre-check & Presign:** The frontend validates the selected MP4 file's 12-byte ISO BMFF `ftyp` header locally, then calls `POST /api/v1/videos/upload-url` to create an `UPLOADING` `Video` record and receive a presigned R2 `PUT` URL for `raw/{videoId}/original.mp4`.
2. **Direct R2 Upload:** The browser uploads `original.mp4` and the thumbnail directly to Cloudflare R2 in parallel (with backend proxy fallback for thumbnails/avatars/covers via `POST /api/v1/users/upload-fallback`).
3. **Validation & Instant Play:** On `POST /api/v1/videos/:videoId/upload-complete`, the backend fetches `bytes=0-4095` from R2, validates `video/mp4` magic bytes with `file-type`, marks the video `PROCESSING` (`source.isWebPlayable: true`), and enqueues `{ videoId, s3Key }` onto the Redis BullMQ `video-transcode` queue. Viewers can watch the raw MP4 immediately while adaptive streams build.
4. **CMAF / HLS Transcode & Cutover:** `video-worker` streams `raw/{videoId}/original.mp4` to a temp directory, probes metadata with `ffprobe`, encodes a dynamic no-upscaling H.264/AAC fMP4 CMAF ladder (`[1080, 720, 480, 360]` or native `< 360p`) with 6-second aligned keyframes, uploads `master.m3u8`, variant playlists, `init_*.mp4`, and `*.m4s` segments under `hls/{videoId}/`, and updates MongoDB to `READY`. The watch player seamlessly switches to `hls/{videoId}/master.m3u8` via `hls.js` while retaining `raw/{videoId}/original.mp4` for retries/in-flight playback.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8 (React Compiler), React Router DOM 7, TanStack Query v5, Zustand v5, `next-themes`, Tailwind CSS v4, shadcn/ui (`@base-ui/react`), React Hook Form + Zod, Vidstack (`@vidstack/react`) + `hls.js`, Axios, Motion, Sonner, Recharts, Phosphor Icons.
- **Backend:** Node.js (ESM), Express 5, MongoDB + Mongoose 9 + `mongoose-aggregate-paginate-v2`, JWT + `bcrypt`, Passport (`passport-google-oauth20`), BullMQ + `ioredis`, Cloudflare R2 (`@aws-sdk/client-s3`, `@aws-sdk/lib-storage`, `@aws-sdk/s3-request-presigner`), `file-type`, Multer, `@ffprobe-installer/ffprobe`.
- **Video Worker:** Node.js 22 (ESM), BullMQ + `ioredis`, Mongoose 9, AWS SDK v3 S3 client, system `ffmpeg` / `ffprobe`, `p-limit`.
- **Infrastructure:** Docker & Docker Compose (`redis:7-alpine`, `api`, `worker`), Vercel SPA rewrites (`frontend/vercel.json`) and optional serverless backend handler (`backend/src/index.js`).

## Getting Started

### Option A: Docker Compose (Redis + Backend API + Video Worker) + Local Frontend

1. Create environment files from templates:
   ```bash
   cp backend/.env.example backend/.env
   cp video-worker/.env.example video-worker/.env
   ```
2. Populate `backend/.env` and `video-worker/.env` (set `PORT=8000` in `backend/.env` to match `docker-compose.yml` port mapping `127.0.0.1:8000:8000`).
3. Start Redis, API, and Worker:
   ```bash
   docker compose up --build -d
   ```
4. Start the frontend SPA:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

### Option B: Run All Services Locally

Requires local or hosted **MongoDB** and **Redis**, plus **FFmpeg/FFprobe** on `PATH` for `video-worker`.

```bash
# 1. Backend API
cd backend
npm install
cp .env.example .env
# Configure backend/.env (use PORT=8000 to match frontend default)
npm run dev

# 2. Video Worker (in a separate terminal)
cd video-worker
npm install
cp .env.example .env
# Configure video-worker/.env
npm start

# 3. Frontend SPA (in a separate terminal)
cd frontend
npm install
# Configure frontend/.env with VITE_API_BASE_URL=http://localhost:8000/api/v1
npm run dev
```

### Verification Commands

```bash
cd backend && npm test
cd video-worker && npm test
cd frontend && npm test && npm run build && npm run lint
```

## Environment Variables

### Frontend (`frontend/.env`)

```env
VITE_API_BASE_URL=http://localhost:8000/api/v1
VITE_CDN_URL=https://your-r2-public-or-cdn-domain
# Optional fallback if VITE_CDN_URL is unset:
# VITE_R2_PUBLIC_URL=https://your-r2-public-domain
```

### Backend (`backend/.env`)

```env
PORT=8000
NODE_ENV=development
CORS_ORIGIN=http://localhost:5173
CLIENT_URL=http://localhost:5173
MONGODB_URI=mongodb://localhost:27017

ACCESS_TOKEN_SECRET=your-access-token-secret
ACCESS_TOKEN_EXPIRY=15m
REFRESH_TOKEN_SECRET=your-refresh-token-secret
REFRESH_TOKEN_EXPIRY=7d

# Cloudflare R2 Object Storage
R2_ACCOUNT_ID=your-cloudflare-account-id
R2_ACCESS_KEY_ID=your-r2-access-key-id
R2_SECRET_ACCESS_KEY=your-r2-secret-access-key
R2_BUCKET_NAME=your-r2-bucket-name
R2_PUBLIC_URL=https://your-r2-public-domain

# Redis / BullMQ (overridden automatically inside docker-compose.yml)
REDIS_URL=redis://localhost:6379
REDIS_HOST=localhost
REDIS_PORT=6379

# Google OAuth (optional)
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_CALLBACK_URL=http://localhost:8000/api/v1/auth/google/callback
```

### Video Worker (`video-worker/.env`)

```env
NODE_ENV=production
MONGODB_URI=mongodb://localhost:27017
MONGODB_DB_NAME=youtube

# Redis / BullMQ (overridden automatically inside docker-compose.yml)
REDIS_URL=redis://localhost:6379
REDIS_HOST=localhost
REDIS_PORT=6379

# Cloudflare R2 Object Storage
R2_ACCOUNT_ID=your-cloudflare-account-id
R2_ACCESS_KEY_ID=your-r2-access-key-id
R2_SECRET_ACCESS_KEY=your-r2-secret-access-key
R2_BUCKET_NAME=your-r2-bucket-name
R2_PUBLIC_URL=https://your-r2-public-domain
```

## Third-Party Service Notes

- **Cloudflare R2:** Enable public/CDN access (`R2_PUBLIC_URL` / `VITE_CDN_URL`) and configure bucket CORS to allow `PUT` and `GET` from your frontend origin with `Content-Type` allowed.
- **MongoDB:** Backend connects to `${MONGODB_URI}/youtube`; `video-worker` defaults `MONGODB_DB_NAME` to `youtube` if the URI omits a path database.
- **Google OAuth (optional):** Register `<backend-origin>/api/v1/auth/google/callback` as an authorized redirect URI in Google Cloud Console.
- **Reverse Proxy & Cookies:** `backend/src/app.js` sets `app.set("trust proxy", 2)` for Cloudflare + Nginx deployments and configures `httpOnly` cookies (`secure: true, sameSite: "none"` in HTTPS/production; `secure: false, sameSite: "lax"` on HTTP localhost).
