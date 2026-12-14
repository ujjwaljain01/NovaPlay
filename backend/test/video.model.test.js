import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { Video } from "../src/models/video.model.js";

const oid = (hexSuffix) =>
  new mongoose.Types.ObjectId(hexSuffix.padStart(24, "0"));

test("Video schema enforces uppercase status enum and initializes relative-key subdocuments", () => {
  const owner = oid("101");
  const draft = new Video({
    owner,
    status: "UPLOADING",
    source: {
      s3Key: "raw/123/original.mp4",
      mimeType: "video/mp4",
      sizeBytes: 1024,
    },
  });

  assert.equal(draft.validateSync(), undefined);
  assert.equal(draft.status, "UPLOADING");
  assert.equal(draft.source.s3Key, "raw/123/original.mp4");
  assert.equal(draft.source.isWebPlayable, false);
  assert.equal(draft.playback.hlsManifestKey, null);
  assert.equal(draft.playback.packaging, "CMAF");
  assert.deepEqual(draft.playback.availableResolutions, []);
  assert.equal(draft.processing.progress, 0);
  assert.equal(draft.processing.error, null);

  const invalidStatus = new Video({
    owner,
    status: "uploading",
  });
  const err = invalidStatus.validateSync();
  assert.ok(err?.errors?.status);
});

test("Video schema rejects full HTTP URLs in relative-key fields", () => {
  const doc = new Video({
    owner: oid("102"),
    status: "PROCESSING",
    source: {
      s3Key: "https://cdn.example.com/raw/123/original.mp4",
    },
    playback: {
      hlsManifestKey: "https://cdn.example.com/hls/123/master.m3u8",
      thumbnailKey: "https://cdn.example.com/videos/thumbnails/t.jpg",
    },
  });

  const err = doc.validateSync();
  assert.ok(err?.errors?.["source.s3Key"]);
  assert.ok(err?.errors?.["playback.hlsManifestKey"]);
  assert.ok(err?.errors?.["playback.thumbnailKey"]);
});

test("Video schema preserves legacy videoFile records and validates READY CMAF records without videoFile", () => {
  const owner = oid("103");

  const legacyMissing = new Video({ owner });
  const legacyErr = legacyMissing.validateSync();
  assert.ok(legacyErr?.errors?.videoFile);
  assert.ok(legacyErr?.errors?.thumbnail);
  assert.ok(legacyErr?.errors?.title);
  assert.ok(legacyErr?.errors?.description);
  assert.ok(legacyErr?.errors?.duration);

  const legacyValid = new Video({
    owner,
    videoFile: "https://cdn.example.com/videos/raw/legacy.mp4",
    thumbnail: "https://cdn.example.com/videos/thumbnails/legacy.jpg",
    title: "Legacy Video",
    description: "Legacy Description",
    duration: 90,
  });
  assert.equal(legacyValid.validateSync(), undefined);

  const readyCmaf = new Video({
    owner,
    status: "READY",
    title: "CMAF Video",
    description: "CMAF Description",
    source: {
      s3Key: "raw/456/original.mp4",
      durationSec: 60,
      width: 1920,
      height: 1080,
      isWebPlayable: true,
    },
    playback: {
      hlsManifestKey: "hls/456/master.m3u8",
      thumbnailKey: "videos/thumbnails/456.jpg",
      availableResolutions: [1080, 720, 480, 360],
      packaging: "CMAF",
    },
    processing: {
      jobId: "job-1",
      progress: 100,
    },
  });
  assert.equal(readyCmaf.validateSync(), undefined);

  const readyMissingMedia = new Video({ owner, status: "READY" });
  const readyErr = readyMissingMedia.validateSync();
  assert.ok(readyErr?.errors?.videoFile);
  assert.ok(readyErr?.errors?.title);
});
