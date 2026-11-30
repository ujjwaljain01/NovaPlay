# 🎥 NovaPlay

> NovaPlay is a full-stack video creator and social media platform for independent creators and communities. It pairs video publishing and playback with tweet-style posts, threaded comments, channel profiles, playlists, watch history, search, and creator analytics — powered by React, TypeScript, Vite, Node.js, Express, MongoDB, and Cloudflare R2.

## Table of Contents

- [Core Features](#core-features)
- [Tech Stack](#tech-stack)
- [Architecture & Folder Structure](#architecture--folder-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Third-Party Service Setup](#third-party-service-setup)
- [License & Contact](#license--contact)

## Core Features

### Authentication & User Management

- Username/email and password login with JWT-based sessions (`accessToken` + `refreshToken` HTTP-only cookies)
- Google OAuth 2.0 sign-in via Passport
- 3-step registration flow with avatar and optional cover image uploads
- Account profile editing (`/profile`), password settings (`/settings`), and current-user session hydration

### Creator Channels & Video Management

- Pre-signed direct-to-R2 video and thumbnail uploads via the Create modal
- Custom Vidstack video player with 10-second active playback tracking for view counts and watch history
- Public channel profiles (`/channel/:username`) with Videos, Tweets, and Playlists tabs
- Video publish/unpublish toggling and watch history (`/history`)

### Social, Discovery & Libraries

- Tweet-style short posts in the home feed and dedicated tweet detail threads (`/tweets/:tweetId`)
- Threaded 1-level comment replies with `@username` mention links, `(edited)` badges, and optimistic likes
- Likes across videos, tweets, and comments, plus a Liked Videos library (`/liked`)
- Subscriptions feed (`/subscriptions`) and channel subscribe/unsubscribe toggles
- Playlist creation, editing, deletion, and video management (`/playlists`, `/playlists/:playlistId`)
- Global search (`/search`) across videos, tweets, channels, and playlists with type and date filters

### Dashboard & Themes

- Creator dashboard (`/studio`) with channel summary metrics and video publish controls
- Built-in Light, Dark, and Night themes powered by CSS custom properties

## Tech Stack

- **Frontend**
    - React 19 + TypeScript
    - Vite (with React Compiler)
    - React Router DOM 7
    - TanStack Query
    - Zustand
    - Tailwind CSS v4 + shadcn/ui (`@base-ui/react`)
    - React Hook Form + Zod
    - Vidstack (`@vidstack/react`)
    - Axios, Motion, Sonner, Recharts, date-fns, Phosphor & Lucide Icons

- **Backend**
    - Node.js (ESM) + Express 5
    - MongoDB with Mongoose & `mongoose-aggregate-paginate-v2`
    - JSON Web Tokens (`jsonwebtoken`) & `bcrypt`
    - Passport + `passport-google-oauth20`
    - Cloudflare R2 via AWS SDK v3 (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`)
    - Multer, `fluent-ffmpeg` / `@ffprobe-installer/ffprobe`

- **Tooling**
    - npm, nodemon, ESLint, Prettier, Vite, TypeScript

## Architecture & Folder Structure

NovaPlay is separated into two applications:

- `backend/` — Express REST API server
- `frontend/` — React SPA built with Vite

Directory layout:

```text
NovaPlay/
├── backend/
│   ├── src/
│   │   ├── app.js              # Express app, CORS, middleware, route mounts, error handler
│   │   ├── index.js            # Server entrypoint and MongoDB bootstrap
│   │   ├── constants.js        # Database name constant
│   │   ├── config/             # Passport Google OAuth strategy
│   │   ├── db/                 # MongoDB connection logic
│   │   ├── controllers/        # Route handlers and aggregation pipelines
│   │   ├── models/             # Mongoose schemas (User, Video, Tweet, Comment, Like, Playlist, Subscription)
│   │   ├── routes/             # Express routers under /api/v1/*
│   │   ├── middlewares/        # JWT auth (required + optional) and Multer helpers
│   │   └── utils/              # ApiError, ApiResponse, asyncHandler, R2 pre-signed URL helpers
│   ├── package.json
│   ├── .env.example
│   └── public/
├── frontend/
│   ├── src/
│   │   ├── main.tsx            # App bootstrap
│   │   ├── App.tsx             # Root providers & auth hydration
│   │   ├── routes/             # Data router config, route paths, auth/guest guards
│   │   ├── layouts/            # AppLayout shell (Navbar + Sidebar)
│   │   ├── pages/              # Route page components (Home, Watch, TweetWatch, Channel, Search, Library, Dashboard, Settings, Auth)
│   │   ├── features/           # Feature slices (auth, channel, comments, dashboard, history, home, liked, playlist, search, subscriptions, tweets, videos)
│   │   ├── components/         # Shared UI primitives, navigation, forms, and common states
│   │   ├── api/                # Axios client, endpoint map, and refresh-token interceptors
│   │   ├── providers/          # ThemeProvider, QueryProvider, AppProviders
│   │   ├── store/              # Zustand UI stores (sidebar, theme, feed filters)
│   │   └── styles/             # Tailwind v4 setup and theme CSS variables
│   ├── package.json
│   └── .env
└── Readme.md
```

### Data Flow

1. The frontend sends API requests via `apiClient` (`axios` with `withCredentials: true`) to `/api/v1/*` and validates responses with Zod schemas and TanStack Query hooks.
2. Auth state is hydrated on app mount via `/api/v1/users/current-user` into Zustand, with automatic 401 token refresh via `/api/v1/users/refresh-token`.
3. For media uploads, the client requests a pre-signed PUT URL from `POST /api/v1/users/get-upload-url`, uploads the binary directly to Cloudflare R2, and submits the resulting `publicUrl` and `publicId` to the backend.
4. Backend controllers interact with MongoDB via Mongoose models and aggregation pipelines, returning structured `ApiResponse` JSON payloads.

## Getting Started

### Backend Setup

```bash
cd backend
npm install
cp .env.example .env
```

Fill in `backend/.env` (including MongoDB, JWT secrets, Cloudflare R2, and optional Google OAuth variables), then start the server:

```bash
npm run dev
```

### Frontend Setup

```bash
cd frontend
npm install
```

Ensure `frontend/.env` points `VITE_API_BASE_URL` to your running backend `/api/v1` URL, then start the client:

```bash
npm run dev
```

### Local Development Defaults

- Backend default port: `process.env.PORT` or `5000` (set `PORT=8000` in `backend/.env` to match the current `frontend/.env` default of `http://localhost:8000/api/v1`, or update `VITE_API_BASE_URL` to match your backend port)
- Frontend Vite dev server: `http://localhost:5173`
- API base URL: `http://localhost:8000/api/v1` (configured in `frontend/.env`)

## Environment Variables

### Backend (`backend/.env`)

```env
PORT=8000
CORS_ORIGIN=http://localhost:5173
CLIENT_URL=http://localhost:5173
MONGODB_URI=mongodb://localhost:27017

ACCESS_TOKEN_SECRET=your-access-token-secret
ACCESS_TOKEN_EXPIRY=15m
REFRESH_TOKEN_SECRET=your-refresh-token-secret
REFRESH_TOKEN_EXPIRY=7d

# Cloudflare R2 (pre-signed media uploads)
CLOUDFLARE_ACCOUNT_ID=your-cloudflare-account-id
R2_ACCESS_KEY_ID=your-r2-access-key-id
R2_SECRET_ACCESS_KEY=your-r2-secret-access-key
R2_BUCKET_NAME=your-r2-bucket-name
R2_PUBLIC_URL=https://your-r2-public-domain

# Google OAuth (optional, required for /api/v1/auth/google)
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_CALLBACK_URL=http://localhost:8000/api/v1/auth/google/callback
```

> Note: `backend/.env.example` currently contains a minimal template (`PORT`, `CORS_ORIGIN`, `MONGODB_URI`, JWT keys, and a legacy `CLOUDINARY_URL` field). Add the Cloudflare R2 and Google OAuth variables above to `backend/.env` when running locally.

### Frontend (`frontend/.env`)

```env
VITE_API_BASE_URL=http://localhost:8000/api/v1
```

## Third-Party Service Setup

### Cloudflare R2

NovaPlay uses Cloudflare R2 (via S3-compatible pre-signed URLs) to store uploaded videos, thumbnails, avatars, and cover images under:

- `user/avatars/`
- `user/coverImages/`
- `videos/raw/`
- `videos/thumbnails/`

1. Create an R2 bucket in your Cloudflare dashboard and enable public access (custom domain or `r2.dev` subdomain) for `R2_PUBLIC_URL`.
2. Configure a CORS policy on the bucket allowing `PUT` and `GET` requests from your frontend origin (`http://localhost:5173` in development) with `Content-Type` allowed.
3. Generate an R2 API token with Object Read & Write permissions and set `CLOUDFLARE_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, and `R2_PUBLIC_URL` in `backend/.env`.

### MongoDB

The backend connects to `${MONGODB_URI}/youtube` (`DB_NAME = "youtube"`).

- For local development, run MongoDB locally and set `MONGODB_URI=mongodb://localhost:27017`.
- For hosted deployments, use MongoDB Atlas and set `MONGODB_URI` to your cluster connection string (without a trailing database name).

### Google OAuth (Optional)

To enable **Continue with Google**:

1. Create an OAuth 2.0 Client ID in Google Cloud Console.
2. Add `<backend-origin>/api/v1/auth/google/callback` as an authorized redirect URI.
3. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`, and `CLIENT_URL` in `backend/.env`.

### CORS and Cookies

- Set `CORS_ORIGIN` and `CLIENT_URL` in `backend/.env` to your frontend URL (such as `http://localhost:5173`).
- The backend issues `httpOnly`, `secure` `accessToken` and `refreshToken` cookies; the frontend Axios client sends `withCredentials: true` on requests.

## License & Contact

This repository does not currently include a `LICENSE` file. If you want to open-source NovaPlay, add a license such as MIT or GPL.

Questions or feedback? Reach out through the repository owner profile or add an issue in this repository.
