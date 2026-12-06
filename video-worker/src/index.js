import "dotenv/config";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import IORedis from "ioredis";
import { Worker } from "bullmq";
import mongoose from "mongoose";
import { Video } from "./models/Video.js";
import {
  createR2Client,
  deleteRawVideo,
  downloadRawVideo,
} from "./r2Client.js";
import { transcodeToHls } from "./transcode.js";
import { uploadHlsDirectory } from "./uploadHls.js";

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
 */
export const processTranscodeJob = async (job, deps = {}) => {
  const { videoId, r2Key } = job?.data || {};
  if (!isNonEmptyString(String(videoId ?? "")) || !isNonEmptyString(r2Key)) {
    throw new Error("Invalid transcode job payload: videoId and r2Key are required");
  }

  const normalizedVideoId = String(videoId).trim();
  const normalizedR2Key = r2Key.trim();

  const VideoModel = deps.VideoModel || Video;
  const r2Client = deps.r2Client;
  const r2Config = deps.r2Config;
  const downloadFn = deps.downloadRawVideo || downloadRawVideo;
  const transcodeFn = deps.transcodeToHls || transcodeToHls;
  const uploadFn = deps.uploadHlsDirectory || uploadHlsDirectory;
  const deleteRawFn = deps.deleteRawVideo || deleteRawVideo;
  const logger = deps.logger || console;
  const tmpBase = deps.tmpDir || os.tmpdir();

  await VideoModel.findByIdAndUpdate(normalizedVideoId, {
    $set: {
      status: "processing",
      errorMessage: null,
    },
  });

  const workDir = await fs.promises.mkdtemp(
    path.join(tmpBase, "novaplay-transcode-")
  );

  try {
    const rawExt = path.extname(normalizedR2Key) || ".mp4";
    const safeExt = /^\.[a-zA-Z0-9]{1,10}$/.test(rawExt) ? rawExt : ".mp4";
    const inputPath = path.join(workDir, `input${safeExt}`);
    const hlsDir = path.join(workDir, "hls");

    await downloadFn({
      client: r2Client,
      bucket: r2Config.bucketName,
      r2Key: normalizedR2Key,
      destPath: inputPath,
    });

    await transcodeFn({ inputPath, hlsDir });

    const { hlsUrl } = await uploadFn({
      client: r2Client,
      bucket: r2Config.bucketName,
      publicUrl: r2Config.publicUrl,
      videoId: normalizedVideoId,
      hlsDir,
    });

    await VideoModel.findByIdAndUpdate(normalizedVideoId, {
      $set: {
        status: "ready",
        hlsUrl,
        rawR2Key: null,
        errorMessage: null,
      },
    });

    try {
      await deleteRawFn({
        client: r2Client,
        bucket: r2Config.bucketName,
        r2Key: normalizedR2Key,
      });
    } catch (cleanupError) {
      logger.warn(
        `[video-worker] Failed to delete raw R2 object "${normalizedR2Key}":`,
        cleanupError?.message || cleanupError
      );
    }

    return { videoId: normalizedVideoId, hlsUrl };
  } finally {
    await fs.promises.rm(workDir, { recursive: true, force: true });
  }
};

/**
 * Handles BullMQ failed events and marks Video failed only after retry attempts are exhausted.
 */
export const handleJobFailed = async (job, error, deps = {}) => {
  const videoId = job?.data?.videoId;
  if (!isNonEmptyString(String(videoId ?? ""))) {
    return false;
  }

  const maxAttempts = job?.opts?.attempts ?? 1;
  const attemptsMade = job?.attemptsMade ?? 1;
  if (attemptsMade < maxAttempts) {
    return false;
  }

  const VideoModel = deps.VideoModel || Video;
  const errorMessage = isNonEmptyString(error?.message)
    ? error.message.trim()
    : "Video transcoding failed";

  await VideoModel.findByIdAndUpdate(String(videoId).trim(), {
    $set: {
      status: "failed",
      errorMessage,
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
