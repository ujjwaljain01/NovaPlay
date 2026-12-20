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
  R2_UPLOAD_RULES,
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
import {
  isR2Key,
  safeDeleteAsset,
  safeDeletePrefix,
} from "../src/services/mediaStorage.service.js";

const VALID_VIDEO_ID = "65f000000000000000000999";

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
        videoId: VALID_VIDEO_ID,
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
  assert.equal(validRes.body.publicId, `videos/${VALID_VIDEO_ID}/raw/clip.mp4`);
  assert.equal(
    validRes.body.publicUrl,
    `https://cdn.novaplay.example/${validRes.body.publicId}`
  );
  assert.match(validRes.body.uploadUrl, /^https:\/\/signed\.example\//);
  assert.equal(R2_UPLOAD_RULES.thumbnail.folder, "videos/thumbnails");
  assert.equal("folder" in R2_UPLOAD_RULES.video, false);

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
          videoId: VALID_VIDEO_ID,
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
      body: { uploadType: "video", videoId: VALID_VIDEO_ID },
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
          publicId: `videos/${VALID_VIDEO_ID}/raw/clip.mp4`,
          publicUrl: `https://cdn.novaplay.example/videos/${VALID_VIDEO_ID}/raw/clip.mp4`,
        };
      },
    }
  );

  assert.equal(largeCalled, 1);
  assert.equal(okRes.statusCode, 200);
  assert.deepEqual(okRes.body.data, {
    publicId: `videos/${VALID_VIDEO_ID}/raw/clip.mp4`,
    publicUrl: `https://cdn.novaplay.example/videos/${VALID_VIDEO_ID}/raw/clip.mp4`,
  });
});

test("deleteFromR2 skips empty keys or unconfigured env, deletes when configured, and treats NoSuchKey/404 idempotently", async () => {
  assert.equal(await deleteFromR2("", { env: validEnv }), null);
  assert.equal(await deleteFromR2("user/avatars/a.png", { env: {} }), null);

  let deletedKey = null;
  const okResult = await deleteFromR2("user/avatars/a.png", {
    env: validEnv,
    getR2Client: (env) => ({
      client: {
        send: async (cmd) => {
          deletedKey = cmd.input.Key;
          return {};
        },
      },
      config: getR2Config(env),
    }),
  });

  assert.equal(deletedKey, "user/avatars/a.png");
  assert.deepEqual(okResult, { deleted: true, notFound: false });

  const notFoundResult = await deleteFromR2("videos/thumbnails/missing.jpg", {
    env: validEnv,
    getR2Client: (env) => ({
      client: {
        send: async () => {
          const err = new Error("Not found");
          err.name = "NoSuchKey";
          throw err;
        },
      },
      config: getR2Config(env),
    }),
  });
  assert.deepEqual(notFoundResult, { deleted: false, notFound: true });

  const status404Result = await deleteFromR2("videos/thumbnails/missing2.jpg", {
    env: validEnv,
    getR2Client: (env) => ({
      client: {
        send: async () => {
          const err = new Error("HTTP 404");
          err.$metadata = { httpStatusCode: 404 };
          throw err;
        },
      },
      config: getR2Config(env),
    }),
  });
  assert.deepEqual(status404Result, { deleted: false, notFound: true });
});

test("createRawVideoPresignedUrl signs PUT URL targeting R2_BUCKET_NAME at videos/<videoId>/raw/<sanitized> with video/mp4", async () => {
  let capturedCommand = null;
  let capturedOptions = null;

  const result = await createRawVideoPresignedUrl(
    {
      videoId: VALID_VIDEO_ID,
      fileName: "../../My Demo Clip (1).mp4",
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

  const expectedKey = `videos/${VALID_VIDEO_ID}/raw/My-Demo-Clip-1.mp4`;
  assert.equal(result.s3Key, expectedKey);
  assert.equal(result.r2Key, expectedKey);
  assert.equal(
    result.uploadUrl,
    `https://signed.example/novaplay-media/${expectedKey}`
  );
  assert.equal(capturedCommand.input.Bucket, "novaplay-media");
  assert.equal(capturedCommand.input.Key, expectedKey);
  assert.equal(capturedCommand.input.ContentType, "video/mp4");
  assert.equal(capturedOptions.expiresIn, 900);

  await assert.rejects(
    () =>
      createRawVideoPresignedUrl(
        {
          videoId: "thumbnails",
          fileName: "demo.mp4",
          fileType: "video/mp4",
        },
        { env: validEnv }
      ),
    (err) => err.statusCode === 400
  );

  await assert.rejects(
    () =>
      createRawVideoPresignedUrl(
        {
          videoId: VALID_VIDEO_ID,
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

  const rawKey = `videos/${VALID_VIDEO_ID}/raw/demo.mp4`;
  let capturedGetInput = null;
  const fetched = await fetchR2ObjectRange(
    rawKey,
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
  assert.equal(capturedGetInput.Key, rawKey);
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

test("deleteR2Prefix guards unsafe prefixes, paginates, batches <=1000, and tolerates NoSuchKey in Errors", async () => {
  let called = 0;
  const guardDeps = {
    env: validEnv,
    getR2Client: (env) => ({
      client: {
        send: async () => {
          called += 1;
          return {};
        },
      },
      config: getR2Config(env),
    }),
  };

  for (const unsafe of [
    "",
    "videos/",
    "videos/thumbnails/",
    "videos/thumbnail/",
    `videos/${VALID_VIDEO_ID}`,
    `hls/${VALID_VIDEO_ID}/`,
    `raw/${VALID_VIDEO_ID}/`,
    "videos/../other/",
  ]) {
    await assert.rejects(
      () => deleteR2Prefix(unsafe, guardDeps),
      (err) => err.statusCode === 400,
      `expected rejection for prefix: ${unsafe}`
    );
  }
  assert.equal(called, 0);

  const sentCommands = [];
  let listCall = 0;
  const prefix = `videos/${VALID_VIDEO_ID}/`;
  const page1 = Array.from({ length: 1005 }, (_, i) => ({
    Key: `${prefix}hls/720p_seg_${String(i).padStart(4, "0")}.m4s`,
  }));

  const result = await deleteR2Prefix(prefix, {
    env: validEnv,
    getR2Client: (env) => ({
      client: {
        send: async (cmd) => {
          sentCommands.push(cmd);
          if (cmd.constructor.name === "ListObjectsV2Command") {
            listCall += 1;
            if (listCall === 1) {
              return {
                Contents: page1,
                IsTruncated: true,
                NextContinuationToken: "token-2",
              };
            }
            return {
              Contents: [{ Key: `${prefix}raw/clip.mp4` }],
              IsTruncated: false,
            };
          }
          const objects = cmd.input.Delete.Objects;
          if (objects.length === 1) {
            return {
              Deleted: [],
              Errors: [{ Key: objects[0].Key, Code: "NoSuchKey" }],
            };
          }
          return { Deleted: objects, Errors: [] };
        },
      },
      config: getR2Config(env),
    }),
  });

  assert.equal(result.deletedCount, 1005);
  assert.equal(result.ignoredMissingCount, 1);

  const listCommands = sentCommands.filter((c) => c.constructor.name === "ListObjectsV2Command");
  const deleteCommands = sentCommands.filter((c) => c.constructor.name === "DeleteObjectsCommand");
  assert.equal(listCommands.length, 2);
  assert.equal(listCommands[0].input.Prefix, prefix);
  assert.equal(listCommands[1].input.ContinuationToken, "token-2");
  assert.equal(deleteCommands.length, 3);
  assert.equal(deleteCommands[0].input.Delete.Objects.length, 1000);
  assert.equal(deleteCommands[1].input.Delete.Objects.length, 5);
  assert.equal(deleteCommands[2].input.Delete.Objects.length, 1);

  await assert.rejects(
    () =>
      deleteR2Prefix(prefix, {
        env: validEnv,
        getR2Client: (env) => ({
          client: {
            send: async (cmd) => {
              if (cmd.constructor.name === "ListObjectsV2Command") {
                return { Contents: [{ Key: `${prefix}raw/clip.mp4` }], IsTruncated: false };
              }
              return { Errors: [{ Key: `${prefix}raw/clip.mp4`, Code: "AccessDenied" }] };
            },
          },
          config: getR2Config(env),
        }),
      }),
    (err) => err.statusCode === 502 && /AccessDenied/.test(err.message)
  );
});

test("mediaStorage.service strictly validates keys and guards safeDeletePrefix", async () => {
  assert.equal(isR2Key(`videos/${VALID_VIDEO_ID}/raw/clip.mp4`), true);
  assert.equal(isR2Key(`videos/${VALID_VIDEO_ID}/hls/master.m3u8`), true);
  assert.equal(isR2Key("videos/thumbnails/123-abc.jpg"), true);
  assert.equal(isR2Key("user/avatars/a.png"), true);
  assert.equal(isR2Key("user/coverImages/c.webp"), true);

  for (const invalid of [
    `raw/${VALID_VIDEO_ID}/original.mp4`,
    `hls/${VALID_VIDEO_ID}/master.m3u8`,
    `https://cdn.example.com/videos/${VALID_VIDEO_ID}/raw/clip.mp4`,
    `videos//${VALID_VIDEO_ID}/raw/clip.mp4`,
    `videos/${VALID_VIDEO_ID}/raw/../secret.mp4`,
    "videos/thumbnails/../other.jpg",
  ]) {
    assert.equal(isR2Key(invalid), false, `expected rejected key: ${invalid}`);
  }

  let deleteCalled = 0;
  let prefixCalled = 0;
  const mockDeps = {
    deleteFromR2: async () => {
      deleteCalled += 1;
      return { deleted: true };
    },
    deleteR2Prefix: async () => {
      prefixCalled += 1;
      return { deletedCount: 1 };
    },
  };

  await safeDeleteAsset(`raw/${VALID_VIDEO_ID}/original.mp4`, "video", mockDeps);
  await safeDeleteAsset(`hls/${VALID_VIDEO_ID}/master.m3u8`, "video", mockDeps);
  assert.equal(deleteCalled, 0);

  await safeDeleteAsset("videos/thumbnails/thumb.jpg", "image", mockDeps);
  assert.equal(deleteCalled, 1);

  await safeDeletePrefix("videos/thumbnails/", mockDeps);
  await safeDeletePrefix("videos/thumbnail/", mockDeps);
  await safeDeletePrefix(`hls/${VALID_VIDEO_ID}/`, mockDeps);
  assert.equal(prefixCalled, 0);

  await safeDeletePrefix(`videos/${VALID_VIDEO_ID}/`, mockDeps);
  assert.equal(prefixCalled, 1);
});
