import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { Video } from "../src/models/video.model.js";

const oid = (hexSuffix) =>
  new mongoose.Types.ObjectId(hexSuffix.padStart(24, "0"));

test("Video schema enforces uppercase status enum and initializes unified relative-key fields", () => {
  const owner = oid("101");
  const videoId = oid("a01");
  const draft = new Video({
    _id: videoId,
    owner,
    status: "UPLOADING",
    source: {
      s3Key: `videos/${videoId}/raw/source.mp4`,
      mimeType: "video/mp4",
      sizeBytes: 1024,
    },
  });

  assert.equal(draft.validateSync(), undefined);
  assert.equal(draft.status, "UPLOADING");
  assert.equal(draft.thumbnailKey, null);
  assert.equal(draft.source.s3Key, `videos/${videoId}/raw/source.mp4`);
  assert.equal(draft.source.isWebPlayable, false);
  assert.equal(draft.playback.hlsManifestKey, null);
  assert.equal(draft.playback.packaging, "CMAF");
  assert.deepEqual(draft.playback.availableResolutions, []);
  assert.equal(draft.processing.progress, 0);
  assert.equal(draft.processing.error, null);
  assert.equal("thumbnailKey" in draft.playback.toObject(), false);

  const invalidStatus = new Video({
    _id: oid("a02"),
    owner,
    status: "uploading",
    source: { s3Key: `videos/${oid("a02")}/raw/source.mp4` },
  });
  const err = invalidStatus.validateSync();
  assert.ok(err?.errors?.status);
});

test("Video schema rejects full URLs, duplicate slashes, traversal, and legacy prefixes in storage key fields", () => {
  const videoId = oid("a03");
  const otherId = oid("a04");

  const fullUrlDoc = new Video({
    _id: videoId,
    owner: oid("102"),
    status: "PROCESSING",
    thumbnailKey: "https://cdn.example.com/videos/thumbnails/t.jpg",
    source: {
      s3Key: `https://cdn.example.com/videos/${videoId}/raw/clip.mp4`,
    },
    playback: {
      hlsManifestKey: `https://cdn.example.com/videos/${videoId}/hls/master.m3u8`,
    },
  });

  const urlErr = fullUrlDoc.validateSync();
  assert.ok(urlErr?.errors?.thumbnailKey);
  assert.ok(urlErr?.errors?.["source.s3Key"]);
  assert.ok(urlErr?.errors?.["playback.hlsManifestKey"]);

  const traversalDoc = new Video({
    _id: videoId,
    owner: oid("102"),
    status: "PROCESSING",
    thumbnailKey: "videos/thumbnails/../secret.jpg",
    source: {
      s3Key: `videos//${videoId}/raw/clip.mp4`,
    },
    playback: {
      hlsManifestKey: `videos/${otherId}/hls/master.m3u8`,
    },
  });

  const travErr = traversalDoc.validateSync();
  assert.ok(travErr?.errors?.thumbnailKey);
  assert.ok(travErr?.errors?.["source.s3Key"]);
  assert.ok(travErr?.errors?.["playback.hlsManifestKey"]);

  const legacyPrefixDoc = new Video({
    _id: videoId,
    owner: oid("102"),
    status: "PROCESSING",
    source: { s3Key: `raw/${videoId}/original.mp4` },
    playback: { hlsManifestKey: `hls/${videoId}/master.m3u8` },
  });

  const legacyErr = legacyPrefixDoc.validateSync();
  assert.ok(legacyErr?.errors?.["source.s3Key"]);
  assert.ok(legacyErr?.errors?.["playback.hlsManifestKey"]);
});

test("Video schema allows READY videos with root thumbnailKey set or null and requires title/description/durationSec/hlsManifestKey", () => {
  const owner = oid("103");
  const videoIdWithThumb = oid("b01");
  const videoIdNoThumb = oid("b02");

  const readyWithThumb = new Video({
    _id: videoIdWithThumb,
    owner,
    status: "READY",
    title: "CMAF Video",
    description: "CMAF Description",
    thumbnailKey: "videos/thumbnails/456.jpg",
    source: {
      s3Key: `videos/${videoIdWithThumb}/raw/clip.mp4`,
      durationSec: 60,
      width: 1920,
      height: 1080,
      isWebPlayable: true,
    },
    playback: {
      hlsManifestKey: `videos/${videoIdWithThumb}/hls/master.m3u8`,
      availableResolutions: [1080, 720, 480, 360],
      packaging: "CMAF",
    },
    processing: { jobId: "job-1", progress: 100 },
  });
  assert.equal(readyWithThumb.validateSync(), undefined);

  const readyWithoutThumb = new Video({
    _id: videoIdNoThumb,
    owner,
    status: "READY",
    title: "No Thumb Video",
    description: "Uses placeholder image",
    thumbnailKey: null,
    source: {
      s3Key: `videos/${videoIdNoThumb}/raw/clip.mp4`,
      durationSec: 45,
      isWebPlayable: true,
    },
    playback: {
      hlsManifestKey: `videos/${videoIdNoThumb}/hls/master.m3u8`,
      availableResolutions: [720, 480],
    },
  });
  assert.equal(readyWithoutThumb.validateSync(), undefined);

  const readyMissingRequired = new Video({
    _id: oid("b03"),
    owner,
    status: "READY",
    source: { s3Key: `videos/${oid("b03")}/raw/clip.mp4` },
  });
  const readyErr = readyMissingRequired.validateSync();
  assert.ok(readyErr?.errors?.title);
  assert.ok(readyErr?.errors?.description);
  assert.ok(readyErr?.errors?.["source.durationSec"]);
  assert.ok(readyErr?.errors?.["playback.hlsManifestKey"]);
  assert.equal(readyErr?.errors?.thumbnailKey, undefined);
});
