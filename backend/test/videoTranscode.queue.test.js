import test from "node:test";
import assert from "node:assert/strict";
import {
  VIDEO_TRANSCODE_QUEUE_NAME,
  VIDEO_TRANSCODE_JOB_NAME,
  VIDEO_TRANSCODE_JOB_OPTIONS,
  getRedisUrl,
  ensureRedisUrl,
  getVideoTranscodeQueue,
  enqueueVideoTranscodeJob,
  closeVideoTranscodeQueue,
} from "../src/queues/videoTranscode.queue.js";

test("videoTranscode queue module loads cleanly when REDIS_URL is unset and fails lazily on access", () => {
  assert.equal(getRedisUrl({}), "");
  assert.throws(
    () => ensureRedisUrl({}),
    (err) => err.statusCode === 500 && /REDIS_URL/.test(err.message)
  );
  assert.throws(
    () => getVideoTranscodeQueue({ env: {} }),
    (err) => err.statusCode === 500 && /REDIS_URL/.test(err.message)
  );
});

test("getVideoTranscodeQueue configures ioredis with maxRetriesPerRequest: null and queue name video-transcode", () => {
  let redisArgs = null;
  let queueArgs = null;

  class MockRedis {
    constructor(url, options) {
      redisArgs = { url, options };
    }
  }

  class MockQueue {
    constructor(name, options) {
      queueArgs = { name, options };
    }
  }

  const queue = getVideoTranscodeQueue({
    env: { REDIS_URL: "redis://localhost:6379" },
    RedisClass: MockRedis,
    QueueClass: MockQueue,
  });

  assert.ok(queue instanceof MockQueue);
  assert.deepEqual(redisArgs, {
    url: "redis://localhost:6379",
    options: { maxRetriesPerRequest: null },
  });
  assert.equal(queueArgs.name, VIDEO_TRANSCODE_QUEUE_NAME);
  assert.ok(queueArgs.options.connection instanceof MockRedis);
});

test("enqueueVideoTranscodeJob pushes transcode-hls job with { videoId, s3Key } and returns jobId metadata", async () => {
  const addedJobs = [];
  const mockQueue = {
    add: async (name, data, opts) => {
      addedJobs.push({ name, data, opts });
      return { id: "job-1", name, data, opts };
    },
  };

  const job = await enqueueVideoTranscodeJob(
    { videoId: "65f000000000000000000123", s3Key: "raw/65f000000000000000000123/original.mp4" },
    { queue: mockQueue }
  );

  assert.equal(job.jobId, "job-1");
  assert.equal(job.id, "job-1");
  assert.equal(addedJobs.length, 1);
  assert.equal(addedJobs[0].name, VIDEO_TRANSCODE_JOB_NAME);
  assert.deepEqual(addedJobs[0].data, {
    videoId: "65f000000000000000000123",
    s3Key: "raw/65f000000000000000000123/original.mp4",
  });
  assert.deepEqual(addedJobs[0].opts, VIDEO_TRANSCODE_JOB_OPTIONS);
  assert.equal(addedJobs[0].opts.attempts, 3);
  assert.deepEqual(addedJobs[0].opts.backoff, {
    type: "exponential",
    delay: 5000,
  });

  await assert.rejects(
    () => enqueueVideoTranscodeJob({ videoId: "65f000000000000000000123" }, { queue: mockQueue }),
    (err) => err.statusCode === 400
  );
});

test("getRedisUrl prefers REDIS_URL and falls back to REDIS_HOST/REDIS_PORT with 6379 default", () => {
  assert.equal(
    getRedisUrl({
      REDIS_URL: "redis://primary:6380",
      REDIS_HOST: "fallback-host",
      REDIS_PORT: "6381",
    }),
    "redis://primary:6380"
  );
  assert.equal(getRedisUrl({ REDIS_HOST: "redis" }), "redis://redis:6379");
  assert.equal(
    getRedisUrl({ REDIS_HOST: "redis", REDIS_PORT: "" }),
    "redis://redis:6379"
  );
  assert.equal(
    getRedisUrl({ REDIS_HOST: "redis", REDIS_PORT: "6380" }),
    "redis://redis:6380"
  );
  assert.equal(
    getRedisUrl({ REDIS_HOST: "redis", REDIS_PORT: 6381 }),
    "redis://redis:6381"
  );
});

test("closeVideoTranscodeQueue is safe to call when queue was never initialized", async () => {
  await closeVideoTranscodeQueue();
});
