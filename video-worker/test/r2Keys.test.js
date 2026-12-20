import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import test from "node:test";
import assert from "node:assert/strict";
import {
  VIDEOS_ROOT,
  THUMBNAILS_PREFIX,
  DEFAULT_RAW_FILENAME,
  sanitizeFilename,
  isValidVideoId,
  buildRawVideoKey,
  buildHlsPrefix,
  buildHlsManifestKey,
  buildVideoDeletionPrefix,
  isValidStorageKey,
  isValidRawVideoKey,
  isValidHlsManifestKey,
  isValidThumbnailKey,
  isValidVideoDeletionPrefix,
  resolvePublicAssetUrl,
} from "../src/r2Keys.js";

const VALID_ID = "65f000000000000000000123";
const __dirname = path.dirname(fileURLToPath(import.meta.url));

test("worker r2Keys exports match backend r2Keys byte-for-byte", () => {
  const workerSrc = fs.readFileSync(
    path.resolve(__dirname, "../src/r2Keys.js"),
    "utf8"
  );
  const backendSrc = fs.readFileSync(
    path.resolve(__dirname, "../../backend/src/utils/r2Keys.js"),
    "utf8"
  );
  assert.equal(workerSrc, backendSrc);
});

test("worker r2Keys builders and validators enforce unified layout", () => {
  assert.equal(VIDEOS_ROOT, "videos");
  assert.equal(THUMBNAILS_PREFIX, "videos/thumbnails/");
  assert.equal(DEFAULT_RAW_FILENAME, "source.mp4");

  assert.equal(isValidVideoId(VALID_ID), true);
  assert.equal(isValidVideoId("thumbnail"), false);
  assert.equal(isValidVideoId("thumbnails"), false);

  assert.equal(sanitizeFilename("../../My Clip (1).mp4"), "My-Clip-1.mp4");
  assert.equal(
    buildRawVideoKey(VALID_ID, "../../My Clip (1).mp4"),
    `videos/${VALID_ID}/raw/My-Clip-1.mp4`
  );
  assert.equal(buildHlsPrefix(VALID_ID), `videos/${VALID_ID}/hls`);
  assert.equal(buildHlsManifestKey(VALID_ID), `videos/${VALID_ID}/hls/master.m3u8`);
  assert.equal(buildVideoDeletionPrefix(VALID_ID), `videos/${VALID_ID}/`);

  assert.equal(isValidStorageKey(`videos/${VALID_ID}/raw/clip.mp4`), true);
  assert.equal(isValidStorageKey(`videos/${VALID_ID}/hls/master.m3u8`), true);
  assert.equal(isValidStorageKey("videos/thumbnails/t.jpg"), true);
  assert.equal(isValidStorageKey(`hls/${VALID_ID}/master.m3u8`), false);
  assert.equal(isValidStorageKey(`raw/${VALID_ID}/original.mp4`), false);
  assert.equal(isValidRawVideoKey(`videos/${VALID_ID}/raw/clip.mp4`, VALID_ID), true);
  assert.equal(isValidHlsManifestKey(`videos/${VALID_ID}/hls/master.m3u8`, VALID_ID), true);
  assert.equal(isValidThumbnailKey("videos/thumbnails/t.jpg"), true);
  assert.equal(isValidVideoDeletionPrefix(`videos/${VALID_ID}/`), true);
  assert.equal(isValidVideoDeletionPrefix("videos/thumbnails/"), false);

  assert.equal(
    resolvePublicAssetUrl(`/videos/${VALID_ID}/hls/master.m3u8`, {
      R2_PUBLIC_URL: "https://cdn.example.com/",
    }),
    `https://cdn.example.com/videos/${VALID_ID}/hls/master.m3u8`
  );
  assert.equal(resolvePublicAssetUrl(null, { R2_PUBLIC_URL: "https://cdn.example.com" }), null);
});
