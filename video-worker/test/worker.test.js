import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import {
  resolveRedisUrl,
  resolveMongoConnectionOptions,
  processTranscodeJob,
  handleJobFailed,
  createShutdownHandler,
} from "../src/index.js";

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

test("processTranscodeJob downloads/uploads in same R2_BUCKET_NAME, deletes raw object, clears rawR2Key, and removes mkdtemp directory", async () => {
  const tmpRoot = await fs.promises.mkdtemp(
    path.join(os.tmpdir(), "novaplay-worker-ok-")
  );
  const events = [];
  let createdWorkDir = null;

  try {
    const MockVideo = {
      findByIdAndUpdate: async (id, update) => {
        events.push({ type: "db", id, update });
        return {};
      },
    };

    const result = await processTranscodeJob(
      {
        data: {
          videoId: "vid_1",
          r2Key: "raw/vid_1/clip.mp4",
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
        downloadRawVideo: async ({ bucket, r2Key, destPath }) => {
          events.push({ type: "download", bucket, r2Key });
          createdWorkDir = path.dirname(destPath);
          await fs.promises.writeFile(destPath, "raw-bytes");
          return destPath;
        },
        transcodeToHls: async ({ hlsDir }) => {
          events.push({ type: "transcode" });
          await fs.promises.mkdir(hlsDir, { recursive: true });
          await fs.promises.writeFile(path.join(hlsDir, "master.m3u8"), "#EXTM3U");
          return { hlsDir, hasAudio: true };
        },
        uploadHlsDirectory: async ({ bucket, videoId, publicUrl }) => {
          events.push({ type: "upload", bucket, videoId });
          return {
            hlsUrl: `${publicUrl}/videos/${videoId}/master.m3u8`,
            uploadedKeys: [`videos/${videoId}/master.m3u8`],
          };
        },
        deleteRawVideo: async ({ bucket, r2Key }) => {
          events.push({ type: "deleteRaw", bucket, r2Key });
          return r2Key;
        },
      }
    );

    assert.equal(result.hlsUrl, "https://cdn.example.com/videos/vid_1/master.m3u8");
    assert.deepEqual(events, [
      {
        type: "db",
        id: "vid_1",
        update: { $set: { status: "processing", errorMessage: null } },
      },
      {
        type: "download",
        bucket: "novaplay-media",
        r2Key: "raw/vid_1/clip.mp4",
      },
      { type: "transcode" },
      {
        type: "upload",
        bucket: "novaplay-media",
        videoId: "vid_1",
      },
      {
        type: "db",
        id: "vid_1",
        update: {
          $set: {
            status: "ready",
            hlsUrl: "https://cdn.example.com/videos/vid_1/master.m3u8",
            rawR2Key: null,
            errorMessage: null,
          },
        },
      },
      {
        type: "deleteRaw",
        bucket: "novaplay-media",
        r2Key: "raw/vid_1/clip.mp4",
      },
    ]);
    assert.ok(createdWorkDir);
    assert.equal(fs.existsSync(createdWorkDir), false);
    assert.deepEqual(await fs.promises.readdir(tmpRoot), []);
  } finally {
    await fs.promises.rm(tmpRoot, { recursive: true, force: true });
  }
});

test("processTranscodeJob does not delete raw R2 object and cleans up mkdtemp directory when transcoding fails", async () => {
  const tmpRoot = await fs.promises.mkdtemp(
    path.join(os.tmpdir(), "novaplay-worker-fail-")
  );
  let createdWorkDir = null;
  let deleteCalled = false;

  try {
    const MockVideo = {
      findByIdAndUpdate: async () => ({}),
    };

    await assert.rejects(
      () =>
        processTranscodeJob(
          {
            data: {
              videoId: "vid_2",
              r2Key: "raw/vid_2/broken.mp4",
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
              throw new Error("FFmpeg crashed");
            },
            deleteRawVideo: async () => {
              deleteCalled = true;
            },
          }
        ),
      /FFmpeg crashed/
    );

    assert.equal(deleteCalled, false);
    assert.ok(createdWorkDir);
    assert.equal(fs.existsSync(createdWorkDir), false);
    assert.deepEqual(await fs.promises.readdir(tmpRoot), []);
  } finally {
    await fs.promises.rm(tmpRoot, { recursive: true, force: true });
  }
});

test("processTranscodeJob logs warning without failing job if post-upload raw deletion fails", async () => {
  const tmpRoot = await fs.promises.mkdtemp(
    path.join(os.tmpdir(), "novaplay-worker-delwarn-")
  );
  const warnings = [];

  try {
    const result = await processTranscodeJob(
      {
        data: {
          videoId: "vid_warn",
          r2Key: "raw/vid_warn/clip.mp4",
        },
      },
      {
        tmpDir: tmpRoot,
        VideoModel: { findByIdAndUpdate: async () => ({}) },
        r2Client: {},
        r2Config: {
          bucketName: "novaplay-media",
          publicUrl: "https://cdn.example.com",
        },
        downloadRawVideo: async ({ destPath }) => {
          await fs.promises.writeFile(destPath, "raw");
          return destPath;
        },
        transcodeToHls: async ({ hlsDir }) => {
          await fs.promises.mkdir(hlsDir, { recursive: true });
          return { hlsDir, hasAudio: true };
        },
        uploadHlsDirectory: async ({ videoId, publicUrl }) => ({
          hlsUrl: `${publicUrl}/videos/${videoId}/master.m3u8`,
          uploadedKeys: [],
        }),
        deleteRawVideo: async () => {
          throw new Error("R2 delete transient error");
        },
        logger: {
          warn: (...args) => warnings.push(args.join(" ")),
        },
      }
    );

    assert.equal(
      result.hlsUrl,
      "https://cdn.example.com/videos/vid_warn/master.m3u8"
    );
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /Failed to delete raw R2 object/);
  } finally {
    await fs.promises.rm(tmpRoot, { recursive: true, force: true });
  }
});

test("handleJobFailed marks Video failed only on final exhausted attempt", async () => {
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

  const finalExhausted = await handleJobFailed(
    { data: { videoId: "vid_3" }, attemptsMade: 3, opts: { attempts: 3 } },
    new Error("FFmpeg exited with code 1"),
    { VideoModel: MockVideo }
  );
  assert.equal(finalExhausted, true);
  assert.equal(updates.length, 1);
  assert.deepEqual(updates[0], {
    id: "vid_3",
    update: {
      $set: {
        status: "failed",
        errorMessage: "FFmpeg exited with code 1",
      },
    },
  });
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
