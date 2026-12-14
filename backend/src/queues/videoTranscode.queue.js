import IORedis from "ioredis";
import { Queue } from "bullmq";
import { ApiError } from "../utils/ApiError.js";

export const VIDEO_TRANSCODE_QUEUE_NAME = "video-transcode";
export const VIDEO_TRANSCODE_JOB_NAME = "transcode-hls";
export const VIDEO_TRANSCODE_JOB_OPTIONS = Object.freeze({
  attempts: 3,
  backoff: {
    type: "exponential",
    delay: 5000,
  },
});

let cachedRedisUrl = "";
let cachedConnection = null;
let cachedQueue = null;

const isNonEmptyString = (value) =>
  typeof value === "string" && value.trim() !== "";

/**
 * Reads REDIS_URL lazily from env, falling back to REDIS_HOST/REDIS_PORT (default 6379),
 * so importing this module without Redis config never fails.
 */
export const getRedisUrl = (env = process.env) => {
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
  return "";
};

/**
 * Validates Redis connection configuration before creating a Redis/BullMQ client.
 */
export const ensureRedisUrl = (env = process.env) => {
  const redisUrl = getRedisUrl(env);
  if (!redisUrl) {
    throw new ApiError(
      500,
      "Redis configuration is missing: REDIS_URL or REDIS_HOST"
    );
  }
  return redisUrl;
};

/**
 * Lazily returns a cached BullMQ Queue instance (or builds one with injected deps for tests).
 */
export const getVideoTranscodeQueue = (deps = {}) => {
  const env = deps.env || process.env;
  const redisUrl = ensureRedisUrl(env);
  const useCache =
    !deps.env && !deps.RedisClass && !deps.QueueClass && !deps.connection;

  if (useCache && cachedQueue && cachedRedisUrl === redisUrl) {
    return cachedQueue;
  }

  const RedisClass = deps.RedisClass || IORedis;
  const QueueClass = deps.QueueClass || Queue;
  const connection =
    deps.connection ||
    new RedisClass(redisUrl, {
      maxRetriesPerRequest: null,
    });

  const queue = new QueueClass(VIDEO_TRANSCODE_QUEUE_NAME, {
    connection,
  });

  if (useCache) {
    cachedRedisUrl = redisUrl;
    cachedConnection = connection;
    cachedQueue = queue;
  }

  return queue;
};

/**
 * Enqueues a transcode-hls job for the given videoId and R2 raw object key (s3Key).
 */
export const enqueueVideoTranscodeJob = async (
  { videoId, s3Key, r2Key } = {},
  deps = {}
) => {
  const rawKey = isNonEmptyString(s3Key) ? s3Key : r2Key;
  if (!isNonEmptyString(String(videoId ?? "")) || !isNonEmptyString(rawKey)) {
    throw new ApiError(400, "videoId and s3Key are required to enqueue transcode");
  }

  const queue = deps.queue || getVideoTranscodeQueue(deps);
  const payload = {
    videoId: String(videoId).trim(),
    s3Key: rawKey.trim(),
  };

  const job = await queue.add(VIDEO_TRANSCODE_JOB_NAME, payload, {
    attempts: VIDEO_TRANSCODE_JOB_OPTIONS.attempts,
    backoff: { ...VIDEO_TRANSCODE_JOB_OPTIONS.backoff },
  });

  const jobId = job?.id !== undefined && job?.id !== null ? String(job.id) : null;
  return {
    jobId,
    id: job?.id ?? null,
    name: job?.name ?? VIDEO_TRANSCODE_JOB_NAME,
    data: job?.data ?? payload,
    opts: job?.opts ?? VIDEO_TRANSCODE_JOB_OPTIONS,
  };
};

/**
 * Cleanly closes the cached BullMQ queue and Redis connection if initialized.
 */
export const closeVideoTranscodeQueue = async () => {
  const queue = cachedQueue;
  const connection = cachedConnection;

  cachedQueue = null;
  cachedConnection = null;
  cachedRedisUrl = "";

  if (queue && typeof queue.close === "function") {
    await queue.close();
  }
  if (connection) {
    if (typeof connection.quit === "function") {
      await connection.quit().catch(() => {
        if (typeof connection.disconnect === "function") {
          connection.disconnect();
        }
      });
    } else if (typeof connection.disconnect === "function") {
      connection.disconnect();
    }
  }
};
