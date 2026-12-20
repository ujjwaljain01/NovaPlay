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
} from "../src/utils/r2Keys.js";

const VALID_ID = "65f000000000000000000123";
const OTHER_ID = "65f000000000000000000456";

test("exports canonical constants", () => {
  assert.equal(VIDEOS_ROOT, "videos");
  assert.equal(THUMBNAILS_PREFIX, "videos/thumbnails/");
  assert.equal(DEFAULT_RAW_FILENAME, "source.mp4");
});

test("isValidVideoId accepts 24-hex ObjectId and rejects reserved/unsafe values", () => {
  assert.equal(isValidVideoId(VALID_ID), true);
  assert.equal(isValidVideoId(VALID_ID.toUpperCase()), true);

  for (const invalid of [
    "",
    "   ",
    null,
    undefined,
    "thumbnail",
    "thumbnails",
    "THUMBNAILS",
    "short",
    "../65f000000000000000000123",
    "65f000000000000000000123/raw",
    "65f000000000000000000123\\raw",
    "zzzzzzzzzzzzzzzzzzzzzzzz",
  ]) {
    assert.equal(isValidVideoId(invalid), false, `expected invalid: ${String(invalid)}`);
  }
});

test("sanitizeFilename strips path separators and normalizes unsafe characters", () => {
  assert.equal(
    sanitizeFilename("../../My Raw Clip (1).mp4"),
    "My-Raw-Clip-1.mp4"
  );
  assert.equal(
    sanitizeFilename("C:\\Users\\demo\\Holiday 2026!.MP4"),
    "Holiday-2026.mp4"
  );
  assert.equal(sanitizeFilename("no-extension"), "no-extension.mp4");
  assert.equal(sanitizeFilename("..."), DEFAULT_RAW_FILENAME);
  assert.equal(sanitizeFilename(""), DEFAULT_RAW_FILENAME);
  assert.equal(sanitizeFilename(null), DEFAULT_RAW_FILENAME);
});

test("key builders produce canonical unified R2 layout and guard invalid videoId", () => {
  assert.equal(
    buildRawVideoKey(VALID_ID, "../../My Raw Clip (1).mp4"),
    `videos/${VALID_ID}/raw/My-Raw-Clip-1.mp4`
  );
  assert.equal(
    buildRawVideoKey(VALID_ID),
    `videos/${VALID_ID}/raw/${DEFAULT_RAW_FILENAME}`
  );
  assert.equal(buildHlsPrefix(VALID_ID), `videos/${VALID_ID}/hls`);
  assert.equal(buildHlsManifestKey(VALID_ID), `videos/${VALID_ID}/hls/master.m3u8`);
  assert.equal(buildVideoDeletionPrefix(VALID_ID), `videos/${VALID_ID}/`);

  for (const badId of ["", "thumbnail", "thumbnails", "../bad", "not-an-id"]) {
    assert.throws(() => buildRawVideoKey(badId, "clip.mp4"));
    assert.throws(() => buildHlsPrefix(badId));
    assert.throws(() => buildHlsManifestKey(badId));
    assert.throws(() => buildVideoDeletionPrefix(badId));
  }
});

test("isValidStorageKey accepts canonical keys and rejects URLs, duplicate slashes, backslashes, and traversal", () => {
  assert.equal(isValidStorageKey(`videos/${VALID_ID}/raw/clip.mp4`), true);
  assert.equal(isValidStorageKey(`videos/${VALID_ID}/hls/master.m3u8`), true);
  assert.equal(isValidStorageKey(`videos/${VALID_ID}/hls/720p_seg_001.m4s`), true);
  assert.equal(isValidStorageKey("videos/thumbnails/17000000-uuid.jpg"), true);

  assert.equal(
    isValidStorageKey(`videos/${VALID_ID}/raw/clip.mp4`, { allowedVideoId: VALID_ID }),
    true
  );
  assert.equal(
    isValidStorageKey(`videos/${VALID_ID}/raw/clip.mp4`, { allowedVideoId: OTHER_ID }),
    false
  );
  assert.equal(
    isValidStorageKey("videos/thumbnails/t.jpg", { allowedVideoId: VALID_ID }),
    false
  );

  for (const badKey of [
    "",
    `raw/${VALID_ID}/original.mp4`,
    `hls/${VALID_ID}/master.m3u8`,
    `https://cdn.example.com/videos/${VALID_ID}/hls/master.m3u8`,
    `http://cdn.example.com/videos/thumbnails/a.jpg`,
    `/videos/${VALID_ID}/raw/clip.mp4`,
    `videos//${VALID_ID}/raw/clip.mp4`,
    `videos\\${VALID_ID}\\raw\\clip.mp4`,
    `videos/${VALID_ID}/raw/../secret.mp4`,
    `videos/${VALID_ID}/hls/720p/seg_001.m4s`,
    `videos/thumbnails/nested/a.jpg`,
    `user/avatars/a.png`,
  ]) {
    assert.equal(isValidStorageKey(badKey), false, `expected invalid key: ${badKey}`);
  }
});

test("specific key validators enforce exact layout rules", () => {
  assert.equal(isValidRawVideoKey(`videos/${VALID_ID}/raw/a.mp4`, VALID_ID), true);
  assert.equal(isValidRawVideoKey(`videos/${VALID_ID}/raw/a.mp4`, OTHER_ID), false);
  assert.equal(isValidRawVideoKey(`videos/${VALID_ID}/hls/master.m3u8`), false);

  assert.equal(isValidHlsManifestKey(`videos/${VALID_ID}/hls/master.m3u8`, VALID_ID), true);
  assert.equal(isValidHlsManifestKey(`videos/${VALID_ID}/hls/720p.m3u8`, VALID_ID), false);
  assert.equal(isValidHlsManifestKey(`videos/${VALID_ID}/hls/master.m3u8`, OTHER_ID), false);

  assert.equal(isValidThumbnailKey("videos/thumbnails/123-abc.webp"), true);
  assert.equal(isValidThumbnailKey(`videos/${VALID_ID}/raw/a.mp4`), false);

  assert.equal(isValidVideoDeletionPrefix(`videos/${VALID_ID}/`), true);
  assert.equal(isValidVideoDeletionPrefix(`videos/${VALID_ID}`), false);
  assert.equal(isValidVideoDeletionPrefix("videos/thumbnails/"), false);
  assert.equal(isValidVideoDeletionPrefix("videos/thumbnail/"), false);
  assert.equal(isValidVideoDeletionPrefix("videos/"), false);
});

test("resolvePublicAssetUrl joins R2_PUBLIC_URL cleanly, returns null for empty keys, and rejects unsafe keys", () => {
  const env = { R2_PUBLIC_URL: "https://cdn.novaplay.example///" };

  assert.equal(resolvePublicAssetUrl(null, env), null);
  assert.equal(resolvePublicAssetUrl(undefined, env), null);
  assert.equal(resolvePublicAssetUrl("", env), null);
  assert.equal(resolvePublicAssetUrl("   ", env), null);

  assert.equal(
    resolvePublicAssetUrl(`/videos/${VALID_ID}/hls/master.m3u8`, env),
    `https://cdn.novaplay.example/videos/${VALID_ID}/hls/master.m3u8`
  );
  assert.equal(
    resolvePublicAssetUrl("videos//thumbnails/t.jpg", env),
    "https://cdn.novaplay.example/videos/thumbnails/t.jpg"
  );
  assert.equal(
    resolvePublicAssetUrl("videos/thumbnails/t.jpg", {}),
    "videos/thumbnails/t.jpg"
  );

  assert.throws(() => resolvePublicAssetUrl("https://evil.example/a.jpg", env));
  assert.throws(() => resolvePublicAssetUrl("http://evil.example/a.jpg", env));
  assert.throws(() => resolvePublicAssetUrl("videos/../secret.txt", env));
  assert.throws(() => resolvePublicAssetUrl("videos\\thumbnails\\a.jpg", env));
});
