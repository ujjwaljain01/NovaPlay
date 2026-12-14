import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import test from "node:test";
import assert from "node:assert/strict";
import {
  getWorkerR2Config,
  ensureWorkerR2Config,
  downloadRawVideo,
  deleteRawVideo,
} from "../src/r2Client.js";
import { Video } from "../src/models/Video.js";

test("ensureWorkerR2Config reads R2_BUCKET_NAME and R2_PUBLIC_URL and throws on missing vars", () => {
  const valid = ensureWorkerR2Config({
    R2_ACCOUNT_ID: "acc_1",
    R2_ACCESS_KEY_ID: "key_1",
    R2_SECRET_ACCESS_KEY: "sec_1",
    R2_BUCKET_NAME: "novaplay-media",
    R2_PUBLIC_URL: "https://cdn.example.com/",
  });

  assert.equal(valid.bucketName, "novaplay-media");
  assert.equal(valid.publicUrl, "https://cdn.example.com");
  assert.equal(getWorkerR2Config({}).bucketName, "");

  assert.throws(
    () => ensureWorkerR2Config({ R2_ACCOUNT_ID: "acc_1" }),
    /R2_BUCKET_NAME/
  );
});

test("Video worker model targets videos collection and validates uppercase status enum", () => {
  assert.equal(Video.collection.collectionName, "videos");
  const validDoc = new Video({
    status: "PROCESSING",
    source: {
      s3Key: "raw/123/original.mp4",
      mimeType: "video/mp4",
      isWebPlayable: true,
    },
    playback: {
      hlsManifestKey: "hls/123/master.m3u8",
      availableResolutions: [720, 480, 360],
      packaging: "CMAF",
    },
    processing: {
      jobId: "job-1",
      progress: 50,
      error: null,
    },
  });
  assert.equal(validDoc.validateSync(), undefined);

  const badDoc = new Video({ status: "processing" });
  const err = badDoc.validateSync();
  assert.ok(err?.errors?.status);
});

test("downloadRawVideo streams R2 object body to disk via pipeline", async () => {
  const tmpDir = await fs.promises.mkdtemp(
    path.join(os.tmpdir(), "novaplay-r2-dl-")
  );
  const destPath = path.join(tmpDir, "input.mp4");
  const payload = Buffer.from("fake-mp4-stream-payload");
  let capturedCommand = null;

  try {
    const mockClient = {
      send: async (cmd) => {
        capturedCommand = cmd;
        return {
          Body: Readable.from([payload.subarray(0, 10), payload.subarray(10)]),
        };
      },
    };

    const resultPath = await downloadRawVideo({
      client: mockClient,
      bucket: "novaplay-media",
      r2Key: "raw/123/input.mp4",
      destPath,
    });

    assert.equal(resultPath, destPath);
    assert.equal(capturedCommand.input.Bucket, "novaplay-media");
    assert.equal(capturedCommand.input.Key, "raw/123/input.mp4");
    const written = await fs.promises.readFile(destPath);
    assert.deepEqual(written, payload);
  } finally {
    await fs.promises.rm(tmpDir, { recursive: true, force: true });
  }
});

test("deleteRawVideo issues DeleteObjectCommand against R2_BUCKET_NAME", async () => {
  let capturedCommand = null;
  const mockClient = {
    send: async (cmd) => {
      capturedCommand = cmd;
      return {};
    },
  };

  const deletedKey = await deleteRawVideo({
    client: mockClient,
    bucket: "novaplay-media",
    r2Key: "raw/123/input.mp4",
  });

  assert.equal(deletedKey, "raw/123/input.mp4");
  assert.equal(capturedCommand.input.Bucket, "novaplay-media");
  assert.equal(capturedCommand.input.Key, "raw/123/input.mp4");
});
