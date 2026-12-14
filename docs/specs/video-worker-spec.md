> **Last Updated:** 2026-12-14 09:11 UTC  
> **Synced With Commit:** `4751d15` (`vps-worker` branch + uncommitted working-tree changes)  
> **Scope:** Standalone BullMQ + FFmpeg CMAF/HLS transcoding worker lifecycle, queue consumption, ffprobe validation, no-upscaling encoding ladder, R2 upload contract, MongoDB state updates, and container resource limits.

# NovaPlay Video Worker Specification

## 1. Purpose & Service Boundaries

`video-worker/` (`novaplay-video-worker`) is a standalone Node.js ESM (`"type": "module"`, `engines.node >= 20.0.0`) background worker that consumes video transcoding jobs from Redis/BullMQ, validates and transcodes raw MP4 objects from Cloudflare R2 into adaptive CMAF/fMP4 HLS streams via FFmpeg, uploads manifests and segments back to R2, and updates the shared `videos` collection in MongoDB.

### Directory Layout (`video-worker/`)
- `src/index.js` — Worker startup (`startWorker`), job processor (`processTranscodeJob`), failure handler (`handleJobFailed`), and signal shutdown (`createShutdownHandler`).
- `src/models/Video.js` — Lightweight Mongoose schema bound explicitly to the `"videos"` collection with `strict: false` so unrelated backend fields are preserved.
- `src/r2Client.js` — R2 `S3Client` factory, streaming `downloadRawVideo`, and `deleteRawVideo`.
- `src/transcode.js` — `ffprobe` media validation (`probeMediaInfo`), dynamic no-upscaling ladder (`selectResolutionLadder`), FFmpeg CMAF argument builder (`buildFfmpegArgs`), and `transcodeToHls`.
- `src/uploadHls.js` — Concurrent R2 uploader (`uploadHlsDirectory`) with extension-specific `ContentType` and `CacheControl` metadata.
- `Dockerfile` & `.dockerignore` — Container build with system `ffmpeg`/`ffprobe` (`apk add --no-cache ffmpeg`).

---

## 2. Worker Lifecycle, Queue Consumption & Retry Configuration

### Startup & Connections (`startWorker` in `src/index.js`)
1. **Redis:** Resolves `REDIS_URL`, falling back to `redis://${REDIS_HOST}:${REDIS_PORT || "6379"}`, and initializes `IORedis(redisUrl, { maxRetriesPerRequest: null })`.
2. **MongoDB:** Connects to `MONGODB_URI`; if `MONGODB_DB_NAME` is set, passes `{ dbName }`, and if the URI has no database path segment, defaults `dbName` to `"youtube"`.
3. **R2 Client:** Calls `createR2Client(env)` requiring `R2_ACCOUNT_ID` (or `CLOUDFLARE_ACCOUNT_ID`), `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, and `R2_PUBLIC_URL`.
4. **BullMQ `Worker` (`bullmq ^5.71.0`):**
   - Queue name: `"video-transcode"` (`VIDEO_TRANSCODE_QUEUE_NAME`).
   - `concurrency: 1` (single active FFmpeg job per worker container to protect CPU/RAM on a single VPS).
   - `lockDuration: 300000` (5 minutes).
   - `stalledInterval: 120000` (2 minutes).

### Job Execution Lifecycle (`processTranscodeJob`)
1. **Payload Validation:** Reads `{ videoId, s3Key }` (also accepting legacy `r2Key`). Missing `videoId` or `s3Key` immediately throws BullMQ `UnrecoverableError`.
2. **Initial DB State:** Updates `Video` with `status: "PROCESSING"`, `processing.jobId`, `processing.progress: 0`, `processing.error: null`, `processing.startedAt: new Date()`, `processing.completedAt: null`.
3. **Isolated Workspace:** Creates a temp directory via `fs.promises.mkdtemp(path.join(os.tmpdir(), "novaplay-transcode-"))` and guarantees removal (`fs.promises.rm(workDir, { recursive: true, force: true })`) in a `finally` block.
4. **Streaming Download:** Streams `s3Key` (`raw/{videoId}/original.mp4`) directly to disk (`input.mp4`) via `downloadRawVideo` (`pipeline(sourceStream, fs.createWriteStream(destPath))`) without buffering the whole file in memory; reports `5%` progress.
5. **Probing & Transcoding:** Calls `transcodeToHls`, emitting throttled progress updates (at least `5%` delta or `2000ms` interval, capped at `99%`, updating both `job.updateProgress` and `Video.processing.progress` best-effort).
6. **Upload & Ready Cutover:** Reports `95%`, uploads HLS directory via `uploadHlsDirectory` to `hls/{videoId}/`, and updates MongoDB:
   - `status: "READY"`
   - `source.s3Key`, `source.isWebPlayable: true`, `source.durationSec`, `source.width`, `source.height`, `duration`
   - `playback.hlsManifestKey: "hls/{videoId}/master.m3u8"`, `playback.availableResolutions`, `playback.packaging: "CMAF"`
   - `processing.jobId`, `processing.progress: 100`, `processing.error: null`, `processing.completedAt: new Date()`
   - **Important:** `raw/{videoId}/original.mp4` is intentionally **kept intact** in R2 (even though `r2Client.js` exports `deleteRawVideo`, `processTranscodeJob` does not call it) so active progressive playback sessions and future retries remain functional; backend `deleteVideo` cleans up `raw/` and `hls/` on video deletion.

### Failure Handling & Graceful Shutdown
- **Permanent vs. Transient Failures:** Any `MediaValidationError` (`isPermanent: true`) thrown by `probeMediaInfo` is wrapped in `UnrecoverableError` so BullMQ skips remaining retry attempts. Transient errors (network/R2/process errors) retry according to the producer's job options (`attempts: 3`, exponential backoff `5000ms`).
- **`handleJobFailed`:** On `"failed"` events, marks `Video` as `status: "FAILED"` with `processing.error` and `processing.completedAt` when the error is `UnrecoverableError` (`isPermanent === true`) or `attemptsMade >= maxAttempts`.
- **Graceful Shutdown:** Registers `process.once("SIGTERM")` and `process.once("SIGINT")` to call `worker.close()`, `redisConnection.quit()` (or `disconnect()`), and `mongoose.disconnect()` cleanly within Docker's `stop_grace_period: 60s`.

---

## 3. Input Validation (`ffprobe`)

`probeMediaInfo(inputPath)` spawns `ffprobe -v error -show_format -show_streams -of json <inputPath>`:
- **Validation Failures (`MediaValidationError`, permanent):**
  - `ffprobe` exits non-zero or returns unparseable JSON.
  - No stream with `codec_type === "video"`.
  - Invalid/non-positive video `width` or `height`.
  - Missing or non-positive duration (`format.duration` fallback to `videoStream.duration`).
- **Rotation Normalization:** Reads rotation from `videoStream.tags.rotate` or `videoStream.side_data_list[].rotation`. If `Math.abs(rotation) % 180 === 90`, swaps `width` and `height` before computing `shortEdge = Math.min(width, height)`.
- **Audio Detection:** Sets `hasAudio = streams.some(s => s?.codec_type === "audio")`.

---

## 4. FFmpeg CMAF / HLS Transcoding Pipeline (`src/transcode.js`)

### Dynamic No-Upscaling Resolution Ladder
- Standard rungs: `STANDARD_RESOLUTION_LADDER = [1080, 720, 480, 360]`.
- `selectResolutionLadder(shortEdge)` selects all rungs `<= Math.floor(shortEdge)` (never upscaling above source `shortEdge`). If `shortEdge < 360`, returns `[edge]` (single native rendition).

### Bitrate Profiles

| Rendition (`res`) | Target Bitrate (`-b:v`) | Maxrate (`-maxrate:v`) | Bufsize (`-bufsize:v`) |
|---|---|---|---|
| `>= 1080` | `5000k` | `7500k` | `10000k` |
| `>= 720` | `2800k` | `4200k` | `5600k` |
| `>= 480` | `1400k` | `2100k` | `2800k` |
| `>= 360` | `800k` | `1200k` | `1600k` |
| `< 360` (`low`) | `500k` | `750k` | `1000k` |

### Filter Graph & Encoding Flags (`buildFfmpegArgs`)
- **Single-Pass Split & Scale:** Uses `[0:v]split=N[v0]...` when `N > 1`.
  - For the native rendition (`res === shortEdge`), skips `scale` entirely: applies `null` (or `pad=ceil(iw/2)*2:ceil(ih/2)*2` when input dimensions are odd).
  - For downscaled renditions, uses aspect-preserving short-edge scaling with even padding: `scale='if(gte(iw,ih),-2,${res})':'if(gte(iw,ih),${res},-2)',pad=ceil(iw/2)*2:ceil(ih/2)*2`.
- **Video Codec:** `-c:v libx264 -preset veryfast -profile:v main -pix_fmt yuv420p -threads 0`.
- **Audio Codec:** `-c:a aac -b:a 128k -ac 2` when `hasAudio === true`, or `-an` when silent.
- **Keyframe Alignment & CMAF HLS Packaging:**
  - `-sc_threshold 0 -force_key_frames "expr:gte(t,n_forced*6)"`
  - `-f hls -hls_time 6 -hls_playlist_type vod -hls_flags independent_segments`
  - `-hls_segment_type fmp4 -movflags +cmaf+default_base_moof`
  - `-hls_fmp4_init_filename init_%v.mp4`
  - `-hls_segment_filename <hlsDir>/%v_seg_%03d.m4s`
  - `-master_pl_name master.m3u8`
  - `-var_stream_map` mapping `v:i,a:i,name:${res}p` (or `v:i,name:${res}p` if no audio)
  - `-progress pipe:1 -nostats <hlsDir>/%v.m3u8`
- **Progress Parsing:** Reads `out_time_us=` from FFmpeg stdout, mapping `0..durationSec` into `5%..95%` (and `95%` on `progress=end`).

---

## 5. Manifest & Segment Upload (`src/uploadHls.js`)

Uploads all generated files inside `hlsDir` concurrently using `p-limit(10)` (`UPLOAD_CONCURRENCY = 10`) to `hls/${videoId}/${fileName}`. Verifies `master.m3u8` exists before uploading.

| File Pattern | `ContentType` | `CacheControl` |
|---|---|---|
| `*.m3u8` (`master.m3u8`, `%v.m3u8`) | `application/vnd.apple.mpegurl` | `public, max-age=60` |
| `*.m4s` (`%v_seg_%03d.m4s`) | `video/iso.segment` | `public, max-age=31536000, immutable` |
| `init_*.mp4` | `video/mp4` | `public, max-age=31536000, immutable` |

*(Non-`init_` `.mp4` files are ignored by `getHlsObjectMetadata`.)*

---

## 6. Container, Resource Constraints & Environment Variables

### Docker & Compose (`video-worker/Dockerfile`, `docker-compose.yml`)
- **Image:** `node:22-alpine` with `apk add --no-cache ffmpeg`, `npm ci --omit=dev`, running as non-root `USER node` with exec-form `CMD ["node", "src/index.js"]` so `SIGTERM` reaches Node directly as PID 1.
- **VPS Resource Limits (`docker-compose.yml`):**
  - `cpu_shares: 256` (yields CPU priority to `api` at `1024` under contention)
  - `mem_limit: 2500m`
  - `stop_grace_period: 60s`
  - `depends_on: redis (condition: service_healthy)`, `restart: unless-stopped`
  - Compose overrides `NODE_ENV=production`, `REDIS_HOST=redis`, `REDIS_PORT=6379`, `REDIS_URL=redis://redis:6379`.

### Environment Variables (`video-worker/.env.example`)
- `NODE_ENV`
- `REDIS_URL`, `REDIS_HOST`, `REDIS_PORT`
- `MONGODB_URI`, `MONGODB_DB_NAME` (defaults to `"youtube"` if URI omits DB path)
- `R2_ACCOUNT_ID` (or `CLOUDFLARE_ACCOUNT_ID`), `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL`

---

## 7. Cross-Service Interconnection Summary

- **Backend → Redis/BullMQ → Worker:** Backend enqueues `{ videoId, s3Key }` on `"video-transcode"` (`"transcode-hls"`, `attempts: 3`, exponential `5000ms` backoff). Worker consumes at `concurrency: 1`.
- **Worker ↔ Cloudflare R2:** Streams `raw/{videoId}/original.mp4` from R2 to temp disk, uploads `hls/{videoId}/master.m3u8`, variant playlists, `init_*.mp4`, and `*.m4s` segments, and preserves `raw/{videoId}/original.mp4` for in-flight playback & retries.
- **Worker → MongoDB → Frontend/Backend:** Updates `Video.status`, `source` dimensions/duration, `playback.hlsManifestKey`, `playback.availableResolutions`, and `processing.progress`/`error`. Backend and Frontend (`useVideo`, `useMyVideos` polling) observe `READY` / `FAILED` and switch the player from `raw/{videoId}/original.mp4` to `hls/{videoId}/master.m3u8`.
