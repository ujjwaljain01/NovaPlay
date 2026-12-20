import test from "node:test";
import assert from "node:assert/strict";
import {
  PUBLIC_VIDEO_STATUS_FILTER,
  resolveFallbackVideoUrl,
  attachResolvedVideoUrls,
  attachResolvedFeedItemUrls,
} from "../src/utils/videoMedia.js";

const VALID_ID = "65f000000000000000000123";
const ENV = { R2_PUBLIC_URL: "https://cdn.novaplay.example/" };

test("PUBLIC_VIDEO_STATUS_FILTER restricts public feeds strictly to READY", () => {
  assert.equal(PUBLIC_VIDEO_STATUS_FILTER, "READY");
});

test("resolveFallbackVideoUrl returns URL only when source.isWebPlayable is true and s3Key exists", () => {
  assert.equal(
    resolveFallbackVideoUrl(
      {
        source: {
          s3Key: `videos/${VALID_ID}/raw/clip.mp4`,
          isWebPlayable: true,
        },
      },
      ENV
    ),
    `https://cdn.novaplay.example/videos/${VALID_ID}/raw/clip.mp4`
  );

  assert.equal(
    resolveFallbackVideoUrl(
      {
        source: {
          s3Key: `videos/${VALID_ID}/raw/clip.mp4`,
          isWebPlayable: false,
        },
      },
      ENV
    ),
    null
  );

  assert.equal(
    resolveFallbackVideoUrl({ source: { s3Key: null, isWebPlayable: true } }, ENV),
    null
  );

  assert.equal(resolveFallbackVideoUrl(null, ENV), null);
});

test("attachResolvedVideoUrls emits unified payload and strips legacy aliases", () => {
  const resolved = attachResolvedVideoUrls(
    {
      _id: VALID_ID,
      status: "READY",
      thumbnailKey: "videos/thumbnails/t1.jpg",
      thumbnail: "https://legacy.example/should-be-dropped.jpg",
      videoFile: "https://legacy.example/video.mp4",
      rawUrl: "https://legacy.example/raw.mp4",
      videoPublicId: "raw/old/original.mp4",
      thumbnailPublicId: "videos/thumbnails/old.jpg",
      source: {
        s3Key: `videos/${VALID_ID}/raw/clip.mp4`,
        isWebPlayable: true,
        durationSec: 120,
      },
      playback: {
        hlsManifestKey: `videos/${VALID_ID}/hls/master.m3u8`,
        thumbnailKey: "videos/thumbnails/legacy-nested.jpg",
        availableResolutions: [1080, 720, 480],
      },
    },
    ENV
  );

  assert.equal(resolved.thumbnailKey, "videos/thumbnails/t1.jpg");
  assert.equal(resolved.thumbnailUrl, "https://cdn.novaplay.example/videos/thumbnails/t1.jpg");
  assert.equal(
    resolved.hlsUrl,
    `https://cdn.novaplay.example/videos/${VALID_ID}/hls/master.m3u8`
  );
  assert.equal(
    resolved.fallbackVideoUrl,
    `https://cdn.novaplay.example/videos/${VALID_ID}/raw/clip.mp4`
  );
  assert.equal(resolved.status, "READY");
  assert.deepEqual(resolved.availableResolutions, [1080, 720, 480]);
  assert.equal(resolved.duration, 120);

  assert.equal("thumbnail" in resolved, false);
  assert.equal("rawUrl" in resolved, false);
  assert.equal("videoFile" in resolved, false);
  assert.equal("videoPublicId" in resolved, false);
  assert.equal("thumbnailPublicId" in resolved, false);
  assert.equal("thumbnailKey" in resolved.playback, false);
});

test("attachResolvedVideoUrls resolves missing thumbnailKey and manifest key strictly to null", () => {
  const resolved = attachResolvedVideoUrls(
    {
      _id: VALID_ID,
      status: "PROCESSING",
      thumbnailKey: null,
      source: {
        s3Key: `videos/${VALID_ID}/raw/clip.mp4`,
        isWebPlayable: true,
      },
      playback: {
        hlsManifestKey: null,
        availableResolutions: [],
      },
    },
    ENV
  );

  assert.equal(resolved.thumbnailKey, null);
  assert.equal(resolved.thumbnailUrl, null);
  assert.equal(resolved.hlsUrl, null);
  assert.equal(
    resolved.fallbackVideoUrl,
    `https://cdn.novaplay.example/videos/${VALID_ID}/raw/clip.mp4`
  );
  assert.deepEqual(resolved.availableResolutions, []);
});

test("attachResolvedFeedItemUrls resolves only video entries and ignores tweets", () => {
  const tweet = { _id: "t1", feedType: "tweet", content: "hello" };
  assert.equal(attachResolvedFeedItemUrls(tweet, ENV), tweet);

  const video = attachResolvedFeedItemUrls(
    {
      _id: VALID_ID,
      feedType: "video",
      status: "READY",
      thumbnailKey: "videos/thumbnails/feed.jpg",
      source: { s3Key: `videos/${VALID_ID}/raw/clip.mp4`, isWebPlayable: true },
      playback: { hlsManifestKey: `videos/${VALID_ID}/hls/master.m3u8` },
    },
    ENV
  );

  assert.equal(
    video.thumbnailUrl,
    "https://cdn.novaplay.example/videos/thumbnails/feed.jpg"
  );
});
