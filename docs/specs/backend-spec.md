> **Last Updated:** 2026-12-14 09:11 UTC  
> **Synced With Commit:** `4751d15` (`vps-worker` branch + uncommitted working-tree changes)  
> **Scope:** Backend Express 5 API architecture, auth & middlewares, Mongoose schemas, route groups, MP4 upload completion & validation, BullMQ queue producer, Cloudflare R2 storage, healthcheck, and Docker/proxy configuration.

# NovaPlay Backend Specification

## 1. Architecture & Runtime Entrypoints

The backend (`backend/`) is a Node.js ESM (`"type": "module"`) REST API built with Express `^5.2.1` and Mongoose `^9.4.1`.

### Entrypoints (`backend/src/index.js` & `backend/src/app.js`)
- **Dual Execution (`src/index.js`):**
  - **Local / Container (`!process.env.VERCEL`):** Calls `dotenv.config({ path: "./.env" })`, awaits cached `ensureDBConnected()`, and binds `app.listen(process.env.PORT || 5000)`.
  - **Serverless (`export default handler`):** Reuses a cached `dbPromise` across warm Vercel invocations (resetting on connection error) and delegates `(req, res)` to `app(req, res)`.
- **Database (`src/db/index.js`, `src/constants.js`):** Connects via `mongoose.connect(`${process.env.MONGODB_URI}/${DB_NAME}`)` where `DB_NAME = "youtube"`.
- **Express Pipeline (`src/app.js`):**
  - `cors({ origin: process.env.CORS_ORIGIN, credentials: true })`
  - `express.json({ limit: "16kb" })`, `express.urlencoded({ extended: true, limit: "16kb" })`
  - `express.static("public")`, `cookieParser()`, `passport.initialize()`
  - `app.set("trust proxy", 2)` (trusts Cloudflare + Nginx proxy hops for secure cookie handling and client IP resolution)
  - Global error middleware serializing `ApiError` / `MulterError` (`400`) / generic `500` via `{ ...new ApiResponse(statusCode, null, message), errors }`.

---

## 2. Authentication, Cookies & Middlewares

### Middlewares
- **`verifyJWT` (`middlewares/auth.middleware.js`):** Reads `req.cookies?.accessToken` first, falling back to `Authorization: Bearer <token>`. Verifies using `ACCESS_TOKEN_SECRET`, loads `User.findById(decoded._id).select("-password -refreshToken")`, and throws `401` on missing/invalid/expired tokens.
- **`optionalVerifyJWT`:** Same token extraction; sets `req.user = user || null` and never throws on absent/invalid tokens.
- **Multer (`middlewares/multer.middleware.js`):** Disk storage under `public/temp` (`500 MB` limit) and `memoryUpload` (`4 MB` default). Conditional wrappers `optionalSingleImageUpload(field)` and `optionalVideoAssetsUpload()` run Multer only when `req.is("multipart/form-data")`, letting JSON R2 payloads pass untouched.

### Session Cookies (`getCookieOptions` in `controllers/user.controller.js`)
- `isHttpsClient` is true when `NODE_ENV === "production"` or `CLIENT_URL`/`CORS_ORIGIN` starts with `"https://"`.
- Cookie attributes: `{ httpOnly: true, secure: Boolean(isHttpsClient), sameSite: isHttpsClient ? "none" : "lax", path: "/" }`.

### Google OAuth 2.0 (`config/passport.js`, `routes/auth.route.js`, `services/userOnboarding.service.js`)
- Configures `GoogleStrategy` with `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL || "/api/v1/auth/google/callback"`, and `passReqToCallback: false`.
- `findOrLinkGoogleUser` matches strictly by normalized email, enforces verified Google email when linking an existing account, creates a system `"Watch Later"` playlist for new users, and `googleAuthCallback` issues `accessToken` + `refreshToken` cookies before redirecting to `CLIENT_URL`.

---

## 3. Database Models (`backend/src/models/`)

| Model | Collection | Key Fields & Constraints | Indexes |
|---|---|---|---|
| `User` | `users` | `username` (unique, lowercase), `email` (unique, lowercase), `fullName`, `avatar`, `coverImage`, `avatarPublicId`, `coverImagePublicId`, `password` (bcrypt pre-save), `googleId` (unique sparse), `refreshToken`, `watchHistory: [ObjectId]`, `preferences: { autoplay: Boolean }` | Text `(username, fullName)`, `{ createdAt: -1 }` |
| `Video` | `videos` | Legacy fields (`videoFile`, `videoPublicId`, `thumbnail`, `thumbnailPublicId`, `duration`), `owner`, `title`, `description`, `views`, `isPublished`, `hashtags: [String]`, `status` (`"UPLOADING" \| "PROCESSING" \| "READY" \| "FAILED"`), `source` (`s3Key`, `mimeType`, `sizeBytes`, `durationSec`, `width`, `height`, `isWebPlayable`), `playback` (`hlsManifestKey`, `thumbnailKey`, `availableResolutions`, `packaging: "CMAF"`), `processing` (`jobId`, `progress`, `error`, `startedAt`, `completedAt`) | Text `(title, description)`, `{ isPublished: 1, createdAt: -1 }`, `{ hashtags: 1, isPublished: 1, createdAt: -1 }`; plugin `mongoose-aggregate-paginate-v2` |
| `Tweet` | `tweets` | `owner`, `content` (<= 320 visual chars), `hashtags: [String]` | `{ owner: 1, createdAt: -1 }`, text `(content)` |
| `Comment` | `comments` | `content` (<= 320), `targetId`, `targetType` (`"Video" \| "Comment" \| "Tweet"`), `owner`, `parentCommentId` | `{ targetId: 1, parentCommentId: 1, createdAt: -1 }` |
| `Like` | `likes` | `likedBy`, `targetType` (`"Video" \| "Comment" \| "Tweet"`), `targetId` | Unique `{ targetType, targetId, likedBy }` |
| `Playlist` | `playlists` | `name`, `description`, `videos: [ObjectId]`, `owner`, `visibility` (`"public" \| "private"`), `isSystem`, `systemType` (`"watch_later" \| null`) | Unique `{ name, owner }`, partial unique `{ owner, systemType }`, `{ owner, visibility, isSystem, updatedAt: -1 }` |
| `Subscription` | `subscriptions` | `subscriber`, `channel` | `{ channel: 1 }`, unique `{ subscriber, channel }` |
| `ChannelDailyMetric` | `channeldailymetrics` | `owner`, `date`, `views` | Unique `{ owner: 1, date: 1 }` |
| `Feedback` | `feedbacks` | `user`, `category` (`"bug" \| "feature" \| "general"`), `message` (<= 2000), `pageUrl`, `status` (`"open" \| "reviewed" \| "resolved"`) | Default timestamps |

### `Video` Relative-Key & Backward-Compatibility Rules
- `source.s3Key`, `playback.hlsManifestKey`, and `playback.thumbnailKey` enforce `!/^https?:\/\//i` via `relativeKeyValidator` so full CDN URLs are never persisted in MongoDB.
- Legacy fields (`videoFile`, `thumbnail`, `duration`) are conditionally required only when `!this.status` or (`this.status === "READY"` and the corresponding new `source`/`playback` fields are absent).
- `attachResolvedVideoUrls` (`utils/videoMedia.js`) computes transient `hlsUrl`, `rawUrl`, and `thumbnailUrl` / `thumbnail` on read using `R2_PUBLIC_URL`.

---

## 4. API Route Groups (`/api/v1/*`)

| Mount Prefix | Router File | Key Endpoints & Auth |
|---|---|---|
| `/api/v1/users` | `user.routes.js` | `POST /register`, `POST /login`, `POST /refresh-token`, `POST /logout` (`optionalVerifyJWT`), `POST /change-password` (`verifyJWT`), `GET /current-user` (`verifyJWT`), `PATCH /update-account` (`verifyJWT`), `PATCH /preferences` (`verifyJWT`), `PATCH /avatar` & `PATCH /coverImage` (`verifyJWT` + optional Multer), `GET /c/:username` (`optionalVerifyJWT`), `GET /c/:username/videos`, `GET/PATCH /history` (`verifyJWT`), `POST /get-upload-url` (`verifyJWT`), `POST /upload-fallback` (`verifyJWT` + Multer single `"file"`) |
| `/api/v1/auth` | `auth.route.js` | `GET /google`, `GET /google/callback`, `GET /login-failed` |
| `/api/v1/videos` | `video.routes.js` | `GET /` (`optionalVerifyJWT`, feed filters `all \| recently_uploaded \| new_to_you \| watched`), `POST /` (`verifyJWT`, legacy `publishVideo`), `POST /upload-url` (`verifyJWT`), `GET /my-videos` (`verifyJWT`), `POST /:videoId/upload-complete` & alias `POST /:videoId/enqueue` (`verifyJWT`), `GET /:videoId/status` (`verifyJWT`), `POST /:videoId/retry` (`verifyJWT`), `GET /:videoId` (`optionalVerifyJWT`), `PATCH /:videoId` (`verifyJWT`), `DELETE /:videoId` (`verifyJWT`), `PATCH /:videoId/details` (`verifyJWT`), `PATCH /:videoId/assets` (`verifyJWT`), `PATCH /:videoId/toggle-publish` (`verifyJWT`), `PATCH /:videoId/increment-views` (public, also upserts `ChannelDailyMetric`) |
| `/api/v1/tweets` | `tweet.routes.js` | `GET/POST /`, `GET /user/:userId`, `GET/PATCH/DELETE /:tweetId` |
| `/api/v1/comments` | `comment.routes.js` | `GET` (`optionalVerifyJWT`) / `POST` (`verifyJWT`) `/:targetId`, `PATCH/DELETE /:commentId`, `GET /:commentId/replies` (`verifyJWT`) |
| `/api/v1/likes` | `like.routes.js` | All `verifyJWT`: `POST /toggle/v/:videoId`, `/toggle/c/:commentId`, `/toggle/t/:tweetId`, `GET /videos` |
| `/api/v1/playlist`, `/api/v1/playlists` | `playlist.routes.js` | `GET /channel/:userId` (`optionalVerifyJWT`); `verifyJWT` for `POST /`, `GET /watch-later`, `GET/PATCH/DELETE /:playlistId`, `PATCH /:playlistId/reorder`, `PATCH /add\|remove/:videoId/:playlistId`, `GET /user/:userId` |
| `/api/v1/subscriptions` | `subscription.routes.js` | All `verifyJWT`: `GET /channels`, `GET /feed`, `GET/POST /c/:channelId`, `GET /u/:channelId` |
| `/api/v1/dashboard` | `dashboard.routes.js` | All `verifyJWT`: `GET /stats`, `GET /analytics` (`?range=7d\|30d\|90d&granularity=day\|week`), `GET /videos` |
| `/api/v1/explore` | `explore.routes.js` | `GET /:category` (`optionalVerifyJWT`, categories `trending \| gaming \| sports \| music \| news`, `type=all\|videos\|tweets`) |
| `/api/v1/search` | `search.route.js` | `GET /` (`optionalVerifyJWT`, raw JSON `{ success, data: { results, page, hasNextPage, totalResults } }`) |
| `/api/v1/feedback` | `feedback.routes.js` | `POST /` (`optionalVerifyJWT`) |
| `/api/v1/healthcheck` | `healthcheck.routes.js` | `GET /` (raw JSON `{ status, upTime, timestamp, checks: { database } }`, `200` when Mongoose `readyState === 1` else `503`) |

---

## 5. Upload Completion, Magic-Byte Validation & Video Lifecycle

### Video Status State Machine
- **`UPLOADING`**: Draft created by `POST /api/v1/videos/upload-url`; `source.s3Key = "raw/{videoId}/original.mp4"`, `source.isWebPlayable = false`. Hidden from non-owners in `getVideoById` (`404`) and excluded from all public feeds via `PUBLIC_VIDEO_STATUS_FILTER` (`$nin: ["UPLOADING", "PROCESSING", "FAILED", ...]`).
- **`PROCESSING`**: Transitioned by `POST /api/v1/videos/:videoId/upload-complete` (or its `/:videoId/enqueue` alias) and `POST /api/v1/videos/:videoId/retry`. Sets `source.isWebPlayable = true`, `processing.jobId`, `processing.progress = 0`, and returns HTTP `202` with `{ video, rawUrl, rawHeaders: { "Content-Type": "video/mp4", "X-Content-Type-Options": "nosniff" }, videoId, s3Key, status, jobId }`.
- **`READY`**: Set by `video-worker` once CMAF HLS transcoding & upload succeed. Sets `playback.hlsManifestKey = "hls/{videoId}/master.m3u8"`, `playback.availableResolutions`, and `processing.progress = 100`.
- **`FAILED`**: Set by backend if 4 KB magic-byte validation fails (immediately deletes invalid R2 object and returns `400`), or by `video-worker` on `UnrecoverableError` / exhausted retries. Owner can retry via `POST /api/v1/videos/:videoId/retry` (`400` if status is not `FAILED` or `source.s3Key` is missing).

### Server-Side Magic-Byte Check (`utils/r2.js`, `controllers/video.controller.js`)
1. Validates `s3Key` starts with `raw/${videoId}/` and matches `video.source.s3Key`.
2. Calls `fetchR2ObjectRange(s3Key, "bytes=0-4095")` via S3 `GetObjectCommand` (`Range` header).
3. Runs `fileTypeFromBuffer(headerBytes)` (`file-type ^22.3.0`) and requires `detected.mime === "video/mp4"`.
4. On mismatch/empty file: deletes the R2 object (`deleteFromR2`), persists `status: "FAILED"`, `source.isWebPlayable: false`, and throws `ApiError(400, ...)`.

### Deletion Cleanup (`DELETE /api/v1/videos/:videoId`)
Deletes the `Video` document, removes `videoPublicId` & `source.s3Key`, `thumbnailPublicId` & `playback.thumbnailKey`, recursively deletes prefix `hls/{videoId}/` (`ListObjectsV2Command` + `DeleteObjectsCommand`), and pulls `videoId` from all `Playlist.videos` and `User.watchHistory` arrays.

---

## 6. BullMQ / Redis Queue Integration (`queues/videoTranscode.queue.js`)

- **Queue & Job Names:** `VIDEO_TRANSCODE_QUEUE_NAME = "video-transcode"`, `VIDEO_TRANSCODE_JOB_NAME = "transcode-hls"`.
- **Redis Resolution (`getRedisUrl`):** Uses `REDIS_URL` first, falling back to `redis://${REDIS_HOST}:${REDIS_PORT || "6379"}`; throws `500` if neither is configured when enqueueing. Lazily caches `IORedis` (`maxRetriesPerRequest: null`) and BullMQ `Queue`.
- **Job Payload & Options:**
  - Payload: `{ videoId: string, s3Key: string }`
  - Options: `{ attempts: 3, backoff: { type: "exponential", delay: 5000 } }`

---

## 7. Cloudflare R2 Integration (`utils/r2.js` & `services/mediaStorage.service.js`)

- Uses AWS SDK v3 `S3Client` configured with `region: "auto"`, `endpoint: https://${accountId}.r2.cloudflarestorage.com`, and `requestChecksumCalculation: "WHEN_REQUIRED"`. Accepts `R2_ACCOUNT_ID` (falling back to `CLOUDFLARE_ACCOUNT_ID`), `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, and `R2_PUBLIC_URL`.
- **Upload Rules & Key Layout:**
  - `avatar` → `user/avatars/{ts}-{uuid}.{ext}` (images `jpeg/jpg/png/webp`, max `5 MB`)
  - `coverImage` → `user/coverImages/{ts}-{uuid}.{ext}` (images, max `5 MB`)
  - `thumbnail` → `videos/thumbnails/{ts}-{uuid}.{ext}` (images, max `5 MB`)
  - `video` (generic presign/fallback) → `videos/raw/{ts}-{uuid}.{ext}` (`mp4/webm/quicktime/x-matroska`, max `500 MB`, multipart `15 MB` parts on fallback)
  - `createRawVideoPresignedUrl` (CMAF pipeline) → `raw/{videoId}/original.mp4` (`ContentType: "video/mp4"`, `900s` TTL, `signableHeaders: Set(["content-type"])`)
  - `hls/{videoId}/...` → managed by `video-worker` and deleted by backend via `deleteR2Prefix`.

---

## 8. Container, Proxy & Environment Configuration

- **`backend/Dockerfile`:** `node:22-alpine`, `npm ci --omit=dev`, copies `src`, creates writable `public/temp`, runs as `USER node` with `EXPOSE 5000` and `CMD ["node", "src/index.js"]`.
- **`docker-compose.yml` (`api` service):** `cpu_shares: 1024`, `mem_limit: 512m`, maps `"127.0.0.1:8000:8000"`, loads `./backend/.env`, overrides `REDIS_HOST=redis`, `REDIS_PORT=6379`, `REDIS_URL=redis://redis:6379`, `depends_on: redis (service_healthy)`, `restart: unless-stopped`.
  - *Note:* Ensure `PORT=8000` is set in `backend/.env` when using the Compose port mapping `"127.0.0.1:8000:8000"`, since `backend/src/index.js` falls back to `5000` and `Dockerfile` documents `EXPOSE 5000`.
- **Environment Variables:** `PORT`, `NODE_ENV`, `CORS_ORIGIN`, `CLIENT_URL`, `MONGODB_URI`, `ACCESS_TOKEN_SECRET`, `ACCESS_TOKEN_EXPIRY`, `REFRESH_TOKEN_SECRET`, `REFRESH_TOKEN_EXPIRY`, `R2_ACCOUNT_ID` (or `CLOUDFLARE_ACCOUNT_ID`), `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL`, `REDIS_URL`, `REDIS_HOST`, `REDIS_PORT`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`, `VERCEL` (set automatically on Vercel).

### Known Codebase Observations (from Audit)
- `dashboard.controller.js:128` (`getChannelVideos`) still joins `comments` with `foreignField: "video"` instead of `targetId` / `targetType: "Video"`, so `commentCount` in `/dashboard/videos` remains `0` (whereas `/videos/my-videos` and `/dashboard/stats` query `targetId` + `targetType: "Video"` accurately).
- `subscription.controller.js` (`getSubscribedChannels` and `getUserChannelSubscribers`) still throw `404` on empty arrays; newer `/subscriptions/channels` and `/subscriptions/feed` return `200` with empty lists.
- `user.controller.js:77` (`loginUser`) throws `ApiError(100, "username or email required")` instead of HTTP `400`.

---

## 9. Cross-Service Interconnection Summary

- **Frontend → Backend:** Cookie-authenticated REST JSON (`/api/v1/*`) + presigned R2 URL issuance (`/users/get-upload-url`, `/videos/upload-url`) + upload completion/retry/status endpoints.
- **Backend → Redis/BullMQ:** Enqueues `{ videoId, s3Key }` on `video-transcode` (`transcode-hls`) with `attempts: 3`, exponential `5000ms` backoff.
- **Backend ↔ MongoDB (`youtube`):** Owns `Video` creation (`UPLOADING`), validation updates (`PROCESSING` / `FAILED`), view/metric increments, and read-time resolution of `rawUrl` / `hlsUrl` / `thumbnailUrl` from relative keys.
- **Backend ↔ Cloudflare R2:** Issues presigned PUTs, fetches `bytes=0-4095` for MP4 magic-byte checks, proxies fallback uploads, and deletes `raw/`, `hls/{videoId}/`, and thumbnail/profile objects.
