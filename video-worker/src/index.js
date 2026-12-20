import "dotenv/config";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import IORedis from "ioredis";
import { UnrecoverableError, Worker } from "bullmq";
import mongoose from "mongoose";
import { Video } from "./models/Video.js";
import { createR2Client, downloadRawVideo } from "./r2Client.js";
import { MediaValidationError, transcodeToHls } from "./transcode.js";
import { uploadHlsDirectory } from "./uploadHls.js";
import {
  buildHlsManifestKey,
  isValidRawVideoKey,
  isValidVideoId,
} from "./r2Keys.js";

export const VIDEO_TRANSCODE_QUEUE_NAME = "video-transcode";

const isNonEmptyString = (value) =>
  typeof value === "string" && value.trim() !== "";

/**
 * Resolves MongoDB connection options so URIs without a path database default to MONGODB_DB_NAME ("youtube").
 */
export const resolveMongoConnectionOptions = (env = process.env) => {
  const uri = isNonEmptyString(env.MONGODB_URI) ? env.MONGODB_URI.trim() : "";
  if (!uri) {
    throw new Error("Worker configuration is missing: MONGODB_URI");
  }

  let hasPathDb = false;
  try {
    const parsed = new URL(uri);
    hasPathDb = parsed.pathname.replace(/^\/+/, "").length > 0;
  } catch {
    hasPathDb = false;
  }

  const explicitDbName = isNonEmptyString(env.MONGODB_DB_NAME)
    ? env.MONGODB_DB_NAME.trim()
    : "";

  const dbName = explicitDbName || (hasPathDb ? undefined : "youtube");
  return { uri, options: dbName ? { dbName } : {} };
};

/**
 * Processes a single BullMQ transcode-hls job inside an isolated mkdtemp workspace.
 * Retains videos/{videoId}/raw/{sanitizedFilename} intact for progressive fallback and retries.
 */
export const processTranscodeJob = async (job, deps = {}) => {
  const rawPayload = job?.data || {};
  const videoId = rawPayload.videoId;
  const rawKey = isNonEmptyString(rawPayload.s3Key)
    ? rawPayload.s3Key
    : rawPayload.r2Key;

  if (!isNonEmptyString(String(videoId ?? "")) || !isNonEmptyString(rawKey)) {
    throw new UnrecoverableError(
      "Invalid transcode job payload: videoId and s3Key are required"
    );
  }

  const normalizedVideoId = String(videoId).trim();
  const normalizedS3Key = rawKey.trim();

  if (!isValidVideoId(normalizedVideoId)) {
    throw new UnrecoverableError(
      `Invalid transcode job payload: invalid videoId (${normalizedVideoId})`
    );
  }

  if (!isValidRawVideoKey(normalizedS3Key, normalizedVideoId)) {
    throw new UnrecoverableError(
      `Invalid transcode job payload: s3Key must match videos/${normalizedVideoId}/raw/ (${normalizedS3Key})`
    );
  }
  const jobId =
    job?.id !== undefined && job?.id !== null ? String(job.id) : null;

  const VideoModel = deps.VideoModel || Video;
  const r2Client = deps.r2Client;
  const r2Config = deps.r2Config;
  const downloadFn = deps.downloadRawVideo || downloadRawVideo;
  const transcodeFn = deps.transcodeToHls || transcodeToHls;
  const uploadFn = deps.uploadHlsDirectory || uploadHlsDirectory;
  const tmpBase = deps.tmpDir || os.tmpdir();
  const startedAt = new Date();

  await VideoModel.findByIdAndUpdate(normalizedVideoId, {
    $set: {
      status: "PROCESSING",
      "processing.jobId": jobId,
      "processing.progress": 0,
      "processing.error": null,
      "processing.startedAt": startedAt,
      "processing.completedAt": null,
    },
  });

  const workDir = await fs.promises.mkdtemp(
    path.join(tmpBase, "novaplay-transcode-")
  );

  let lastPersistedProgress = 0;
  let lastProgressAt = 0;
  const reportProgress = async (pct, force = false) => {
    const clamped = Math.min(99, Math.max(0, Math.round(pct)));
    const now = Date.now();
    if (
      !force &&
      (clamped <= lastPersistedProgress ||
        (clamped - lastPersistedProgress < 5 && now - lastProgressAt < 2000))
    ) {
      return;
    }
    lastPersistedProgress = clamped;
    lastProgressAt = now;
    try {
      if (typeof job?.updateProgress === "function") {
        await job.updateProgress(clamped);
      }
      await VideoModel.findByIdAndUpdate(normalizedVideoId, {
        $set: { "processing.progress": clamped },
      });
    } catch {
      // Progress updates are best-effort and must not abort active transcoding
    }
  };

  try {
    const rawExt = path.extname(normalizedS3Key) || ".mp4";
    const safeExt = /^\.[a-zA-Z0-9]{1,10}$/.test(rawExt) ? rawExt : ".mp4";
    const inputPath = path.join(workDir, `input${safeExt}`);
    const hlsDir = path.join(workDir, "hls");

    await downloadFn({
      client: r2Client,
      bucket: r2Config.bucketName,
      r2Key: normalizedS3Key,
      destPath: inputPath,
    });

    await reportProgress(5, true);

    let transcodeResult;
    try {
      transcodeResult = await transcodeFn({
        inputPath,
        hlsDir,
        onProgress: (pct) => {
          void reportProgress(pct);
        },
      });
    } catch (error) {
      if (
        error instanceof MediaValidationError ||
        error?.isPermanent === true ||
        error?.name === "MediaValidationError"
      ) {
        throw new UnrecoverableError(error.message);
      }
      throw error;
    }

    await reportProgress(95, true);

    const uploadResult = await uploadFn({
      client: r2Client,
      bucket: r2Config.bucketName,
      publicUrl: r2Config.publicUrl,
      videoId: normalizedVideoId,
      hlsDir,
    });

    const hlsManifestKey =
      uploadResult?.hlsManifestKey || buildHlsManifestKey(normalizedVideoId);
    const availableResolutions = Array.isArray(transcodeResult?.availableResolutions)
      ? transcodeResult.availableResolutions
      : [];
    const durationSec = Number.isFinite(transcodeResult?.durationSec)
      ? transcodeResult.durationSec
      : undefined;
    const width = Number.isFinite(transcodeResult?.width)
      ? transcodeResult.width
      : undefined;
    const height = Number.isFinite(transcodeResult?.height)
      ? transcodeResult.height
      : undefined;

    const readySet = {
      status: "READY",
      "source.s3Key": normalizedS3Key,
      "source.isWebPlayable": true,
      "playback.hlsManifestKey": hlsManifestKey,
      "playback.availableResolutions": availableResolutions,
      "playback.packaging": "CMAF",
      "processing.jobId": jobId,
      "processing.progress": 100,
      "processing.error": null,
      "processing.completedAt": new Date(),
    };
    if (durationSec !== undefined) {
      readySet.duration = durationSec;
      readySet["source.durationSec"] = durationSec;
    }
    if (width !== undefined) {
      readySet["source.width"] = width;
    }
    if (height !== undefined) {
      readySet["source.height"] = height;
    }

    await VideoModel.findByIdAndUpdate(normalizedVideoId, { $set: readySet });
    if (typeof job?.updateProgress === "function") {
      await job.updateProgress(100).catch(() => {});
    }

    return {
      videoId: normalizedVideoId,
      hlsManifestKey,
      availableResolutions,
    };
  } finally {
    await fs.promises.rm(workDir, { recursive: true, force: true });
  }
};

/**
 * Handles BullMQ failed events and marks Video FAILED on permanent UnrecoverableError or exhausted retries.
 */
export const handleJobFailed = async (job, error, deps = {}) => {
  const videoId = job?.data?.videoId;
  if (!isNonEmptyString(String(videoId ?? ""))) {
    return false;
  }

  const isUnrecoverable =
    error instanceof UnrecoverableError ||
    error?.name === "UnrecoverableError" ||
    error?.isPermanent === true;

  const maxAttempts = job?.opts?.attempts ?? 1;
  const attemptsMade = job?.attemptsMade ?? 1;
  if (!isUnrecoverable && attemptsMade < maxAttempts) {
    return false;
  }

  const VideoModel = deps.VideoModel || Video;
  const errorMessage = isNonEmptyString(error?.message)
    ? error.message.trim()
    : "Video transcoding failed";

  await VideoModel.findByIdAndUpdate(String(videoId).trim(), {
    $set: {
      status: "FAILED",
      "processing.error": errorMessage,
      "processing.completedAt": new Date(),
    },
  });

  return true;
};

/**
 * Creates a guarded graceful shutdown function for SIGTERM / SIGINT.
 */
export const createShutdownHandler = ({
  worker,
  redisConnection,
  disconnectMongo = () => mongoose.disconnect(),
  exit = (code) => process.exit(code),
  logger = console,
} = {}) => {
  let shuttingDown = false;

  return async (signal = "SIGTERM") => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    logger.log(`[video-worker] Received ${signal}, shutting down gracefully...`);

    try {
      if (worker && typeof worker.close === "function") {
        await worker.close();
      }
      if (redisConnection) {
        if (typeof redisConnection.quit === "function") {
          await redisConnection.quit().catch(() => {
            if (typeof redisConnection.disconnect === "function") {
              redisConnection.disconnect();
            }
          });
        } else if (typeof redisConnection.disconnect === "function") {
          redisConnection.disconnect();
        }
      }
      await disconnectMongo();
      logger.log("[video-worker] Shutdown complete.");
      exit(0);
    } catch (error) {
      logger.error("[video-worker] Error during shutdown:", error);
      exit(1);
    }
  };
};

/**
 * Resolves the Redis URL from REDIS_URL, falling back to REDIS_HOST/REDIS_PORT (default 6379).
 */
export const resolveRedisUrl = (env = process.env) => {
  if (isNonEmptyString(env?.REDIS_URL)) {
    return env.REDIS_URL.trim();
  }
  if (isNonEmptyString(env?.REDIS_HOST)) {
    const host = env.REDIS_HOST.trim();
    const rawPort =
      env?.REDIS_PORT === undefined || env?.REDIS_PORT === null
        ? ""
        : String(env.REDIS_PORT).trim();
    const port = rawPort || "6379";
    return `redis://${host}:${port}`;
  }
  throw new Error("Worker configuration is missing: REDIS_URL or REDIS_HOST");
};

/**
 * Connects MongoDB, R2, and Redis and starts the single-concurrency BullMQ transcode worker.
 */
export const startWorker = async (env = process.env) => {
  const redisUrl = resolveRedisUrl(env);

  const { uri: mongoUri, options: mongoOptions } =
    resolveMongoConnectionOptions(env);
  const { client: r2Client, config: r2Config } = createR2Client(env);

  await mongoose.connect(mongoUri, mongoOptions);

  const redisConnection = new IORedis(redisUrl, {
    maxRetriesPerRequest: null,
  });

  const worker = new Worker(
    VIDEO_TRANSCODE_QUEUE_NAME,
    (job) =>
      processTranscodeJob(job, {
        r2Client,
        r2Config,
      }),
    {
      connection: redisConnection,
      concurrency: 1,
      lockDuration: 300000,
      stalledInterval: 120000,
    }
  );

  worker.on("completed", (job, result) => {
    console.log(
      `[video-worker] Job ${job.id} completed for video ${result?.videoId}`
    );
  });

  worker.on("failed", async (job, err) => {
    console.error(
      `[video-worker] Job ${job?.id} failed (attempt ${job?.attemptsMade}/${job?.opts?.attempts ?? 1}):`,
      err?.message || err
    );
    try {
      await handleJobFailed(job, err);
    } catch (dbErr) {
      console.error("[video-worker] Failed to update failed video status:", dbErr);
    }
  });

  const shutdown = createShutdownHandler({
    worker,
    redisConnection,
  });

  process.once("SIGTERM", () => shutdown("SIGTERM"));
  process.once("SIGINT", () => shutdown("SIGINT"));

  console.log(
    `[video-worker] Listening on queue "${VIDEO_TRANSCODE_QUEUE_NAME}" (concurrency: 1)`
  );

  return { worker, redisConnection, shutdown };
};

const isMainModule =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  startWorker().catch((error) => {
    console.error("[video-worker] Fatal startup error:", error);
    process.exit(1);
  });
}
