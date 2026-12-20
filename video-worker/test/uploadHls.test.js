import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { uploadHlsDirectory, getHlsObjectMetadata } from "../src/uploadHls.js";

test("getHlsObjectMetadata maps ContentType and CacheControl for playlists, init mp4, and m4s segments", () => {
  assert.deepEqual(getHlsObjectMetadata("master.m3u8"), {
    contentType: "application/vnd.apple.mpegurl",
    cacheControl: "public, max-age=60",
  });
  assert.deepEqual(getHlsObjectMetadata("init_720p.mp4"), {
    contentType: "video/mp4",
    cacheControl: "public, max-age=31536000, immutable",
  });
  assert.deepEqual(getHlsObjectMetadata("720p_seg_000.m4s"), {
    contentType: "video/iso.segment",
    cacheControl: "public, max-age=31536000, immutable",
  });
  assert.equal(getHlsObjectMetadata("input.mp4"), null);
  assert.equal(getHlsObjectMetadata("notes.txt"), null);
});

test("uploadHlsDirectory uploads all HLS assets to videos/<videoId>/hls/ with bounded concurrency and returns hlsManifestKey", async () => {
  const videoId = "65f000000000000000000123";
  const prefix = `videos/${videoId}/hls`;
  const tmpDir = await fs.promises.mkdtemp(
    path.join(os.tmpdir(), "novaplay-hls-up-")
  );

  try {
    const files = [
      "master.m3u8",
      "720p.m3u8",
      "480p.m3u8",
      "360p.m3u8",
      "init_720p.mp4",
      "init_480p.mp4",
      "init_360p.mp4",
      "720p_seg_000.m4s",
      "480p_seg_000.m4s",
      "360p_seg_000.m4s",
      "720p_seg_001.m4s",
      "480p_seg_001.m4s",
      "360p_seg_001.m4s",
    ];
    for (const file of files) {
      await fs.promises.writeFile(path.join(tmpDir, file), `data:${file}`);
    }
    await fs.promises.writeFile(path.join(tmpDir, "ignored.log"), "ignore");

    let active = 0;
    let maxActive = 0;
    const sentInputs = [];

    const mockClient = {
      send: async (command) => {
        active += 1;
        maxActive = Math.max(maxActive, active);
        await new Promise((r) => setTimeout(r, 5));
        sentInputs.push(command.input);
        active -= 1;
        return {};
      },
    };

    const result = await uploadHlsDirectory({
      client: mockClient,
      bucket: "novaplay-media",
      publicUrl: "https://cdn.novaplay.example/",
      videoId,
      hlsDir: tmpDir,
    });

    assert.equal(result.hlsManifestKey, `${prefix}/master.m3u8`);
    assert.equal(
      result.hlsUrl,
      `https://cdn.novaplay.example/${prefix}/master.m3u8`
    );
    assert.equal(sentInputs.length, files.length);
    assert.ok(maxActive <= 10);

    const byKey = new Map(sentInputs.map((item) => [item.Key, item]));
    assert.equal(
      byKey.get(`${prefix}/master.m3u8`).ContentType,
      "application/vnd.apple.mpegurl"
    );
    assert.equal(
      byKey.get(`${prefix}/master.m3u8`).CacheControl,
      "public, max-age=60"
    );
    assert.equal(
      byKey.get(`${prefix}/init_720p.mp4`).ContentType,
      "video/mp4"
    );
    assert.equal(
      byKey.get(`${prefix}/init_720p.mp4`).CacheControl,
      "public, max-age=31536000, immutable"
    );
    assert.equal(
      byKey.get(`${prefix}/720p_seg_000.m4s`).ContentType,
      "video/iso.segment"
    );
    assert.equal(
      byKey.get(`${prefix}/720p_seg_000.m4s`).CacheControl,
      "public, max-age=31536000, immutable"
    );
  } finally {
    await fs.promises.rm(tmpDir, { recursive: true, force: true });
  }
});
