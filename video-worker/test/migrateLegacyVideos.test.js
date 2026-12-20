import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import {
  extractHashtags,
  inferMimeType,
  deriveR2KeyFromUrl,
  hasLegacyFields,
  isAlreadyMigratedReady,
  resolveLegacyVideoSource,
  resolveLegacyThumbnailKey,
  buildMigrationUpdate,
  buildCleanupOnlyUpdate,
  migrateSingleVideo,
  parseArgs,
} from "../src/scripts/migrateLegacyVideos.js";
import {
  isValidHlsManifestKey,
  isValidRawVideoKey,
  isValidThumbnailKey,
} from "../src/r2Keys.js";

const VID_1 = "6a30f0caf89b6708cf12a314";
const OWNER_1 = "6a30f0caf89b6708cf12a313";
const R2_PUBLIC_URL = "https://pub-a2307706a23440ddad2e9633ec900032.r2.dev";

const createLegacyDoc = (overrides = {}) => ({
  _id: VID_1,
  videoFile: `${R2_PUBLIC_URL}/videos/raw/1781885112659-63628077-85a2-4479-a029-72b655e3db6f.mp4`,
  videoPublicId: "videos/raw/1781885112659-63628077-85a2-4479-a029-72b655e3db6f.mp4",
  owner: OWNER_1,
  title: "BlogX Project Video",
  description: "This video is the showcase video of BlogX Project #NodeJS #WebDev",
  duration: 56.8,
  views: 4,
  isPublished: true,
  createdAt: new Date("2026-06-19T16:06:14.736Z"),
  updatedAt: new Date("2026-12-12T17:10:52.427Z"),
  __v: 0,
  thumbnail: `${R2_PUBLIC_URL}/videos/thumbnails/1781885112663-70c39ae9-d3b4-4c44-a748-48f03cb44aad.png`,
  thumbnailKey: "videos/thumbnails/1781885112663-70c39ae9-d3b4-4c44-a748-48f03cb44aad.png",
  ...overrides,
});

test("extractHashtags extracts normalized unique lowercase hashtags", () => {
  assert.deepEqual(
    extractHashtags("My #Aoi Edit", "Check (#Todo) #design #aoi #music!"),
    ["aoi", "todo", "design", "music"]
  );
  assert.deepEqual(extractHashtags("No tags here", ""), []);
});

test("inferMimeType prefers valid video/* explicit mime and falls back to extension", () => {
  assert.equal(inferMimeType("video.mov", "video/quicktime; charset=binary"), "video/quicktime");
  assert.equal(inferMimeType("video.webm", "application/octet-stream"), "video/webm");
  assert.equal(inferMimeType("video.unknown"), "video/mp4");
});

test("deriveR2KeyFromUrl extracts relative key only for matching R2_PUBLIC_URL origin", () => {
  assert.equal(
    deriveR2KeyFromUrl(
      `${R2_PUBLIC_URL}/videos/raw/my%20clip.mp4`,
      R2_PUBLIC_URL
    ),
    "videos/raw/my clip.mp4"
  );
  assert.equal(
    deriveR2KeyFromUrl("https://other.example.com/videos/raw/clip.mp4", R2_PUBLIC_URL),
    null
  );
  assert.equal(
    deriveR2KeyFromUrl(`${R2_PUBLIC_URL}/videos/../secret.mp4`, R2_PUBLIC_URL),
    null
  );
});

test("resolveLegacyVideoSource and resolveLegacyThumbnailKey derive canonical keys", () => {
  const doc = createLegacyDoc();
  const source = resolveLegacyVideoSource(doc, { publicUrl: R2_PUBLIC_URL });

  assert.equal(
    source.r2Key,
    "videos/raw/1781885112659-63628077-85a2-4479-a029-72b655e3db6f.mp4"
  );
  assert.equal(
    source.canonicalRawKey,
    `videos/${VID_1}/raw/1781885112659-63628077-85a2-4479-a029-72b655e3db6f.mp4`
  );
  assert.equal(isValidRawVideoKey(source.canonicalRawKey, VID_1), true);

  const thumb = resolveLegacyThumbnailKey(
    createLegacyDoc({ thumbnailKey: undefined }),
    { publicUrl: R2_PUBLIC_URL }
  );
  assert.equal(
    thumb,
    "videos/thumbnails/1781885112663-70c39ae9-d3b4-4c44-a748-48f03cb44aad.png"
  );
  assert.equal(isValidThumbnailKey(thumb), true);
});

test("resolveLegacyVideoSource falls back to videoFile URL when videoPublicId is missing", () => {
  const externalUrl = "https://cdn.example.com/legacy/demo%20video.mp4";
  const doc = createLegacyDoc({ videoPublicId: undefined, videoFile: externalUrl });
  const source = resolveLegacyVideoSource(doc, { publicUrl: R2_PUBLIC_URL });

  assert.equal(source.r2Key, null);
  assert.equal(source.downloadUrl, externalUrl);
  assert.equal(source.canonicalRawKey, `videos/${VID_1}/raw/demo-video.mp4`);
});

test("parseArgs validates flags and rejects invalid values", () => {
  assert.deepEqual(
    parseArgs(["--dry-run", "--id", VID_1, "--limit", "5", "--delete-old-raw", "--force"]),
    {
      dryRun: true,
      id: VID_1,
      limit: 5,
      deleteOldRaw: true,
      force: true,
      help: false,
    }
  );
  assert.throws(() => parseArgs(["--id", "bad-id"]), /valid 24-hex ObjectId/);
  assert.throws(() => parseArgs(["--limit", "0"]), /positive integer/);
  assert.throws(() => parseArgs(["--unknown"]), /Unknown CLI argument/);
});

test("buildMigrationUpdate matches new Video schema and unsets legacy fields", () => {
  const doc = createLegacyDoc();
  const startedAt = new Date("2026-12-20T18:17:55.551Z");
  const completedAt = new Date("2026-12-20T18:18:20.092Z");
  const canonicalRawKey = `videos/${VID_1}/raw/1781885112659-63628077-85a2-4479-a029-72b655e3db6f.mp4`;
  const hlsManifestKey = `videos/${VID_1}/hls/master.m3u8`;

  const update = buildMigrationUpdate({
    doc,
    canonicalRawKey,
    thumbnailKey: doc.thumbnailKey,
    mimeType: "video/mp4",
    sizeBytes: 14193283,
    transcodeResult: {
      width: 1280,
      height: 720,
      durationSec: 63.539909,
      availableResolutions: [720, 480, 360],
    },
    hlsManifestKey,
    startedAt,
    completedAt,
  });

  assert.deepEqual(update.$set, {
    thumbnailKey: doc.thumbnailKey,
    status: "READY",
    source: {
      s3Key: canonicalRawKey,
      mimeType: "video/mp4",
      sizeBytes: 14193283,
      durationSec: 63.539909,
      isWebPlayable: true,
      height: 720,
      width: 1280,
    },
    playback: {
      hlsManifestKey,
      availableResolutions: [720, 480, 360],
      packaging: "CMAF",
    },
    processing: {
      jobId: `migration-${VID_1}`,
      progress: 100,
      error: null,
      startedAt,
      completedAt,
    },
    hashtags: ["nodejs", "webdev"],
    duration: 63.539909,
  });

  assert.deepEqual(update.$unset, {
    videoFile: "",
    videoPublicId: "",
    thumbnail: "",
    rawUrl: "",
    thumbnailPublicId: "",
  });

  assert.equal(isValidRawVideoKey(update.$set.source.s3Key, VID_1), true);
  assert.equal(isValidHlsManifestKey(update.$set.playback.hlsManifestKey, VID_1), true);
});

test("migrateSingleVideo downloads from R2, transcodes, uploads HLS, copies raw, updates DB, and optionally deletes old raw", async () => {
  const tmpRoot = await fs.promises.mkdtemp(path.join(os.tmpdir(), "novaplay-mig-test-"));
  const calls = [];
  const dbUpdates = [];
  let createdWorkDir = null;

  try {
    const doc = createLegacyDoc();
    const result = await migrateSingleVideo(doc, {
      VideoModel: {
        updateOne: async (filter, update) => {
          calls.push("dbUpdate");
          dbUpdates.push({ filter, update });
        },
      },
      r2Client: { send: async () => ({}) },
      r2Config: { bucketName: "novaplay-bucket", publicUrl: R2_PUBLIC_URL },
      tmpDir: tmpRoot,
      deleteOldRaw: true,
      logger: { log: () => {}, warn: () => {}, error: () => {} },
      downloadRawVideoFn: async ({ r2Key, destPath }) => {
        calls.push(`download:${r2Key}`);
        createdWorkDir = path.dirname(destPath);
        await fs.promises.writeFile(destPath, Buffer.alloc(2048, 1));
        return destPath;
      },
      transcodeFn: async ({ inputPath, hlsDir }) => {
        calls.push("transcode");
        assert.ok(fs.existsSync(inputPath));
        await fs.promises.mkdir(hlsDir, { recursive: true });
        await fs.promises.writeFile(path.join(hlsDir, "master.m3u8"), "#EXTM3U");
        return {
          width: 1280,
          height: 720,
          durationSec: 56.8,
          availableResolutions: [720, 480, 360],
        };
      },
      uploadHlsFn: async ({ videoId }) => {
        calls.push("uploadHls");
        return { hlsManifestKey: `videos/${videoId}/hls/master.m3u8` };
      },
      copyRawFn: async ({ sourceKey, destKey }) => {
        calls.push(`copyRaw:${sourceKey}->${destKey}`);
        return destKey;
      },
      deleteRawFn: async ({ r2Key }) => {
        calls.push(`deleteRaw:${r2Key}`);
        return r2Key;
      },
    });

    assert.equal(result.status, "migrated");
    assert.equal(result.sizeBytes, 2048);
    assert.equal(
      result.canonicalRawKey,
      `videos/${VID_1}/raw/1781885112659-63628077-85a2-4479-a029-72b655e3db6f.mp4`
    );
    assert.deepEqual(calls, [
      "download:videos/raw/1781885112659-63628077-85a2-4479-a029-72b655e3db6f.mp4",
      "transcode",
      "uploadHls",
      `copyRaw:videos/raw/1781885112659-63628077-85a2-4479-a029-72b655e3db6f.mp4->videos/${VID_1}/raw/1781885112659-63628077-85a2-4479-a029-72b655e3db6f.mp4`,
      "dbUpdate",
      "deleteRaw:videos/raw/1781885112659-63628077-85a2-4479-a029-72b655e3db6f.mp4",
    ]);

    assert.equal(dbUpdates.length, 1);
    assert.deepEqual(dbUpdates[0].filter, { _id: VID_1 });
    assert.equal(dbUpdates[0].update.$set.status, "READY");
    assert.equal("videoFile" in dbUpdates[0].update.$unset, true);
    assert.equal("videoPublicId" in dbUpdates[0].update.$unset, true);
    assert.equal("thumbnail" in dbUpdates[0].update.$unset, true);
    assert.equal(fs.existsSync(createdWorkDir), false);
  } finally {
    await fs.promises.rm(tmpRoot, { recursive: true, force: true });
  }
});

test("migrateSingleVideo falls back to HTTP download and uploads canonical raw when R2 key is missing", async () => {
  const tmpRoot = await fs.promises.mkdtemp(path.join(os.tmpdir(), "novaplay-mig-http-"));
  const calls = [];

  try {
    const doc = createLegacyDoc();
    const result = await migrateSingleVideo(doc, {
      VideoModel: { updateOne: async () => calls.push("dbUpdate") },
      r2Client: { send: async () => ({}) },
      r2Config: { bucketName: "novaplay-bucket", publicUrl: R2_PUBLIC_URL },
      tmpDir: tmpRoot,
      logger: { log: () => {}, warn: () => {}, error: () => {} },
      downloadRawVideoFn: async () => {
        const err = new Error("Not found");
        err.name = "NoSuchKey";
        throw err;
      },
      downloadHttpFn: async ({ url, destPath }) => {
        calls.push(`http:${url}`);
        await fs.promises.writeFile(destPath, Buffer.alloc(1024, 2));
        return { contentType: "video/mp4" };
      },
      transcodeFn: async () => {
        calls.push("transcode");
        return { width: 640, height: 360, durationSec: 12.5, availableResolutions: [360] };
      },
      uploadHlsFn: async ({ videoId }) => {
        calls.push("uploadHls");
        return { hlsManifestKey: `videos/${videoId}/hls/master.m3u8` };
      },
      copyRawFn: async () => {
        throw new Error("copyRawFn should not be called for HTTP-downloaded video");
      },
      uploadRawFn: async ({ key, sizeBytes }) => {
        calls.push(`uploadRaw:${key}:${sizeBytes}`);
        return key;
      },
      deleteRawFn: async () => {
        throw new Error("deleteRawFn should not be called when deleteOldRaw is false");
      },
    });

    assert.equal(result.status, "migrated");
    assert.deepEqual(calls, [
      `http:${doc.videoFile}`,
      "transcode",
      "uploadHls",
      `uploadRaw:videos/${VID_1}/raw/1781885112659-63628077-85a2-4479-a029-72b655e3db6f.mp4:1024`,
      "dbUpdate",
    ]);
  } finally {
    await fs.promises.rm(tmpRoot, { recursive: true, force: true });
  }
});

test("migrateSingleVideo cleans legacy fields without re-transcoding when already READY", async () => {
  const doc = {
    _id: VID_1,
    status: "READY",
    source: { s3Key: `videos/${VID_1}/raw/clip.mp4` },
    playback: {
      hlsManifestKey: `videos/${VID_1}/hls/master.m3u8`,
      availableResolutions: [720],
      packaging: "CMAF",
      thumbnailKey: "videos/thumbnails/old.png",
    },
    videoFile: `${R2_PUBLIC_URL}/videos/raw/clip.mp4`,
  };

  assert.equal(isAlreadyMigratedReady(doc, VID_1), true);
  assert.equal(hasLegacyFields(doc), true);

  const updates = [];
  const res = await migrateSingleVideo(doc, {
    VideoModel: {
      updateOne: async (filter, update) => updates.push({ filter, update }),
    },
    r2Config: { publicUrl: R2_PUBLIC_URL },
    transcodeFn: async () => {
      throw new Error("Should not re-transcode already READY document");
    },
  });

  assert.equal(res.status, "cleaned");
  assert.equal(updates.length, 1);
  assert.deepEqual(updates[0].update, buildCleanupOnlyUpdate(doc));
  assert.equal("thumbnailKey" in updates[0].update.$set.playback, false);
});

test("migrateSingleVideo skips R2/DB mutations in dryRun mode", async () => {
  const res = await migrateSingleVideo(createLegacyDoc(), {
    dryRun: true,
    r2Config: { publicUrl: R2_PUBLIC_URL },
    downloadRawVideoFn: async () => {
      throw new Error("Should not download during dryRun");
    },
    VideoModel: {
      updateOne: async () => {
        throw new Error("Should not update DB during dryRun");
      },
    },
  });

  assert.equal(res.status, "dry-run");
  assert.equal(res.hasLegacyFields, true);
  assert.equal(
    res.canonicalRawKey,
    `videos/${VID_1}/raw/1781885112659-63628077-85a2-4479-a029-72b655e3db6f.mp4`
  );
});

test("migrateSingleVideo cleans up temp dir and leaves DB untouched when transcode fails", async () => {
  const tmpRoot = await fs.promises.mkdtemp(path.join(os.tmpdir(), "novaplay-mig-fail-"));
  let createdWorkDir = null;
  let dbUpdated = false;
  let rawCopied = false;

  try {
    await assert.rejects(
      () =>
        migrateSingleVideo(createLegacyDoc(), {
          tmpDir: tmpRoot,
          r2Client: { send: async () => ({}) },
          r2Config: { bucketName: "novaplay-bucket", publicUrl: R2_PUBLIC_URL },
          logger: { log: () => {}, warn: () => {}, error: () => {} },
          downloadRawVideoFn: async ({ destPath }) => {
            createdWorkDir = path.dirname(destPath);
            await fs.promises.writeFile(destPath, Buffer.alloc(512, 3));
          },
          transcodeFn: async () => {
            throw new Error("ffmpeg crashed");
          },
          copyRawFn: async () => {
            rawCopied = true;
          },
          VideoModel: {
            updateOne: async () => {
              dbUpdated = true;
            },
          },
        }),
      /ffmpeg crashed/
    );

    assert.equal(rawCopied, false);
    assert.equal(dbUpdated, false);
    assert.equal(fs.existsSync(createdWorkDir), false);
  } finally {
    await fs.promises.rm(tmpRoot, { recursive: true, force: true });
  }
});
