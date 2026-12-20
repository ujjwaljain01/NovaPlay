import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { UnrecoverableError } from "bullmq";
import {
  resolveRedisUrl,
  resolveMongoConnectionOptions,
  processTranscodeJob,
  handleJobFailed,
  createShutdownHandler,
} from "../src/index.js";
import { MediaValidationError } from "../src/transcode.js";
import { Video } from "../src/models/Video.js";

const VID_1 = "65f000000000000000000001";
const VID_2 = "65f000000000000000000002";

test("worker Video schema defines root thumbnailKey and omits playback.thumbnailKey", () => {
  assert.ok(Video.schema.path("thumbnailKey"));
  assert.equal(Video.schema.path("playback.thumbnailKey"), undefined);
});

test("resolveRedisUrl prefers REDIS_URL, falls back to REDIS_HOST/REDIS_PORT, and throws when unset", () => {
  assert.equal(
    resolveRedisUrl({
      REDIS_URL: "redis://primary:6380",
      REDIS_HOST: "redis",
      REDIS_PORT: "6379",
    }),
    "redis://primary:6380"
  );
  assert.equal(resolveRedisUrl({ REDIS_HOST: "redis" }), "redis://redis:6379");
  assert.equal(
    resolveRedisUrl({ REDIS_HOST: "redis", REDIS_PORT: "" }),
    "redis://redis:6379"
  );
  assert.equal(
    resolveRedisUrl({ REDIS_HOST: "redis", REDIS_PORT: "6380" }),
    "redis://redis:6380"
  );
  assert.throws(
    () => resolveRedisUrl({}),
    /Worker configuration is missing: REDIS_URL or REDIS_HOST/
  );
});

test("resolveMongoConnectionOptions defaults dbName to youtube when URI has no database path", () => {
  assert.deepEqual(
    resolveMongoConnectionOptions({
      MONGODB_URI: "mongodb+srv://user:pass@cluster.example.net",
    }),
    {
      uri: "mongodb+srv://user:pass@cluster.example.net",
      options: { dbName: "youtube" },
    }
  );

  assert.deepEqual(
    resolveMongoConnectionOptions({
      MONGODB_URI: "mongodb://localhost:27017/customdb",
    }),
    {
      uri: "mongodb://localhost:27017/customdb",
      options: {},
    }
  );

  assert.deepEqual(
    resolveMongoConnectionOptions({
      MONGODB_URI: "mongodb://localhost:27017",
      MONGODB_DB_NAME: "novaplay",
    }),
    {
      uri: "mongodb://localhost:27017",
      options: { dbName: "novaplay" },
    }
  );
});

test("processTranscodeJob consumes { videoId, s3Key }, updates lifecycle fields, keeps raw MP4 intact, and removes mkdtemp directory", async () => {
  const tmpRoot = await fs.promises.mkdtemp(
    path.join(os.tmpdir(), "novaplay-worker-ok-")
  );
  const dbUpdates = [];
  const jobProgressUpdates = [];
  let createdWorkDir = null;

  try {
    const MockVideo = {
      findByIdAndUpdate: async (id, update) => {
        dbUpdates.push({ id, update });
        return {};
      },
    };

    const result = await processTranscodeJob(
      {
        id: "job-100",
        data: {
          videoId: VID_1,
          s3Key: `videos/${VID_1}/raw/source.mp4`,
        },
        updateProgress: async (pct) => {
          jobProgressUpdates.push(pct);
        },
      },
      {
        tmpDir: tmpRoot,
        VideoModel: MockVideo,
        r2Client: {},
        r2Config: {
          bucketName: "novaplay-media",
          publicUrl: "https://cdn.example.com",
        },
        downloadRawVideo: async ({ destPath }) => {
          createdWorkDir = path.dirname(destPath);
          await fs.promises.writeFile(destPath, "raw-bytes");
          return destPath;
        },
        transcodeToHls: async ({ hlsDir, onProgress }) => {
          onProgress(50);
          await fs.promises.mkdir(hlsDir, { recursive: true });
          await fs.promises.writeFile(path.join(hlsDir, "master.m3u8"), "#EXTM3U");
          return {
            hlsDir,
            hasAudio: true,
            width: 1920,
            height: 1080,
            shortEdge: 1080,
            durationSec: 18.4,
            availableResolutions: [1080, 720, 480, 360],
          };
        },
        uploadHlsDirectory: async ({ videoId }) => ({
          hlsManifestKey: `videos/${videoId}/hls/master.m3u8`,
          uploadedKeys: [`videos/${videoId}/hls/master.m3u8`],
        }),
      }
    );

    assert.equal(result.hlsManifestKey, `videos/${VID_1}/hls/master.m3u8`);
    assert.deepEqual(result.availableResolutions, [1080, 720, 480, 360]);

    assert.equal(dbUpdates[0].update.$set.status, "PROCESSING");
    assert.equal(dbUpdates[0].update.$set["processing.jobId"], "job-100");
    assert.equal(dbUpdates[0].update.$set["processing.progress"], 0);
    assert.ok(dbUpdates[0].update.$set["processing.startedAt"] instanceof Date);

    const readyUpdate = dbUpdates.at(-1).update.$set;
    assert.equal(readyUpdate.status, "READY");
    assert.equal(readyUpdate["source.s3Key"], `videos/${VID_1}/raw/source.mp4`);
    assert.equal(readyUpdate["source.durationSec"], 18.4);
    assert.equal(readyUpdate["source.width"], 1920);
    assert.equal(readyUpdate["source.height"], 1080);
    assert.equal(readyUpdate["source.isWebPlayable"], true);
    assert.equal(
      readyUpdate["playback.hlsManifestKey"],
      `videos/${VID_1}/hls/master.m3u8`
    );
    assert.deepEqual(readyUpdate["playback.availableResolutions"], [1080, 720, 480, 360]);
    assert.equal(readyUpdate["playback.packaging"], "CMAF");
    assert.equal(readyUpdate["processing.progress"], 100);
    assert.equal(readyUpdate["processing.error"], null);
    assert.ok(readyUpdate["processing.completedAt"] instanceof Date);
    assert.deepEqual(jobProgressUpdates, [5, 50, 95, 100]);

    assert.ok(createdWorkDir);
    assert.equal(fs.existsSync(createdWorkDir), false);
    assert.deepEqual(await fs.promises.readdir(tmpRoot), []);
  } finally {
    await fs.promises.rm(tmpRoot, { recursive: true, force: true });
  }
});

test("processTranscodeJob wraps MediaValidationError as UnrecoverableError and cleans up mkdtemp directory", async () => {
  const tmpRoot = await fs.promises.mkdtemp(
    path.join(os.tmpdir(), "novaplay-worker-fail-")
  );
  let createdWorkDir = null;

  try {
    const MockVideo = {
      findByIdAndUpdate: async () => ({}),
    };

    await assert.rejects(
      () =>
        processTranscodeJob(
          {
            id: "job-legacy",
            data: {
              videoId: VID_2,
              s3Key: `raw/${VID_2}/original.mp4`,
            },
          },
          { VideoModel: MockVideo }
        ),
      (err) => err instanceof UnrecoverableError && /must match videos\//.test(err.message)
    );

    await assert.rejects(
      () =>
        processTranscodeJob(
          {
            id: "job-bad",
            data: {
              videoId: VID_2,
              s3Key: `videos/${VID_2}/raw/bad.mp4`,
            },
          },
          {
            tmpDir: tmpRoot,
            VideoModel: MockVideo,
            r2Client: {},
            r2Config: {
              bucketName: "novaplay-media",
              publicUrl: "https://cdn.example.com",
            },
            downloadRawVideo: async ({ destPath }) => {
              createdWorkDir = path.dirname(destPath);
              await fs.promises.writeFile(destPath, "bad-bytes");
              return destPath;
            },
            transcodeToHls: async () => {
              throw new MediaValidationError("Input file does not contain a video stream");
            },
          }
        ),
      (err) => err instanceof UnrecoverableError && /video stream/.test(err.message)
    );

    assert.ok(createdWorkDir);
    assert.equal(fs.existsSync(createdWorkDir), false);
    assert.deepEqual(await fs.promises.readdir(tmpRoot), []);
  } finally {
    await fs.promises.rm(tmpRoot, { recursive: true, force: true });
  }
});

test("handleJobFailed marks Video FAILED immediately on UnrecoverableError or on exhausted retries", async () => {
  const updates = [];
  const MockVideo = {
    findByIdAndUpdate: async (id, update) => {
      updates.push({ id, update });
      return {};
    },
  };

  const retryPending = await handleJobFailed(
    { data: { videoId: "vid_3" }, attemptsMade: 1, opts: { attempts: 3 } },
    new Error("Transient network error"),
    { VideoModel: MockVideo }
  );
  assert.equal(retryPending, false);
  assert.equal(updates.length, 0);

  const unrecoverable = await handleJobFailed(
    { data: { videoId: "vid_3" }, attemptsMade: 1, opts: { attempts: 3 } },
    new UnrecoverableError("Invalid video stream"),
    { VideoModel: MockVideo }
  );
  assert.equal(unrecoverable, true);
  assert.equal(updates.length, 1);
  assert.equal(updates[0].update.$set.status, "FAILED");
  assert.equal(updates[0].update.$set["processing.error"], "Invalid video stream");

  const finalExhausted = await handleJobFailed(
    { data: { videoId: "vid_4" }, attemptsMade: 3, opts: { attempts: 3 } },
    new Error("FFmpeg exited with code 1"),
    { VideoModel: MockVideo }
  );
  assert.equal(finalExhausted, true);
  assert.equal(updates.length, 2);
  assert.equal(updates[1].id, "vid_4");
  assert.equal(updates[1].update.$set.status, "FAILED");
  assert.equal(updates[1].update.$set["processing.error"], "FFmpeg exited with code 1");
});

test("createShutdownHandler closes worker, Redis, and MongoDB once and exits with 0", async () => {
  const calls = [];
  const shutdown = createShutdownHandler({
    worker: {
      close: async () => {
        calls.push("worker.close");
      },
    },
    redisConnection: {
      quit: async () => {
        calls.push("redis.quit");
      },
    },
    disconnectMongo: async () => {
      calls.push("mongo.disconnect");
    },
    exit: (code) => {
      calls.push(`exit:${code}`);
    },
    logger: { log: () => {}, error: () => {} },
  });

  await Promise.all([shutdown("SIGTERM"), shutdown("SIGINT")]);
  assert.deepEqual(calls, [
    "worker.close",
    "redis.quit",
    "mongo.disconnect",
    "exit:0",
  ]);
});
