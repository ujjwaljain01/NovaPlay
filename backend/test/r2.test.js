import fs from "fs";
import os from "os";
import path from "path";
import test from "node:test";
import assert from "node:assert/strict";
import {
  getR2Config,
  ensureR2Config,
  resolveR2PublicUrl,
  validateUploadMetadata,
  buildRawVideoObjectKey,
  createRawVideoPresignedUrl,
  fetchR2ObjectRange,
  validateMp4MagicBytes,
  deleteR2Prefix,
  generateUploadUrl,
  uploadToR2,
  uploadLargeToR2,
  uploadFallbackHandler,
  deleteFromR2,
  MAX_IMAGE_SIZE_BYTES,
  MAX_VIDEO_SIZE_BYTES,
} from "../src/utils/r2.js";

const validEnv = {
  R2_ACCOUNT_ID: "acc_123",
  R2_ACCESS_KEY_ID: "key_123",
  R2_SECRET_ACCESS_KEY: "secret_123",
  R2_BUCKET_NAME: "novaplay-media",
  R2_PUBLIC_URL: "https://cdn.novaplay.example/",
};

const makeMockRes = () => {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
};

test("getR2Config supports R2_ACCOUNT_ID and CLOUDFLARE_ACCOUNT_ID fallback, and ensureR2Config throws lazily when incomplete", () => {
  const primary = getR2Config(validEnv);
  assert.equal(primary.accountId, "acc_123");
  assert.equal(primary.publicUrl, "https://cdn.novaplay.example");

  const legacyFallback = getR2Config({
    ...validEnv,
    R2_ACCOUNT_ID: "",
    CLOUDFLARE_ACCOUNT_ID: "legacy_acc",
  });
  assert.equal(legacyFallback.accountId, "legacy_acc");

  assert.throws(
    () => ensureR2Config({ R2_ACCOUNT_ID: "acc_123" }),
    (err) => err.statusCode === 500 && /R2_ACCESS_KEY_ID/.test(err.message)
  );
});

test("resolveR2PublicUrl normalizes slashes and handles empty keys", () => {
  assert.equal(
    resolveR2PublicUrl("/user/avatars/avatar.png", validEnv),
    "https://cdn.novaplay.example/user/avatars/avatar.png"
  );
  assert.equal(resolveR2PublicUrl("", validEnv), "");
});

test("validateUploadMetadata enforces uploadType, MIME allowlists, and size limits", () => {
  const validImg = validateUploadMetadata({
    uploadType: "avatar",
    fileName: "photo.png",
    fileType: "image/png; charset=utf-8",
    fileSize: 1024,
  });
  assert.equal(validImg.normalizedMime, "image/png");
  assert.equal(validImg.rule.folder, "user/avatars");

  assert.throws(
    () =>
      validateUploadMetadata({
        uploadType: "unknown",
        fileName: "a.png",
        fileType: "image/png",
      }),
    (err) => err.statusCode === 400
  );

  assert.throws(
    () =>
      validateUploadMetadata({
        uploadType: "avatar",
        fileName: "script.exe",
        fileType: "application/x-msdownload",
        fileSize: 1024,
      }),
    (err) => err.statusCode === 400
  );

  assert.throws(
    () =>
      validateUploadMetadata({
        uploadType: "thumbnail",
        fileName: "big.png",
        fileType: "image/png",
        fileSize: MAX_IMAGE_SIZE_BYTES + 1,
      }),
    (err) => err.statusCode === 400
  );

  assert.throws(
    () =>
      validateUploadMetadata({
        uploadType: "video",
        fileName: "huge.mp4",
        fileType: "video/mp4",
        fileSize: MAX_VIDEO_SIZE_BYTES + 1,
      }),
    (err) => err.statusCode === 400
  );
});

test("generateUploadUrl signs valid requests and rejects invalid metadata before signing", async () => {
  let signCalled = 0;
  const mockDeps = {
    env: validEnv,
    getR2Client: (env) => ({ client: {}, config: getR2Config(env) }),
    getSignedUrl: async (_client, command) => {
      signCalled += 1;
      return `https://signed.example/${command.input.Key}`;
    },
  };

  const validRes = makeMockRes();
  await generateUploadUrl(
    {
      body: {
        uploadType: "video",
        fileName: "clip.mp4",
        fileType: "video/mp4",
        fileSize: 1024 * 1024,
      },
    },
    validRes,
    () => {},
    mockDeps
  );

  assert.equal(validRes.statusCode, 200);
  assert.equal(signCalled, 1);
  assert.match(validRes.body.publicId, /^videos\/raw\/.*\.mp4$/);
  assert.equal(
    validRes.body.publicUrl,
    `https://cdn.novaplay.example/${validRes.body.publicId}`
  );
  assert.match(validRes.body.uploadUrl, /^https:\/\/signed\.example\//);

  const invalidRes = makeMockRes();
  await generateUploadUrl(
    {
      body: {
        uploadType: "avatar",
        fileName: "bad.gif",
        fileType: "image/gif",
        fileSize: 1024,
      },
    },
    invalidRes,
    () => {},
    mockDeps
  );

  assert.equal(invalidRes.statusCode, 400);
  assert.equal(signCalled, 1);
});

test("uploadToR2 and uploadLargeToR2 upload files and clean up temp files even on failure", async () => {
  const smallTmp = path.join(os.tmpdir(), `novaplay-small-${Date.now()}.png`);
  fs.writeFileSync(smallTmp, "image-bytes");

  let sentCommand = null;
  const uploadedSmall = await uploadToR2(
    {
      filePath: smallTmp,
      contentType: "image/png",
      originalName: "avatar.png",
      uploadType: "avatar",
    },
    {
      env: validEnv,
      getR2Client: (env) => ({
        client: {
          send: async (cmd) => {
            sentCommand = cmd;
            return {};
          },
        },
        config: getR2Config(env),
      }),
    }
  );

  assert.equal(fs.existsSync(smallTmp), false);
  assert.match(uploadedSmall.publicId, /^user\/avatars\/.*\.png$/);
  assert.equal(sentCommand.input.Bucket, "novaplay-media");

  const failTmp = path.join(os.tmpdir(), `novaplay-fail-${Date.now()}.mp4`);
  fs.writeFileSync(failTmp, "video-bytes");

  class FailingUpload {
    async done() {
      throw new Error("Multipart failed");
    }
  }

  await assert.rejects(
    () =>
      uploadLargeToR2(
        {
          filePath: failTmp,
          contentType: "video/mp4",
          originalName: "demo.mp4",
          uploadType: "video",
        },
        {
          env: validEnv,
          getR2Client: (env) => ({ client: {}, config: getR2Config(env) }),
          UploadClass: FailingUpload,
        }
      ),
    /Multipart failed/
  );
  assert.equal(fs.existsSync(failTmp), false);
});

test("uploadFallbackHandler validates input, cleans up temp files on error, and routes uploads by type", async () => {
  const badTmp = path.join(os.tmpdir(), `novaplay-bad-${Date.now()}.exe`);
  fs.writeFileSync(badTmp, "bad");
  const badRes = makeMockRes();

  await uploadFallbackHandler(
    {
      body: { uploadType: "avatar" },
      file: {
        path: badTmp,
        originalname: "bad.exe",
        mimetype: "application/x-msdownload",
        size: 128,
      },
    },
    badRes,
    () => {}
  );

  assert.equal(badRes.statusCode, 400);
  assert.equal(fs.existsSync(badTmp), false);

  let largeCalled = 0;
  const okRes = makeMockRes();
  await uploadFallbackHandler(
    {
      body: { uploadType: "video" },
      file: {
        path: "",
        buffer: Buffer.from("video"),
        originalname: "clip.mp4",
        mimetype: "video/mp4",
        size: 2048,
      },
    },
    okRes,
    () => {},
    {
      uploadLargeToR2: async () => {
        largeCalled += 1;
        return {
          publicId: "videos/raw/clip.mp4",
          publicUrl: "https://cdn.novaplay.example/videos/raw/clip.mp4",
        };
      },
    }
  );

  assert.equal(largeCalled, 1);
  assert.equal(okRes.statusCode, 200);
  assert.deepEqual(okRes.body.data, {
    publicId: "videos/raw/clip.mp4",
    publicUrl: "https://cdn.novaplay.example/videos/raw/clip.mp4",
  });
});

test("deleteFromR2 skips empty keys or unconfigured env and deletes when configured", async () => {
  assert.equal(await deleteFromR2("", { env: validEnv }), null);
  assert.equal(await deleteFromR2("user/avatars/a.png", { env: {} }), null);

  let deletedKey = null;
  await deleteFromR2("user/avatars/a.png", {
    env: validEnv,
    getR2Client: (env) => ({
      client: {
        send: async (cmd) => {
          deletedKey = cmd.input.Key;
          return { deleted: true };
        },
      },
      config: getR2Config(env),
    }),
  });

  assert.equal(deletedKey, "user/avatars/a.png");
});

test("buildRawVideoObjectKey always produces raw/<videoId>/original.mp4 and rejects invalid inputs", () => {
  assert.equal(
    buildRawVideoObjectKey({
      videoId: "65f000000000000000000123",
    }),
    "raw/65f000000000000000000123/original.mp4"
  );
  assert.throws(
    () => buildRawVideoObjectKey({ videoId: "" }),
    (err) => err.statusCode === 400
  );
  assert.throws(
    () => buildRawVideoObjectKey({ videoId: "../bad" }),
    (err) => err.statusCode === 400
  );
});

test("createRawVideoPresignedUrl signs PUT URL targeting R2_BUCKET_NAME at raw/<videoId>/original.mp4 with video/mp4", async () => {
  let capturedCommand = null;
  let capturedOptions = null;

  const result = await createRawVideoPresignedUrl(
    {
      videoId: "65f000000000000000000999",
      fileName: "demo.mp4",
      fileType: "video/mp4",
      fileSize: 1024 * 1024,
    },
    {
      env: validEnv,
      getR2Client: (env) => ({ client: {}, config: getR2Config(env) }),
      getSignedUrl: async (_client, command, options) => {
        capturedCommand = command;
        capturedOptions = options;
        return `https://signed.example/${command.input.Bucket}/${command.input.Key}`;
      },
    }
  );

  assert.equal(result.s3Key, "raw/65f000000000000000000999/original.mp4");
  assert.equal(result.r2Key, "raw/65f000000000000000000999/original.mp4");
  assert.equal(
    result.uploadUrl,
    "https://signed.example/novaplay-media/raw/65f000000000000000000999/original.mp4"
  );
  assert.equal(capturedCommand.input.Bucket, "novaplay-media");
  assert.equal(capturedCommand.input.Key, "raw/65f000000000000000000999/original.mp4");
  assert.equal(capturedCommand.input.ContentType, "video/mp4");
  assert.equal(capturedOptions.expiresIn, 900);

  await assert.rejects(
    () =>
      createRawVideoPresignedUrl(
        {
          videoId: "65f000000000000000000999",
          fileName: "bad.webm",
          fileType: "video/webm",
        },
        { env: validEnv }
      ),
    (err) => err.statusCode === 400
  );
});

test("fetchR2ObjectRange reads byte range and validateMp4MagicBytes enforces video/mp4", async () => {
  // Minimal valid ISO BMFF MP4 ftyp box (24 bytes): size=24, 'ftyp', 'isom', minor=512, 'isom'
  const mp4Header = Buffer.from([
    0x00, 0x00, 0x00, 0x18,
    0x66, 0x74, 0x79, 0x70,
    0x69, 0x73, 0x6f, 0x6d,
    0x00, 0x00, 0x02, 0x00,
    0x69, 0x73, 0x6f, 0x6d,
    0x69, 0x73, 0x6f, 0x32,
  ]);
  const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  let capturedGetInput = null;
  const fetched = await fetchR2ObjectRange(
    "raw/65f000000000000000000999/original.mp4",
    "bytes=0-4095",
    {
      env: validEnv,
      getR2Client: (env) => ({
        client: {
          send: async (cmd) => {
            capturedGetInput = cmd.input;
            return {
              Body: {
                transformToByteArray: async () => new Uint8Array(mp4Header),
              },
            };
          },
        },
        config: getR2Config(env),
      }),
    }
  );

  assert.equal(capturedGetInput.Range, "bytes=0-4095");
  assert.equal(capturedGetInput.Key, "raw/65f000000000000000000999/original.mp4");
  const detected = await validateMp4MagicBytes(fetched);
  assert.equal(detected.mime, "video/mp4");

  await assert.rejects(
    () => validateMp4MagicBytes(pngHeader),
    (err) => err.statusCode === 400 && /Invalid MP4/.test(err.message)
  );

  await assert.rejects(
    () => validateMp4MagicBytes(Buffer.from("plain text spoof")),
    (err) => err.statusCode === 400
  );
});

test("deleteR2Prefix paginates ListObjectsV2Command and deletes batches via DeleteObjectsCommand", async () => {
  const sentCommands = [];
  let listCall = 0;

  const result = await deleteR2Prefix("hls/vid123/", {
    env: validEnv,
    getR2Client: (env) => ({
      client: {
        send: async (cmd) => {
          sentCommands.push(cmd);
          if (cmd.constructor.name === "ListObjectsV2Command") {
            listCall += 1;
            if (listCall === 1) {
              return {
                Contents: [{ Key: "hls/vid123/master.m3u8" }, { Key: "hls/vid123/720p.m3u8" }],
                IsTruncated: true,
                NextContinuationToken: "token-2",
              };
            }
            return {
              Contents: [{ Key: "hls/vid123/init_0.mp4" }],
              IsTruncated: false,
            };
          }
          return { Deleted: cmd.input.Delete.Objects };
        },
      },
      config: getR2Config(env),
    }),
  });

  assert.equal(result.deletedCount, 3);
  assert.equal(sentCommands.length, 4);
  assert.equal(sentCommands[0].input.Prefix, "hls/vid123/");
  assert.equal(sentCommands[2].input.ContinuationToken, "token-2");
});
