import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import videoRouter from "../src/routes/video.routes.js";
import {
  createRawVideoUploadUrlHandler,
  createCompleteVideoUploadHandler,
  createGetVideoStatusHandler,
  createRetryVideoTranscodeHandler,
  createDeleteVideoHandler,
  completeVideoUpload,
  enqueueVideoTranscode,
  generateRawVideoUploadUrl,
  getVideoStatus,
  retryVideoTranscode,
  getAllVideos,
  getMyVideos,
  incrementViews,
  updateVideoAssets,
} from "../src/controllers/video.controller.js";
import {
  optionalVerifyJWT,
  verifyJWT,
} from "../src/middlewares/auth.middleware.js";
import { Video } from "../src/models/video.model.js";
import { ChannelDailyMetric } from "../src/models/channelDailyMetric.model.js";
import { User } from "../src/models/user.model.js";

const oid = (hexSuffix) =>
  new mongoose.Types.ObjectId(hexSuffix.padStart(24, "0"));

const invokeController = (handler, req) =>
  new Promise((resolve) => {
    const headers = {};
    const res = {
      statusCode: 200,
      headers,
      setHeader(name, value) {
        headers[name.toLowerCase()] = value;
      },
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(payload) {
        resolve({
          statusCode: this.statusCode,
          headers,
          body: payload,
          error: null,
        });
        return this;
      },
    };
    handler(req, res, (error) => {
      resolve({
        statusCode: error?.statusCode ?? 500,
        headers,
        body: null,
        error,
      });
    });
  });

test("GET /api/v1/videos route attaches optionalVerifyJWT", () => {
  const rootLayer = videoRouter.stack.find((layer) => layer.route?.path === "/");
  assert.ok(rootLayer);
  const getHandles = rootLayer.route.stack
    .filter((entry) => entry.method === "get")
    .map((entry) => entry.handle);
  assert.equal(getHandles[0], optionalVerifyJWT);
});

test("PATCH /api/v1/videos/:videoId/assets uses verifyJWT and updateVideoAssets without generateUploadUrl", () => {
  const assetsLayer = videoRouter.stack.find(
    (layer) => layer.route?.path === "/:videoId/assets"
  );
  assert.ok(assetsLayer);
  const patchHandles = assetsLayer.route.stack
    .filter((entry) => entry.method === "patch")
    .map((entry) => entry.handle);
  assert.equal(patchHandles[0], verifyJWT);
  assert.ok(!patchHandles.some((fn) => fn.name === "generateUploadUrl"));
  assert.equal(patchHandles.at(-1), updateVideoAssets);
});

test("getAllVideos handles all four modes, anonymous fallbacks, unpublished watched gaps, and pagination", async (t) => {
  const userId = oid("501");
  const unpublishedId = oid("600");
  const v1 = oid("601");
  const v2 = oid("602");
  const v3 = oid("603");
  const videos = [
    { _id: v1, title: "Oldest Watch", isPublished: true, createdAt: new Date("2026-01-01T10:00:00Z") },
    { _id: v2, title: "Newest Upload", isPublished: true, createdAt: new Date("2026-01-03T10:00:00Z") },
    { _id: v3, title: "Middle Upload", isPublished: true, createdAt: new Date("2026-01-02T10:00:00Z") },
  ];

  // Anonymous watched -> standard emptyFeedPage
  const anonWatched = await invokeController(getAllVideos, {
    query: { filter: "watched", limit: "12" },
  });
  assert.equal(anonWatched.statusCode, 200);
  assert.deepEqual(anonWatched.body.data, { docs: [], nextCursor: null, hasNextPage: false });

  // Invalid filter -> 400
  const badFilter = await invokeController(getAllVideos, {
    query: { filter: "unsupported" },
  });
  assert.equal(badFilter.error.statusCode, 400);

  // Watched with an unpublished/deleted entry ahead of published watchHistory [unpublishedId, v1, v3, v2]
  t.mock.method(User, "findById", () => ({
    select: () => ({
      lean: async () => ({ watchHistory: [unpublishedId, v1, v3, v2] }),
    }),
  }));
  t.mock.method(Video, "find", () => ({
    select: () => ({
      lean: async () => [{ _id: v1 }, { _id: v2 }, { _id: v3 }],
    }),
  }));

  let capturedPipeline = null;
  t.mock.method(Video, "aggregate", async (pipeline) => {
    capturedPipeline = pipeline;
    const ids = pipeline[0].$match._id.$in.map((id) => id.toString());
    return videos.filter((v) => ids.includes(v._id.toString()));
  });

  // Page 1 limit 1 must return v1 (ignoring unpublishedId) and report hasNextPage=true
  const watchedPage1 = await invokeController(getAllVideos, {
    query: { filter: "watched", page: "1", limit: "1" },
    user: { _id: userId },
  });
  assert.equal(watchedPage1.statusCode, 200);
  assert.equal(watchedPage1.body.data.docs[0]._id.toString(), v1.toString());
  assert.equal(watchedPage1.body.data.hasNextPage, true);
  assert.equal(watchedPage1.body.data.nextCursor.toString(), v1.toString());

  // Page 2 limit 1 must return v3 (no double-skip!)
  const watchedPage2 = await invokeController(getAllVideos, {
    query: { filter: "watched", page: "2", limit: "1" },
    user: { _id: userId },
  });
  assert.equal(watchedPage2.statusCode, 200);
  assert.equal(watchedPage2.body.data.docs[0]._id.toString(), v3.toString());
  assert.equal(watchedPage2.body.data.hasNextPage, true);
  assert.ok(!capturedPipeline.some((stage) => "$skip" in stage));

  // Cursor from v3 -> returns v2, hasNextPage=false
  const watchedPage3 = await invokeController(getAllVideos, {
    query: { filter: "watched", nextCursor: v3.toString(), limit: "1" },
    user: { _id: userId },
  });
  assert.equal(watchedPage3.body.data.docs[0]._id.toString(), v2.toString());
  assert.equal(watchedPage3.body.data.hasNextPage, false);
  assert.equal(watchedPage3.body.data.nextCursor, null);

  // new_to_you excludes watchHistory when authenticated, behaves as all when anonymous
  t.mock.method(User, "findById", () => ({
    select: () => ({
      lean: async () => ({ watchHistory: [v1, v3] }),
    }),
  }));
  t.mock.method(Video, "aggregate", async (pipeline) => {
    capturedPipeline = pipeline;
    const excluded = new Set((pipeline[0].$match._id?.$nin ?? []).map((id) => id.toString()));
    return videos.filter((v) => !excluded.has(v._id.toString()));
  });

  const newToYouAuth = await invokeController(getAllVideos, {
    query: { filter: "new_to_you", limit: "12" },
    user: { _id: userId },
  });
  assert.deepEqual(newToYouAuth.body.data.docs.map((v) => v._id.toString()), [v2.toString()]);

  const newToYouAnon = await invokeController(getAllVideos, {
    query: { filter: "new_to_you", limit: "12" },
  });
  assert.equal(newToYouAnon.body.data.docs.length, 3);

  // recently_uploaded sorts by createdAt desc, _id desc
  t.mock.method(Video, "findOne", () => ({
    select: () => ({
      lean: async () => ({ _id: v2, createdAt: videos[1].createdAt }),
    }),
  }));
  t.mock.method(Video, "aggregate", async (pipeline) => {
    capturedPipeline = pipeline;
    const sorted = [...videos].sort(
      (a, b) => b.createdAt - a.createdAt || b._id.toString().localeCompare(a._id.toString()),
    );
    const filtered = pipeline[0].$match.$or
      ? sorted.filter((v) => v.createdAt < videos[1].createdAt)
      : sorted;
    const limitStage = pipeline.find((s) => "$limit" in s);
    return filtered.slice(0, limitStage.$limit);
  });

  const recentPage1 = await invokeController(getAllVideos, {
    query: { filter: "recently_uploaded", limit: "1" },
  });
  assert.deepEqual(capturedPipeline[1].$sort, { createdAt: -1, _id: -1 });
  assert.equal(recentPage1.body.data.docs[0]._id.toString(), v2.toString());
  assert.equal(recentPage1.body.data.hasNextPage, true);

  const recentPage2 = await invokeController(getAllVideos, {
    query: { filter: "recently_uploaded", limit: "1", nextCursor: v2.toString() },
  });
  assert.equal(recentPage2.body.data.docs[0]._id.toString(), v3.toString());
});

test("updateVideoAssets supports JSON R2 asset updates and enforces ownership and payload validation", async (t) => {
  const ownerId = oid("701");
  const otherId = oid("702");
  const videoId = oid("703");
  let saved = false;

  const mockVideo = {
    _id: videoId,
    owner: ownerId,
    videoFile: "https://cdn.example.com/videos/raw/old.mp4",
    videoPublicId: "videos/raw/old.mp4",
    thumbnail: "https://cdn.example.com/videos/thumbnails/old.jpg",
    thumbnailPublicId: "videos/thumbnails/old.jpg",
    duration: 42,
    save: async () => {
      saved = true;
    },
  };

  t.mock.method(Video, "findById", async () => mockVideo);

  const emptyRes = await invokeController(updateVideoAssets, {
    params: { videoId: videoId.toString() },
    user: { _id: ownerId },
    body: {},
  });
  assert.equal(emptyRes.error.statusCode, 400);

  const forbiddenRes = await invokeController(updateVideoAssets, {
    params: { videoId: videoId.toString() },
    user: { _id: otherId },
    body: {
      thumbnail: "https://cdn.example.com/videos/thumbnails/new.jpg",
      thumbnailPublicId: "videos/thumbnails/new.jpg",
    },
  });
  assert.equal(forbiddenRes.error.statusCode, 403);

  const okRes = await invokeController(updateVideoAssets, {
    params: { videoId: videoId.toString() },
    user: { _id: ownerId },
    body: {
      thumbnail: "https://cdn.example.com/videos/thumbnails/new.jpg",
      thumbnailPublicId: "videos/thumbnails/new.jpg",
    },
  });
  assert.equal(okRes.statusCode, 200);
  assert.equal(saved, true);
  assert.equal(mockVideo.thumbnailPublicId, "videos/thumbnails/new.jpg");
});

test("incrementViews preserves scalar view response and upserts ChannelDailyMetric", async (t) => {
  const ownerId = oid("801");
  const videoId = oid("802");
  let upsertArgs = null;

  t.mock.method(Video, "findByIdAndUpdate", async () => ({
    _id: videoId,
    owner: ownerId,
    views: 42,
  }));
  t.mock.method(ChannelDailyMetric, "updateOne", async (...args) => {
    upsertArgs = args;
    return { acknowledged: true };
  });

  const res = await invokeController(incrementViews, {
    params: { videoId: videoId.toString() },
  });

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data, 42);
  assert.ok(upsertArgs);
  assert.equal(upsertArgs[0].owner.toString(), ownerId.toString());
  assert.ok(upsertArgs[0].date instanceof Date);
  assert.equal(upsertArgs[0].date.toISOString().endsWith("T00:00:00.000Z"), true);
  assert.deepEqual(upsertArgs[1], { $inc: { views: 1 } });
  assert.deepEqual(upsertArgs[2], { upsert: true });
});

test("Video schema allows draft UPLOADING documents without videoFile/thumbnail/title/description/duration while requiring them for legacy and READY documents", () => {
  const ownerId = oid("901");
  const draft = new Video({
    owner: ownerId,
    status: "UPLOADING",
    source: {
      s3Key: "raw/123/original.mp4",
      mimeType: "video/mp4",
    },
  });
  assert.equal(draft.validateSync(), undefined);

  const legacyMissing = new Video({ owner: ownerId });
  const legacyErr = legacyMissing.validateSync();
  assert.ok(legacyErr?.errors?.videoFile);
  assert.ok(legacyErr?.errors?.thumbnail);
  assert.ok(legacyErr?.errors?.title);
  assert.ok(legacyErr?.errors?.description);
  assert.ok(legacyErr?.errors?.duration);

  const readyMissing = new Video({ owner: ownerId, status: "READY" });
  const readyErr = readyMissing.validateSync();
  assert.ok(readyErr?.errors?.videoFile);
});

test("videoRouter wires /upload-url, /:videoId/upload-complete, /:videoId/enqueue alias, /:videoId/status, and /:videoId/retry with verifyJWT", () => {
  const uploadUrlIndex = videoRouter.stack.findIndex(
    (layer) => layer.route?.path === "/upload-url"
  );
  const byIdIndex = videoRouter.stack.findIndex(
    (layer) => layer.route?.path === "/:videoId"
  );
  const uploadCompleteLayer = videoRouter.stack.find(
    (layer) => layer.route?.path === "/:videoId/upload-complete"
  );
  const enqueueLayer = videoRouter.stack.find(
    (layer) => layer.route?.path === "/:videoId/enqueue"
  );
  const statusLayer = videoRouter.stack.find(
    (layer) => layer.route?.path === "/:videoId/status"
  );
  const retryLayer = videoRouter.stack.find(
    (layer) => layer.route?.path === "/:videoId/retry"
  );

  assert.ok(uploadUrlIndex >= 0 && byIdIndex >= 0);
  assert.ok(uploadUrlIndex < byIdIndex);
  assert.ok(uploadCompleteLayer && enqueueLayer && statusLayer && retryLayer);

  const uploadUrlLayer = videoRouter.stack[uploadUrlIndex];
  const uploadHandles = uploadUrlLayer.route.stack
    .filter((entry) => entry.method === "post")
    .map((entry) => entry.handle);
  assert.equal(uploadHandles[0], verifyJWT);
  assert.equal(uploadHandles.at(-1), generateRawVideoUploadUrl);

  const completeHandles = uploadCompleteLayer.route.stack
    .filter((entry) => entry.method === "post")
    .map((entry) => entry.handle);
  assert.equal(completeHandles[0], verifyJWT);
  assert.equal(completeHandles.at(-1), completeVideoUpload);

  const enqueueHandles = enqueueLayer.route.stack
    .filter((entry) => entry.method === "post")
    .map((entry) => entry.handle);
  assert.equal(enqueueHandles[0], verifyJWT);
  assert.equal(enqueueHandles.at(-1), enqueueVideoTranscode);
  assert.equal(enqueueVideoTranscode, completeVideoUpload);

  const statusHandles = statusLayer.route.stack
    .filter((entry) => entry.method === "get")
    .map((entry) => entry.handle);
  assert.equal(statusHandles[0], verifyJWT);
  assert.equal(statusHandles.at(-1), getVideoStatus);

  const retryHandles = retryLayer.route.stack
    .filter((entry) => entry.method === "post")
    .map((entry) => entry.handle);
  assert.equal(retryHandles[0], verifyJWT);
  assert.equal(retryHandles.at(-1), retryVideoTranscode);
});

test("generateRawVideoUploadUrl validates auth, metadata, ownership, and creates UPLOADING draft with raw/<videoId>/original.mp4", async (t) => {
  const ownerId = oid("910");
  const otherId = oid("911");
  const existingVideoId = oid("912");

  const handler = createRawVideoUploadUrlHandler({
    createRawVideoPresignedUrl: async ({ videoId }) => ({
      s3Key: `raw/${videoId}/original.mp4`,
      r2Key: `raw/${videoId}/original.mp4`,
      uploadUrl: `https://r2.raw.example/raw/${videoId}/original.mp4`,
    }),
  });

  const unauthRes = await invokeController(handler, { body: {} });
  assert.equal(unauthRes.error.statusCode, 401);

  const badMimeRes = await invokeController(handler, {
    user: { _id: ownerId },
    body: { fileName: "clip.exe", fileType: "application/x-msdownload" },
  });
  assert.equal(badMimeRes.error.statusCode, 400);

  let createdPayload = null;
  t.mock.method(Video, "create", async (payload) => {
    createdPayload = payload;
    return payload;
  });

  const okRes = await invokeController(handler, {
    user: { _id: ownerId },
    body: {
      fileName: "demo.mp4",
      fileType: "video/mp4",
      fileSize: 1024 * 1024,
      title: "  My Raw Video  ",
      thumbnailKey: "videos/thumbnails/thumb.jpg",
    },
  });

  assert.equal(okRes.statusCode, 200);
  assert.equal(createdPayload.status, "UPLOADING");
  assert.equal(createdPayload.owner.toString(), ownerId.toString());
  assert.equal(createdPayload.title, "My Raw Video");
  assert.equal(
    createdPayload.source.s3Key,
    `raw/${okRes.body.data.videoId}/original.mp4`
  );
  assert.equal(createdPayload.playback.hlsManifestKey, null);
  assert.equal(createdPayload.playback.thumbnailKey, "videos/thumbnails/thumb.jpg");
  assert.equal(createdPayload.playback.packaging, "CMAF");
  assert.equal(createdPayload.processing.progress, 0);
  assert.equal(
    okRes.body.data.s3Key,
    `raw/${okRes.body.data.videoId}/original.mp4`
  );
  assert.equal(
    okRes.body.data.uploadUrl,
    `https://r2.raw.example/raw/${okRes.body.data.videoId}/original.mp4`
  );

  // Ownership check when existing videoId is passed
  t.mock.method(Video, "findById", async () => ({
    _id: existingVideoId,
    owner: otherId,
  }));

  const forbiddenRes = await invokeController(handler, {
    user: { _id: ownerId },
    body: {
      videoId: existingVideoId.toString(),
      fileName: "demo.mp4",
      fileType: "video/mp4",
    },
  });
  assert.equal(forbiddenRes.error.statusCode, 403);
});

test("completeVideoUpload validates magic bytes, deletes spoofed R2 objects (400 FAILED), or sets PROCESSING + isWebPlayable and enqueues { videoId, s3Key }", async (t) => {
  const ownerId = oid("920");
  const otherId = oid("921");
  const videoId = oid("922");

  const enqueuedPayloads = [];
  const deletedKeys = [];
  const mp4Bytes = Buffer.from([
    0x00, 0x00, 0x00, 0x18,
    0x66, 0x74, 0x79, 0x70,
    0x69, 0x73, 0x6f, 0x6d,
    0x00, 0x00, 0x02, 0x00,
    0x69, 0x73, 0x6f, 0x6d,
    0x69, 0x73, 0x6f, 0x32,
  ]);
  const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  let currentRangePayload = mp4Bytes;
  const handler = createCompleteVideoUploadHandler({
    fetchR2ObjectRange: async () => currentRangePayload,
    deleteFromR2: async (key) => {
      deletedKeys.push(key);
      return { deleted: true };
    },
    enqueueVideoTranscodeJob: async (payload) => {
      enqueuedPayloads.push(payload);
      return { jobId: "bull-job-1", id: "bull-job-1" };
    },
    resolveR2PublicUrl: (key) => `https://cdn.novaplay.example/${key}`,
  });

  const unauthRes = await invokeController(handler, {
    params: { videoId: videoId.toString() },
  });
  assert.equal(unauthRes.error.statusCode, 401);

  const badIdRes = await invokeController(handler, {
    user: { _id: ownerId },
    params: { videoId: "not-an-id" },
  });
  assert.equal(badIdRes.error.statusCode, 400);

  t.mock.method(Video, "findById", async () => null);
  const notFoundRes = await invokeController(handler, {
    user: { _id: ownerId },
    params: { videoId: videoId.toString() },
  });
  assert.equal(notFoundRes.error.statusCode, 404);

  t.mock.method(Video, "findById", async () => ({
    _id: videoId,
    owner: otherId,
    source: { s3Key: `raw/${videoId.toString()}/original.mp4` },
  }));
  const forbiddenRes = await invokeController(handler, {
    user: { _id: ownerId },
    params: { videoId: videoId.toString() },
  });
  assert.equal(forbiddenRes.error.statusCode, 403);

  // Spoofed PNG uploaded under raw/<videoId>/original.mp4 -> 400, R2 deleted, status=FAILED, no enqueue
  currentRangePayload = pngBytes;
  const spoofedVideo = {
    _id: videoId,
    owner: ownerId,
    status: "UPLOADING",
    source: { s3Key: `raw/${videoId.toString()}/original.mp4`, isWebPlayable: false },
    processing: { progress: 0, error: null },
    saveCalls: 0,
    async save() {
      this.saveCalls += 1;
    },
  };
  t.mock.method(Video, "findById", async () => spoofedVideo);

  const spoofRes = await invokeController(handler, {
    user: { _id: ownerId },
    params: { videoId: videoId.toString() },
  });
  assert.equal(spoofRes.error.statusCode, 400);
  assert.equal(spoofedVideo.status, "FAILED");
  assert.match(spoofedVideo.processing.error, /Invalid MP4/);
  assert.equal(spoofedVideo.source.isWebPlayable, false);
  assert.deepEqual(deletedKeys, [`raw/${videoId.toString()}/original.mp4`]);
  assert.equal(enqueuedPayloads.length, 0);

  // Valid MP4 -> 202, status=PROCESSING, isWebPlayable=true, enqueued { videoId, s3Key }, returns { video, rawUrl }
  currentRangePayload = mp4Bytes;
  const ownedVideo = {
    _id: videoId,
    owner: ownerId,
    status: "UPLOADING",
    source: { s3Key: `raw/${videoId.toString()}/original.mp4`, isWebPlayable: false },
    playback: { hlsManifestKey: null, packaging: "CMAF", availableResolutions: [] },
    processing: { progress: 0, error: "stale error" },
    saveCalls: 0,
    async save() {
      this.saveCalls += 1;
    },
  };
  t.mock.method(Video, "findById", async () => ownedVideo);

  const okRes = await invokeController(handler, {
    user: { _id: ownerId },
    params: { videoId: videoId.toString() },
    body: {
      title: "Valid MP4 Title",
      description: "Valid MP4 Desc",
      thumbnailKey: "videos/thumbnails/t.jpg",
    },
  });
  assert.equal(okRes.statusCode, 202);
  assert.equal(okRes.headers["x-content-type-options"], "nosniff");
  assert.equal(ownedVideo.status, "PROCESSING");
  assert.equal(ownedVideo.source.isWebPlayable, true);
  assert.equal(ownedVideo.processing.error, null);
  assert.equal(ownedVideo.processing.jobId, "bull-job-1");
  assert.equal(ownedVideo.saveCalls, 1);
  assert.deepEqual(enqueuedPayloads, [
    {
      videoId: videoId.toString(),
      s3Key: `raw/${videoId.toString()}/original.mp4`,
    },
  ]);
  assert.equal(
    okRes.body.data.rawUrl,
    `https://cdn.novaplay.example/raw/${videoId.toString()}/original.mp4`
  );
  assert.equal(okRes.body.data.video.status, "PROCESSING");
  assert.equal(okRes.body.data.jobId, "bull-job-1");
});

test("getVideoStatus and retryVideoTranscode enforce ownership, status rules, and return 200/202/400/403/404", async (t) => {
  const ownerId = oid("940");
  const otherId = oid("941");
  const videoId = oid("942");

  const statusHandler = createGetVideoStatusHandler({
    resolveR2PublicUrl: (key) => `https://cdn.novaplay.example/${key}`,
  });

  t.mock.method(Video, "findById", async () => null);
  const notFoundStatus = await invokeController(statusHandler, {
    user: { _id: ownerId },
    params: { videoId: videoId.toString() },
  });
  assert.equal(notFoundStatus.error.statusCode, 404);

  const videoDoc = {
    _id: videoId,
    owner: ownerId,
    status: "FAILED",
    source: { s3Key: `raw/${videoId.toString()}/original.mp4`, isWebPlayable: true },
    playback: { hlsManifestKey: null, thumbnailKey: "videos/thumbnails/a.jpg", packaging: "CMAF" },
    processing: { jobId: "old-job", progress: 40, error: "ffprobe error" },
    async save() {},
  };

  t.mock.method(Video, "findById", async () => ({ ...videoDoc, owner: otherId }));
  const forbiddenStatus = await invokeController(statusHandler, {
    user: { _id: ownerId },
    params: { videoId: videoId.toString() },
  });
  assert.equal(forbiddenStatus.error.statusCode, 403);

  t.mock.method(Video, "findById", async () => videoDoc);
  const okStatus = await invokeController(statusHandler, {
    user: { _id: ownerId },
    params: { videoId: videoId.toString() },
  });
  assert.equal(okStatus.statusCode, 200);
  assert.equal(okStatus.body.data.status, "FAILED");
  assert.equal(
    okStatus.body.data.rawUrl,
    `https://cdn.novaplay.example/raw/${videoId.toString()}/original.mp4`
  );

  const retryPayloads = [];
  const retryHandler = createRetryVideoTranscodeHandler({
    enqueueVideoTranscodeJob: async (payload) => {
      retryPayloads.push(payload);
      return { jobId: "retry-job-2" };
    },
  });

  t.mock.method(Video, "findById", async () => ({ ...videoDoc, owner: otherId }));
  const forbiddenRetry = await invokeController(retryHandler, {
    user: { _id: ownerId },
    params: { videoId: videoId.toString() },
  });
  assert.equal(forbiddenRetry.error.statusCode, 403);

  t.mock.method(Video, "findById", async () => ({
    ...videoDoc,
    status: "READY",
  }));
  const badStateRetry = await invokeController(retryHandler, {
    user: { _id: ownerId },
    params: { videoId: videoId.toString() },
  });
  assert.equal(badStateRetry.error.statusCode, 400);

  t.mock.method(Video, "findById", async () => videoDoc);
  const okRetry = await invokeController(retryHandler, {
    user: { _id: ownerId },
    params: { videoId: videoId.toString() },
  });
  assert.equal(okRetry.statusCode, 202);
  assert.equal(videoDoc.status, "PROCESSING");
  assert.equal(videoDoc.processing.progress, 0);
  assert.equal(videoDoc.processing.error, null);
  assert.equal(videoDoc.processing.jobId, "retry-job-2");
  assert.deepEqual(retryPayloads, [
    { videoId: videoId.toString(), s3Key: `raw/${videoId.toString()}/original.mp4` },
  ]);
});

test("getAllVideos excludes UPLOADING, PROCESSING, and FAILED videos while preserving READY and status-less videos", async (t) => {
  const vReady = oid("931");
  const vLegacy = oid("932");
  const vUploading = oid("933");
  const vProcessing = oid("935");
  const vFailed = oid("936");

  const docs = [
    {
      _id: vReady,
      isPublished: true,
      status: "READY",
      playback: { hlsManifestKey: `hls/${vReady}/master.m3u8`, thumbnailKey: "videos/thumbnails/r.jpg" },
      source: { s3Key: `raw/${vReady}/original.mp4`, durationSec: 45 },
    },
    { _id: vLegacy, isPublished: true, videoFile: "https://cdn.example/legacy.mp4", thumbnail: "https://cdn.example/legacy.jpg" },
    { _id: vUploading, isPublished: true, status: "UPLOADING" },
    { _id: vProcessing, isPublished: true, status: "PROCESSING" },
    { _id: vFailed, isPublished: true, status: "FAILED" },
  ];

  let capturedMatch = null;
  t.mock.method(Video, "aggregate", async (pipeline) => {
    capturedMatch = pipeline[0].$match;
    const excluded = new Set(capturedMatch.status?.$nin ?? []);
    return docs.filter((d) => d.isPublished && !excluded.has(d.status));
  });

  const res = await invokeController(getAllVideos, {
    query: { filter: "all", limit: "12" },
  });

  assert.equal(res.statusCode, 200);
  assert.ok(capturedMatch.status.$nin.includes("UPLOADING"));
  assert.ok(capturedMatch.status.$nin.includes("PROCESSING"));
  assert.ok(capturedMatch.status.$nin.includes("FAILED"));
  assert.deepEqual(
    res.body.data.docs.map((d) => d._id.toString()),
    [vReady.toString(), vLegacy.toString()]
  );
  assert.equal(res.body.data.docs[0].duration, 45);
});

test("getMyVideos projects lifecycle fields and deleteVideo removes source.s3Key, thumbnailKey, and hls prefix", async (t) => {
  const ownerId = oid("950");
  const videoId = oid("951");

  t.mock.method(Video, "aggregate", async () => [
    {
      _id: videoId,
      title: "Studio Video",
      status: "PROCESSING",
      source: { s3Key: `raw/${videoId}/original.mp4`, isWebPlayable: true, durationSec: 20 },
      playback: { hlsManifestKey: null, thumbnailKey: "videos/thumbnails/s.jpg", packaging: "CMAF" },
      processing: { progress: 55, error: null },
      likeCount: 2,
      commentCount: 1,
    },
  ]);

  const myRes = await invokeController(getMyVideos, {
    user: { _id: ownerId },
  });
  assert.equal(myRes.statusCode, 200);
  assert.equal(myRes.body.data[0].status, "PROCESSING");
  assert.equal(myRes.body.data[0].processing.progress, 55);

  const deletedAssets = [];
  const deletedPrefixes = [];
  let deletedDoc = false;

  t.mock.method(Video, "findById", async () => ({
    _id: videoId,
    owner: ownerId,
    videoPublicId: "videos/raw/legacy.mp4",
    thumbnailPublicId: "videos/thumbnails/s.jpg",
    source: { s3Key: `raw/${videoId}/original.mp4` },
    playback: { thumbnailKey: "videos/thumbnails/s.jpg" },
    deleteOne: async () => {
      deletedDoc = true;
    },
  }));
  const { Playlist } = await import("../src/models/playlist.model.js");
  t.mock.method(Playlist, "updateMany", async () => ({ acknowledged: true }));
  t.mock.method(User, "updateMany", async () => ({ acknowledged: true }));

  const deleteHandler = createDeleteVideoHandler({
    safeDeleteAsset: async (key) => {
      deletedAssets.push(key);
      return { deleted: true };
    },
    safeDeletePrefix: async (prefix) => {
      deletedPrefixes.push(prefix);
      return { deletedCount: 4 };
    },
  });

  const delRes = await invokeController(deleteHandler, {
    user: { _id: ownerId },
    params: { videoId: videoId.toString() },
  });
  assert.equal(delRes.statusCode, 200);
  assert.equal(deletedDoc, true);
  assert.deepEqual(deletedAssets.sort(), [
    `raw/${videoId}/original.mp4`,
    "videos/raw/legacy.mp4",
    "videos/thumbnails/s.jpg",
  ]);
  assert.deepEqual(deletedPrefixes, [`hls/${videoId}/`]);
});
