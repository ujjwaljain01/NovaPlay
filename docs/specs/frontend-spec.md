> **Last Updated:** 2026-12-14 09:11 UTC  
> **Synced With Commit:** `4751d15` (`vps-worker` branch + uncommitted working-tree changes)  
> **Scope:** Frontend SPA architecture, routing, state management, authentication, CMAF upload pipeline, instant-play/HLS player behavior, Creator Studio, and service interconnection contracts.

# NovaPlay Frontend Specification

## 1. Application Structure & Tech Stack

The frontend (`frontend/`) is a client-rendered Single Page Application (SPA) built with React, TypeScript, and Vite, deployed on Vercel with SPA fallback rewrites in [`vercel.json`](../../frontend/vercel.json).

### Core Stack (`frontend/package.json`)
- **UI & Compiler:** React `^19.2.7`, TypeScript `~6.0.2`, Vite `^8.1.1` with `@vitejs/plugin-react`, `@rolldown/plugin-babel`, and `babel-plugin-react-compiler`.
- **Routing:** `react-router-dom ^7.18.1` (`createBrowserRouter` + lazy route loaders).
- **Server State & Validation:** `@tanstack/react-query ^5.101.2`, `axios ^1.18.1`, `zod ^4.4.3`, `react-hook-form ^7.80.0`, `@hookform/resolvers ^5.4.0`.
- **Client State & Styling:** `zustand ^5.0.14`, `next-themes ^0.4.6`, Tailwind CSS v4 (`@tailwindcss/vite ^4.3.2`), shadcn/ui (`base-nova` on `@base-ui/react ^1.6.0`), `motion ^12.42.2`, `sonner ^2.0.7`, `@phosphor-icons/react ^2.1.10`.
- **Media & Charts:** `@vidstack/react ^1.15.6`, `hls.js ^1.7.5`, `recharts ^3.8.0`, `date-fns ^4.4.0`.
- **Path Alias:** `@/*` → `./src/*` ([`vite.config.ts`](../../frontend/vite.config.ts)).

### Directory Layout (`frontend/src/`)
- `main.tsx` / `App.tsx` — Mounts `AppProviders` (`ThemeProvider` → `QueryProvider` → `AppContent` + `Toaster`), runs `useInitializeAuth()`, and renders `AppRouter`.
- `api/` — Shared Axios client (`axios.ts`), endpoint constants (`endpoints.ts`), barrel exports (`index.ts`), and request/response interceptors (`interceptors/auth.interceptor.ts`, `interceptors/error.interceptor.ts`).
- `providers/` — `AppProviders.tsx`, `ThemeProvider.tsx`, `QueryProvider.tsx`.
- `routes/` — `AppRouter.tsx`, `route-paths.ts`, `route-config.tsx`, `route-prefetch.ts`, `ProtectedRoute.tsx`, `GuestRoute.tsx`, `ScrollManager.tsx`.
- `layouts/` — `AppLayout.tsx` (Navbar + Sidebar + `<Outlet />`).
- `features/` — Feature-sliced modules (`auth`, `channel`, `comments`, `create`, `explore`, `feedback`, `help`, `history`, `home`, `liked`, `playlist`, `search`, `settings`, `studio`, `subscriptions`, `tweets`, `videos`).
- `components/` — Shared UI primitives (`ui/`), navigation (`navigation/`), auth forms (`components/auth/`), common states (`EmptyState`, `ErrorBoundary`, `LogoLoader`, `QueryErrorState`, `DraftStatusBanner`), and media pickers.
- `store/` — Pure UI Zustand stores (`sidebar.store.ts`, `feed-filter.store.ts`, `playback-settings.store.ts`, `feedback-modal.store.ts`).
- `lib/` — `cdn.ts`, `mp4-validation.ts`, `cmaf-upload.ts`, `r2-upload.ts`, `utils.ts`, formatters, and network helpers.
- `styles/` — `globals.css`, `themes.css`, `components.css`, `utilities.css`.

---

## 2. Routing & Access Control

Routes are declared in [`route-paths.ts`](../../frontend/src/routes/route-paths.ts) and wired with `React.lazy` / data-router `lazy` loaders in [`route-config.tsx`](../../frontend/src/routes/route-config.tsx).

### Route Matrix

| Access Guard | Path | Page / Behavior |
|---|---|---|
| Public (`AppLayout`) | `/` | `HomePage` (alternating video & tweet sections with feed filter chips) |
| Public (`AppLayout`) | `/videos` | `VideosPage` |
| Public (`AppLayout`) | `/tweets` | `TweetsPage` |
| Public (`AppLayout`) | `/subscriptions` | `SubscriptionsPage` |
| Public (`AppLayout`) | `/watch/:videoId` | `WatchPage` (Vidstack player, telemetry, comments, recommendations) |
| Public (`AppLayout`) | `/tweets/:tweetId` | `TweetWatchPage` |
| Public (`AppLayout`) | `/channel/:username`, `/:handle` | `ChannelPage` (Videos, Tweets, Playlists tabs) |
| Public (`AppLayout`) | `/explore/:category` | `ExplorePage` (`trending`, `gaming`, `sports`, `music`, `news`) |
| Public (`AppLayout`) | `/search` | `SearchPage` (`?q=&type=&date=&page=&tag=`) |
| Public (`AppLayout`) | `/settings` | `SettingsPage` |
| Public (`AppLayout`) | `/help` | `HelpPage` |
| Protected (`ProtectedRoute > AppLayout`) | `/create` | Redirects to `/create/video` |
| Protected (`ProtectedRoute > AppLayout`) | `/create/video` | `CreatePage` (`mode="video"`) |
| Protected (`ProtectedRoute > AppLayout`) | `/create/tweet` | `CreatePage` (`mode="tweet"`) |
| Protected (`ProtectedRoute > AppLayout`) | `/history` | `HistoryPage` |
| Protected (`ProtectedRoute > AppLayout`) | `/playlists`, `/playlists/:playlistId` | `PlaylistsPage`, `PlaylistDetailPage` |
| Protected (`ProtectedRoute > AppLayout`) | `/playlists/watch-later`, `/playlist/watch-later` | `WatchLaterPage` |
| Protected (`ProtectedRoute > AppLayout`) | `/liked`, `/playlist/liked` | `LikedPage` |
| Protected (`ProtectedRoute > AppLayout`) | `/studio` | `StudioPage` (`?tab=videos\|tweets`) |
| Protected (`ProtectedRoute > AppLayout`) | `/studio/:videoId/edit` | `StudioVideoEditPage` |
| Protected (`ProtectedRoute > AppLayout`) | `/manage-account` | `ManageAccountPage` |
| Guest (`GuestRoute`) | `/login`, `/register` | `Login`, `Register` (authenticated users redirect to `/studio`) |
| Fallback | `*` | `NotFound` |

### Vercel SPA Rewrites (`frontend/vercel.json`)
All non-API paths matching `/((?!api/).*)` rewrite to `/index.html`, preserving direct deep links and browser reloads while allowing `/api/*` paths to pass through.

---

## 3. State Management

### Server State (TanStack Query)
Configured in [`QueryProvider.tsx`](../../frontend/src/providers/QueryProvider.tsx):
- **Queries:** `retry: 1`, `refetchOnWindowFocus: false`, `refetchOnReconnect: true`, default `staleTime: 5 minutes`.
- **Mutations:** `retry: 1`, `networkMode: 'always'` (pre-checked by `assertOnlineForMutation()` via `networkStatusController`).
- **Response Parsing:** Feature APIs call `apiClient` (`withCredentials: true`, `timeout: 15000`), unwrap `response.data.data` (`ApiResponse<T>`), and validate payloads with Zod schemas (e.g., `EnrichedVideoSchema`, `StudioVideoListSchema`, `StudioAnalyticsSchema`).
- **Active Polling:**
  - `useVideo(videoId)` polls every `5000ms` while `video.status === 'PROCESSING'`.
  - `useMyVideos()` polls every `5000ms` while any returned studio video has `status === 'PROCESSING'`.

### Client State (Zustand & `next-themes`)
- **`useAuthStore`** (`features/auth/auth.store.ts`, non-persisted): `{ user, isAuthenticated, isLoading, setLoading, setUser, login, logout }`. Hydrated on mount via `useInitializeAuth()`.
- **`useSidebarStore`** (`store/sidebar.store.ts`, persisted key `'novaplay-sidebar'`): persists `collapsed` only (`partialize`); keeps `mobileOpen` and `watchOverlayOpen` transient.
- **`usePlaybackSettingsStore`** (`store/playback-settings.store.ts`, persisted key `'novaplay-playback-settings'`): persists `autoplay` (`boolean`, default `true`) and syncs from `user.preferences.autoplay` on auth hydration.
- **`useFeedFilterStore`** (`store/feed-filter.store.ts`, non-persisted): `{ selected: FeedFilterId }` (`'all'`, `'recently_uploaded'`, `'new_to_you'`, `'watched'`, or `'topic-*'`).
- **`useFeedbackModalStore`** (`store/feedback-modal.store.ts`, non-persisted): controls global feedback dialog open state.
- **Theming (`ThemeProvider.tsx` & `hooks/use-theme.ts`):** Managed via `next-themes` with `attribute={['data-theme', 'class']}`, `storageKey: 'NovaPlay-theme'`, `defaultTheme: 'system'`, and supported themes `['light', 'dark', 'night']` backed by CSS custom properties in `styles/themes.css`.

---

## 4. Authentication Flow

1. **Session Hydration:** On app mount, `useInitializeAuth()` invokes `useCurrentUser()` (`GET /api/v1/users/current-user`). On success, it calls `authStore.login(user)` and applies `user.preferences.autoplay` to `usePlaybackSettingsStore`; on failure, it calls `authStore.logout()`.
2. **Email/Username Login:** `LoginForm` submits credentials to `POST /api/v1/users/login`. Backend sets HTTP-only `accessToken` and `refreshToken` cookies.
3. **Registration:** `RegisterForm` sends `{ fullName, username, email, password }` to `POST /api/v1/users/register` (avatar and cover image are optional and edited later via `/manage-account` using R2 upload + `PATCH /users/avatar` / `PATCH /users/coverImage`).
4. **Google OAuth:** Clicking Continue with Google navigates directly to `${VITE_API_BASE_URL}/auth/google`. After Google authentication, the backend sets session cookies and redirects to `CLIENT_URL/`.
5. **Automatic 401 Refresh (`authErrorInterceptor`):** When any non-`/users/refresh-token` request fails with `401` and has not been retried (`_retry`), the interceptor deduplicates a single `POST /api/v1/users/refresh-token` call (`refreshPromise`), retries the original request once cookies are refreshed, or clears local auth state (`authStore.logout()` + `clearPersistedAuthStorage()`) on refresh failure.

---

## 5. Video Upload Flow (Presigned R2 + Instant-Play CMAF Pipeline)

Video creation is hosted at `/create/video` (`CreatePage` → `VideoUploadSection` → `useVideoUpload` → `uploadVideoWithCmafPipeline` in [`cmaf-upload.ts`](../../frontend/src/lib/cmaf-upload.ts)).

### Step-by-Step Client Flow
1. **Form & Draft State (`VideoUploadSection.tsx`, `video-upload.schema.ts`):**
   - Persists text/visibility drafts (`title`, `description`, `isPublished`) in local storage via `usePersistedDraft`.
   - Validates `title` (`1..120` chars), `description` (`1..5000` chars), `thumbnail` (`image/jpeg|jpg|png|webp`, max `5 MB`), and `videoFile` (`video/mp4` or `.mp4`, `1 byte..500 MB`).
2. **12-Byte Client MP4 Magic-Byte Check (`mp4-validation.ts`):**
   - Before requesting any presigned URL, `validateMp4Header(file)` slices bytes `0..11` (`file.slice(0, 12)`) and verifies `boxSize >= 12`, bytes `4..7 === "ftyp"`, and printable non-QuickTime (`!== "qt  "`) major brand in bytes `8..11`.
   - `useVideoUpload` also extracts local `durationSec` using a detached `<video preload="metadata">` element.
3. **Presigned URL Allocation (`POST /api/v1/videos/upload-url`):**
   - Sends `{ fileName, fileType: "video/mp4", fileSize, title, description, isPublished, durationSec }`.
   - Backend creates an `UPLOADING` `Video` document and returns `{ videoId, s3Key, r2Key, uploadUrl }` targeting `raw/{videoId}/original.mp4` (15-minute presigned PUT TTL).
4. **Parallel Direct-to-R2 Uploads:**
   - **Raw MP4:** `uploadBinaryWithXhr` sends `PUT <uploadUrl>` directly to R2 with `Content-Type: video/mp4` (`timeoutMs: 300_000`) and reports byte progress.
   - **Thumbnail:** `uploadMediaFileToR2` (`r2-upload.ts`) requests `POST /api/v1/users/get-upload-url` (`uploadType: "thumbnail"`), uploads directly via `PUT` with up to 2 exponential-backoff retries (refreshing expired 403 presigns), and automatically falls back to `POST /api/v1/users/upload-fallback` (multipart backend proxy) if direct R2 PUT fails.
5. **Upload Completion & Queue Enqueue (`POST /api/v1/videos/:videoId/upload-complete`):**
   - Sends `{ s3Key, title, description, thumbnailKey: thumbnailUploaded.publicId, isPublished, sizeBytes, durationSec }`.
   - Backend validates the first 4 KB magic bytes from R2, marks `status: "PROCESSING"` and `source.isWebPlayable: true`, enqueues BullMQ job `{ videoId, s3Key }`, and returns `202` with `{ video, rawUrl, status, jobId }`.
6. **UI Feedback (`UploadStatusPanel.tsx`):**
   - Transitions through `idle` → `uploading` (combined byte progress bar + Cancel Upload) → `publishing` (`Validating MP4 & queuing adaptive transcode...`) → `success` (non-blocking toast + instant watch link `/watch/${uploadedVideo._id}`) or `error`.

---

## 6. Video Player Behavior & Lifecycle States

Playback on `/watch/:videoId` (`WatchPage.tsx`) is driven by the pure selector `resolveWatchPlaybackState(video, cdnBaseUrl)` in [`watch-playback.ts`](../../frontend/src/features/videos/utils/watch-playback.ts) and rendered by `VideoPlayer.tsx`.

### Playback State Resolution (`resolveWatchPlaybackState`)

| Video `status` | Condition | Returned `mode` | Resolved `src` | WatchPage Behavior |
|---|---|---|---|---|
| `FAILED` | Any | `failed` | `""` | Renders `[data-testid="watch-failed-stage"]` alert with `processing.error` and owner-only **Retry Processing** button (`POST /videos/:videoId/retry`) when `source.s3Key` exists |
| `READY` | `playback.hlsManifestKey` or `hlsUrl` present | `hls` | `resolveCdnUrl(hlsManifestKey)` \|\| `hlsUrl` | Renders `VideoPlayer` with adaptive CMAF/HLS manifest (`master.m3u8`) |
| `READY` | No HLS manifest, legacy `videoFile` present | `legacy` | `videoFile` | Renders `VideoPlayer` with progressive `videoFile` URL |
| `PROCESSING` | `source.isWebPlayable === true` and (`source.s3Key` or `rawUrl`) present | `raw-fallback` | `resolveCdnUrl(source.s3Key)` \|\| `rawUrl` | Renders `VideoPlayer` immediately for progressive MP4 playback + one-time `toast.info` (`Processing adaptive HD versions — playing original video now.`) while `useVideo` polls every 5s |
| `UPLOADING` / `PROCESSING` | Not web-playable or missing `rawSrc` | `processing-placeholder` | `""` | Renders `[data-testid="watch-processing-placeholder"]` with dimmed thumbnail + `LogoLoader` + `processing.progress`% |
| Legacy (`null`/`undefined`) | `hlsManifestKey`/`hlsUrl` or `videoFile` | `hls` or `legacy` | Resolved HLS or `videoFile` | Backward-compatible playback for pre-pipeline documents |

### `VideoPlayer.tsx` (`@vidstack/react` + `hls.js`)
- **HLS Provider Wiring:** `onProviderChange` checks `isHLSProvider(provider)` and assigns `provider.library = Hls` (`hls.js`) for `.m3u8` manifests while allowing native MP4 playback for progressive `raw-fallback` / `legacy` sources.
- **Seamless Raw-to-HLS Cutover:** Keeps `key={video._id}` across `src` transitions (`raw-fallback` → `hls`). When `src` changes while `lastTrackedTimeRef.current > 0.5`, `handleCanPlay` restores `player.currentTime` and resumes playback if `wasPlayingBeforeCutoverRef.current` was true.
- **Gestures, Shortcuts & Controls:** Supports `DefaultVideoLayout` (with 10s rewind/forward `SeekButton`s), custom touch/pointer gestures (`usePlayerGestures` for speed boost HUD and double-tap seek HUD), and keyboard shortcuts (`Space`/`K`, `M`, `F`, `J`/`L`).
- **Playback Telemetry (`useVideoWatchTracker.ts`):** Accumulates active playing time (`onPlaying` starts timer; `onPause`, `onWaiting`, `onSeeking`, `onEnded` flush/pause timer). Once cumulative active playback reaches **`3000ms` (`WATCH_THRESHOLD_MS`)**, fires `PATCH /api/v1/videos/:videoId/increment-views` (updating cached `views`) and, when authenticated, `PATCH /api/v1/users/history`.

---

## 7. Creator Studio & Other UI Features

- **Creator Studio (`/studio`, `StudioPage.tsx`):**
  - `StudioStatsGrid`: displays total videos, views, subscribers, comments, and likes (`GET /api/v1/dashboard/stats`).
  - `StudioAnalyticsSection`: interactive Recharts time-series charts (`views`, `subscribers`, `likes`, `comments`) with range (`7d`, `30d`, `90d`) and granularity (`day`, `week`) controls (`GET /api/v1/dashboard/analytics`).
  - `StudioVideosTable`: lists creator videos (`GET /api/v1/videos/my-videos`), polls every 5s while any video is `PROCESSING`, supports sorting (`Latest`, `Most Viewed`, `Trending`), renders lifecycle badges (`Uploading`, `Processing (X%)` + `Raw MP4 active` note, `Ready`, `Failed` with truncated error), and exposes **Retry** (`POST /api/v1/videos/:videoId/retry`), **Edit** (`/studio/:videoId/edit`), and **Delete** (`DELETE /api/v1/videos/:videoId` with confirmation dialog).
  - `StudioTweetsManager`: manages creator tweets under `?tab=tweets`.
- **Additional Core Surfaces:**
  - Alternating Home Feed (`HomePage`), Explore Categories (`ExplorePage`), Global Search (`SearchPage`), Channel Profiles (`ChannelPage`), Tweet Watch + 1-level Replies with `@mentions` & `(edited)` badges (`TweetWatchPage`), Playlists & Watch Later (`PlaylistsPage`, `PlaylistDetailPage`, `WatchLaterPage`, `SaveToPlaylistModal`), History & Liked Libraries, Account Management (`/manage-account`), Settings (`/settings`), Help FAQ (`/help`), and Feedback Modal (`POST /api/v1/feedback`).

---

## 8. Environment Variables (`frontend/.env`)

| Variable | Required | Usage |
|---|---|---|
| `VITE_API_BASE_URL` | Yes | Base URL for `apiClient` (`src/api/axios.ts`) and Google OAuth redirects (`${VITE_API_BASE_URL}/auth/google`), e.g. `http://localhost:8000/api/v1`. |
| `VITE_CDN_URL` | Recommended | Public R2/CDN origin used by `resolveCdnUrl()` (`src/lib/cdn.ts`) to resolve relative keys (`raw/...`, `hls/...`, `videos/thumbnails/...`). |
| `VITE_R2_PUBLIC_URL` | Optional | Fallback CDN origin read by `getCdnBaseUrl()` when `VITE_CDN_URL` is unset. |

---

## 9. Cross-Service Interconnection Summary

```text
Frontend (React + Vidstack + hls.js)
  ├─ API (Axios, withCredentials) ──▶ Backend Express API (/api/v1/*)
  │     ├─ POST /videos/upload-url         ──▶ Creates UPLOADING doc + presigned PUT (raw/{videoId}/original.mp4)
  │     ├─ POST /users/get-upload-url      ──▶ Presigned PUT for avatar/coverImage/thumbnail
  │     ├─ POST /videos/:id/upload-complete──▶ 4 KB magic-byte check, sets PROCESSING, enqueues BullMQ job
  │     ├─ GET  /videos/:id (+ polling)    ──▶ Resolves rawUrl / hlsUrl / thumbnailUrl from relative keys
  │     └─ POST /videos/:id/retry          ──▶ Re-queues FAILED video when source.s3Key exists
  ├─ Direct Upload (XHR PUT) ───────▶ Cloudflare R2 (raw/{videoId}/original.mp4 & videos/thumbnails/*)
  └─ Media Playback ────────────────▶ Cloudflare R2 / CDN
        ├─ PROCESSING + isWebPlayable ──▶ Progressive MP4 (raw/{videoId}/original.mp4)
        └─ READY                      ──▶ Adaptive CMAF/HLS (hls/{videoId}/master.m3u8 + init_*.mp4 + *.m4s)
```

### Shared Contracts Referenced by Frontend
- **Video Lifecycle States:** `"UPLOADING" | "PROCESSING" | "READY" | "FAILED"` (plus legacy documents with undefined `status`).
- **Storage Key Conventions:** `raw/{videoId}/original.mp4`, `hls/{videoId}/master.m3u8`, `videos/thumbnails/{ts}-{uuid}.{ext}`, `user/avatars/...`, `user/coverImages/...`.
- **Standard API Envelope:** `{ statusCode, success, message, data }` (plus `errors[]` on failure). Exceptions: `POST /users/get-upload-url`, `GET /search`, `GET /healthcheck/`, and `GET /auth/login-failed` return raw JSON without `ApiResponse`.
