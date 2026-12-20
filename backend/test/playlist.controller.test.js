import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import playlistRouter from "../src/routes/playlist.routes.js";
import {
  createPlaylist,
  getChannelPublicPlaylists,
  getPlaylistById,
  getUserPlaylists,
  getWatchLaterPlaylist,
  reorderPlaylistVideos,
  updatePlaylist,
} from "../src/controllers/playlist.controller.js";
import { optionalVerifyJWT, verifyJWT } from "../src/middlewares/auth.middleware.js";
import { Playlist } from "../src/models/playlist.model.js";
import { ensureWatchLaterPlaylist as ensureOnboardingWatchLater } from "../src/services/userOnboarding.service.js";

const oid = (hexSuffix) =>
  new mongoose.Types.ObjectId(hexSuffix.padStart(24, "0"));

const invokeController = (handler, req) =>
  new Promise((resolve) => {
    const res = {
      statusCode: 200,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(payload) {
        resolve({ statusCode: this.statusCode, body: payload, error: null });
        return this;
      },
    };
    handler(req, res, (error) => {
      resolve({ statusCode: error?.statusCode ?? 500, body: null, error });
    });
  });

test("playlistRouter mounts GET /channel/:userId publicly before /:playlistId and attaches verifyJWT to protected routes", () => {
  const globalJwtLayer = playlistRouter.stack.find(
    (layer) => !layer.route && layer.handle === verifyJWT
  );
  assert.equal(globalJwtLayer, undefined, "Global router.use(verifyJWT) must not be mounted");

  const routeLayers = playlistRouter.stack.filter((layer) => layer.route);
  const channelIndex = routeLayers.findIndex(
    (layer) => layer.route.path === "/channel/:userId"
  );
  const detailIndex = routeLayers.findIndex(
    (layer) => layer.route.path === "/:playlistId"
  );

  assert.ok(channelIndex >= 0, "Expected /channel/:userId route");
  assert.ok(detailIndex > channelIndex, "/channel/:userId must be registered before /:playlistId");

  const channelHandles = routeLayers[channelIndex].route.stack
    .filter((entry) => entry.method === "get")
    .map((entry) => entry.handle);
  assert.equal(channelHandles.includes(verifyJWT), false);
  assert.equal(channelHandles[0], optionalVerifyJWT);
  assert.equal(channelHandles.at(-1), getChannelPublicPlaylists);

  const expectedProtectedPaths = [
    { path: "/", method: "post" },
    { path: "/watch-later", method: "get" },
    { path: "/:playlistId", method: "get" },
    { path: "/:playlistId", method: "patch" },
    { path: "/:playlistId", method: "delete" },
    { path: "/:playlistId/reorder", method: "patch" },
    { path: "/add/:videoId/:playlistId", method: "patch" },
    { path: "/remove/:videoId/:playlistId", method: "patch" },
    { path: "/user/:userId", method: "get" },
  ];

  for (const { path, method } of expectedProtectedPaths) {
    const layer = routeLayers.find((entry) => entry.route.path === path);
    assert.ok(layer, `Expected route ${path}`);
    const handles = layer.route.stack
      .filter((entry) => entry.method === method)
      .map((entry) => entry.handle);
    assert.equal(handles[0], verifyJWT, `Expected verifyJWT on ${method.toUpperCase()} ${path}`);
  }

  const reorderLayer = routeLayers.find(
    (layer) => layer.route.path === "/:playlistId/reorder"
  );
  const patchHandles = reorderLayer.route.stack
    .filter((entry) => entry.method === "patch")
    .map((entry) => entry.handle);
  assert.equal(patchHandles.at(-1), reorderPlaylistVideos);
});

test("getPlaylistById and getWatchLaterPlaylist preserve persisted $videos order in aggregation pipeline", async (t) => {
  const userId = oid("101");
  const playlistId = oid("201");
  const v1 = oid("301");
  const v2 = oid("302");
  const v3 = oid("303");

  const capturedPipelines = [];

  t.mock.method(Playlist, "aggregate", async (pipeline) => {
    capturedPipelines.push(pipeline);
    return [
      {
        _id: playlistId,
        name: "Ordered Playlist",
        description: "Desc",
        isSystem: false,
        systemType: null,
        videos: [
          { _id: v3, title: "Third", thumbnail: "t3", duration: 30 },
          { _id: v1, title: "First", thumbnail: "t1", duration: 10 },
          { _id: v2, title: "Second", thumbnail: "t2", duration: 20 },
        ],
        owner: { _id: userId, fullName: "Owner", avatar: "a.png" },
      },
    ];
  });

  t.mock.method(Playlist, "findOneAndUpdate", async () => ({
    _id: playlistId,
    name: "Watch Later",
    description: "Saved videos to watch later",
    owner: userId,
    isSystem: true,
    systemType: "watch_later",
    videos: [v3, v1, v2],
  }));

  const detailResult = await invokeController(getPlaylistById, {
    params: { playlistId: playlistId.toString() },
    user: { _id: userId },
  });
  assert.equal(detailResult.statusCode, 200);
  assert.deepEqual(
    detailResult.body.data.videos.map((v) => v._id.toString()),
    [v3.toString(), v1.toString(), v2.toString()]
  );

  const watchLaterResult = await invokeController(getWatchLaterPlaylist, {
    user: { _id: userId },
  });
  assert.equal(watchLaterResult.statusCode, 200);

  assert.equal(capturedPipelines.length, 2);
  for (const pipeline of capturedPipelines) {
    const lookupIndex = pipeline.findIndex((stage) => stage.$lookup?.from === "videos");
    assert.ok(lookupIndex >= 0);
    const reorderStage = pipeline[lookupIndex + 1];
    assert.ok(reorderStage?.$addFields?.videoDetails, "Expected $addFields stage right after videos $lookup");
    const serialized = JSON.stringify(reorderStage);
    assert.match(serialized, /"\$map"/);
    assert.match(serialized, /"\$videos"/);
    assert.match(serialized, /"\$\$video\._id"/);
    assert.match(serialized, /"\$\$videoId"/);

    const projectStage = pipeline.at(-1)?.$project;
    assert.deepEqual(projectStage?.visibility, { $ifNull: ["$visibility", "private"] });
  }
});

test("reorderPlaylistVideos validates inputs, ownership, and exact permutations", async (t) => {
  const ownerId = oid("101");
  const otherUserId = oid("102");
  const playlistId = oid("201");
  const v1 = oid("301");
  const v2 = oid("302");
  const v3 = oid("303");
  const vUnknown = oid("399");

  // Invalid playlistId -> 400
  const invalidPid = await invokeController(reorderPlaylistVideos, {
    params: { playlistId: "not-an-object-id" },
    body: { videoIds: [] },
    user: { _id: ownerId },
  });
  assert.equal(invalidPid.statusCode, 400);

  // Non-array videoIds -> 400
  const nonArray = await invokeController(reorderPlaylistVideos, {
    params: { playlistId: playlistId.toString() },
    body: { videoIds: "bad" },
    user: { _id: ownerId },
  });
  assert.equal(nonArray.statusCode, 400);

  // Invalid ObjectId inside videoIds -> 400
  const invalidVideoId = await invokeController(reorderPlaylistVideos, {
    params: { playlistId: playlistId.toString() },
    body: { videoIds: [v1.toString(), "invalid-id"] },
    user: { _id: ownerId },
  });
  assert.equal(invalidVideoId.statusCode, 400);

  // Playlist not found -> 404
  t.mock.method(Playlist, "findById", async () => null);
  const notFound = await invokeController(reorderPlaylistVideos, {
    params: { playlistId: playlistId.toString() },
    body: { videoIds: [v1.toString()] },
    user: { _id: ownerId },
  });
  assert.equal(notFound.statusCode, 404);

  // Non-owner -> 403
  let saveCalls = 0;
  const makePlaylistDoc = (isSystem = false) => ({
    _id: playlistId,
    owner: ownerId,
    isSystem,
    videos: [v1, v2, v3],
    async save() {
      saveCalls += 1;
      return this;
    },
  });

  t.mock.method(Playlist, "findById", async () => makePlaylistDoc(false));

  const forbidden = await invokeController(reorderPlaylistVideos, {
    params: { playlistId: playlistId.toString() },
    body: { videoIds: [v3.toString(), v1.toString(), v2.toString()] },
    user: { _id: otherUserId },
  });
  assert.equal(forbidden.statusCode, 403);
  assert.equal(saveCalls, 0);

  // Missing video -> 400
  const missingVideo = await invokeController(reorderPlaylistVideos, {
    params: { playlistId: playlistId.toString() },
    body: { videoIds: [v1.toString(), v2.toString()] },
    user: { _id: ownerId },
  });
  assert.equal(missingVideo.statusCode, 400);

  // Unknown video -> 400
  const unknownVideo = await invokeController(reorderPlaylistVideos, {
    params: { playlistId: playlistId.toString() },
    body: { videoIds: [v1.toString(), v2.toString(), vUnknown.toString()] },
    user: { _id: ownerId },
  });
  assert.equal(unknownVideo.statusCode, 400);

  // Duplicate video -> 400
  const duplicateVideo = await invokeController(reorderPlaylistVideos, {
    params: { playlistId: playlistId.toString() },
    body: { videoIds: [v1.toString(), v1.toString(), v2.toString()] },
    user: { _id: ownerId },
  });
  assert.equal(duplicateVideo.statusCode, 400);
  assert.equal(saveCalls, 0);

  // Valid reorder for custom playlist -> 200
  const customDoc = makePlaylistDoc(false);
  t.mock.method(Playlist, "findById", async () => customDoc);

  const validCustom = await invokeController(reorderPlaylistVideos, {
    params: { playlistId: playlistId.toString() },
    body: { videoIds: [v3.toString(), v1.toString(), v2.toString()] },
    user: { _id: ownerId },
  });
  assert.equal(validCustom.statusCode, 200);
  assert.equal(saveCalls, 1);
  assert.deepEqual(
    customDoc.videos.map((id) => id.toString()),
    [v3.toString(), v1.toString(), v2.toString()]
  );

  // Valid reorder for Watch Later (isSystem: true) -> 200
  const watchLaterDoc = makePlaylistDoc(true);
  t.mock.method(Playlist, "findById", async () => watchLaterDoc);

  const validWatchLater = await invokeController(reorderPlaylistVideos, {
    params: { playlistId: playlistId.toString() },
    body: { videoIds: [v2.toString(), v3.toString(), v1.toString()] },
    user: { _id: ownerId },
  });
  assert.equal(validWatchLater.statusCode, 200);
  assert.equal(saveCalls, 2);
  assert.deepEqual(
    watchLaterDoc.videos.map((id) => id.toString()),
    [v2.toString(), v3.toString(), v1.toString()]
  );
});

test("Playlist schema defaults visibility to private, validates enum, and indexes public lookups", () => {
  const ownerId = oid("101");
  const defaultDoc = new Playlist({
    name: "My List",
    description: "Desc",
    owner: ownerId,
  });
  assert.equal(defaultDoc.visibility, "private");
  assert.equal(defaultDoc.validateSync(), undefined);

  const publicDoc = new Playlist({
    name: "Public List",
    description: "Desc",
    owner: ownerId,
    visibility: "public",
  });
  assert.equal(publicDoc.validateSync(), undefined);

  const invalidDoc = new Playlist({
    name: "Invalid List",
    description: "Desc",
    owner: ownerId,
    visibility: "unlisted",
  });
  const validationError = invalidDoc.validateSync();
  assert.ok(validationError?.errors?.visibility, "Expected enum validation error for unlisted visibility");

  const indexes = Playlist.schema.indexes();
  assert.ok(
    indexes.some(
      ([fields]) =>
        fields.owner === 1 &&
        fields.visibility === 1 &&
        fields.isSystem === 1 &&
        fields.updatedAt === -1
    ),
    "Expected compound index for public channel playlist queries"
  );
});

test("ensureWatchLaterPlaylist sets visibility to private during onboarding and lazy upsert", async (t) => {
  const userId = oid("111");
  const capturedUpdates = [];

  const mockModel = {
    async findOneAndUpdate(_filter, update) {
      capturedUpdates.push(update);
      return {
        _id: oid("222"),
        owner: userId,
        isSystem: true,
        systemType: "watch_later",
        visibility: "private",
        videos: [],
      };
    },
  };

  await ensureOnboardingWatchLater(userId, mockModel);
  assert.equal(capturedUpdates[0].$setOnInsert.visibility, "private");

  t.mock.method(Playlist, "findOneAndUpdate", async (_filter, update) => {
    capturedUpdates.push(update);
    return {
      _id: oid("222"),
      owner: userId,
      isSystem: true,
      systemType: "watch_later",
      visibility: "private",
      videos: [],
    };
  });
  t.mock.method(Playlist, "aggregate", async () => []);

  const result = await invokeController(getWatchLaterPlaylist, {
    user: { _id: userId },
  });
  assert.equal(result.statusCode, 200);
  assert.equal(capturedUpdates[1].$setOnInsert.visibility, "private");
});

test("getChannelPublicPlaylists validates userId, enforces public non-system match, and projects only guest-safe fields", async (t) => {
  const channelOwnerId = oid("401");

  const badId = await invokeController(getChannelPublicPlaylists, {
    params: { userId: "bad-id" },
  });
  assert.equal(badId.statusCode, 400);

  let capturedPipeline = null;
  const updatedAt = new Date("2026-12-01T12:00:00Z");

  // Simulate MongoDB filtering against mixed documents (public, private, Watch Later, legacy missing fields)
  const sampleDocs = [
    {
      _id: oid("501"),
      name: "Public Picks",
      description: "Visible",
      owner: channelOwnerId,
      visibility: "public",
      isSystem: false,
      systemType: null,
      videos: [oid("601"), oid("602")],
      firstThumbKey: "videos/thumbnails/1.jpg",
      updatedAt,
    },
    {
      _id: oid("502"),
      name: "Secret List",
      description: "Hidden",
      owner: channelOwnerId,
      visibility: "private",
      isSystem: false,
      systemType: null,
      videos: [],
      updatedAt,
    },
    {
      _id: oid("503"),
      name: "Watch Later",
      description: "Saved",
      owner: channelOwnerId,
      visibility: "private",
      isSystem: true,
      systemType: "watch_later",
      videos: [oid("601")],
      updatedAt,
    },
    {
      _id: oid("504"),
      name: "Legacy No Visibility",
      description: "Old doc",
      owner: channelOwnerId,
      videos: [],
      updatedAt,
    },
    {
      _id: oid("505"),
      name: "Legacy Watch Later Without isSystem",
      description: "Old WL",
      owner: channelOwnerId,
      visibility: "public",
      systemType: "watch_later",
      videos: [],
      updatedAt,
    },
  ];

  t.mock.method(Playlist, "aggregate", async (pipeline) => {
    capturedPipeline = pipeline;
    const match = pipeline.find((s) => s.$match)?.$match ?? {};
    return sampleDocs
      .filter(
        (doc) =>
          doc.owner.toString() === match.owner.toString() &&
          doc.visibility === match.visibility &&
          doc.isSystem !== true &&
          (doc.systemType === null || doc.systemType === undefined)
      )
      .map((doc) => ({
        _id: doc._id,
        name: doc.name,
        description: doc.description,
        thumbnailKey: doc.firstThumbKey ?? null,
        videoCount: doc.videos.length,
        updatedAt: doc.updatedAt,
      }));
  });

  const response = await invokeController(getChannelPublicPlaylists, {
    params: { userId: channelOwnerId.toString() },
  });

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.data.length, 1);
  assert.deepEqual(Object.keys(response.body.data[0]).sort(), [
    "_id",
    "description",
    "name",
    "thumbnailKey",
    "thumbnailUrl",
    "updatedAt",
    "videoCount",
  ]);
  assert.equal(response.body.data[0].name, "Public Picks");
  assert.equal(response.body.data[0].thumbnailKey, "videos/thumbnails/1.jpg");
  assert.equal(response.body.data[0].videoCount, 2);

  const matchStage = capturedPipeline.find((s) => s.$match)?.$match;
  assert.equal(matchStage.visibility, "public");
  assert.deepEqual(matchStage.isSystem, { $ne: true });
  assert.deepEqual(matchStage.$or, [
    { systemType: null },
    { systemType: { $exists: false } },
  ]);

  const sortStage = capturedPipeline.find((s) => s.$sort)?.$sort;
  assert.deepEqual(sortStage, { updatedAt: -1 });

  const projectStage = capturedPipeline.find((s) => s.$project)?.$project;
  assert.equal(projectStage.owner, undefined);
  assert.equal(projectStage.videos, undefined);
  assert.equal(projectStage.isSystem, undefined);
  assert.equal(projectStage.systemType, undefined);
  assert.equal(projectStage.visibility, undefined);

  // Authenticated non-owner still receives only public non-system playlists
  const nonOwnerResponse = await invokeController(getChannelPublicPlaylists, {
    params: { userId: channelOwnerId.toString() },
    user: { _id: oid("999") },
  });
  assert.equal(nonOwnerResponse.statusCode, 200);
  assert.equal(nonOwnerResponse.body.data.length, 1);

  // Authenticated owner visiting their own channel receives all playlists with visibility & isSystem
  t.mock.method(Playlist, "aggregate", async (pipeline) => {
    capturedPipeline = pipeline;
    const match = pipeline.find((s) => s.$match)?.$match ?? {};
    return sampleDocs
      .filter((doc) => doc.owner.toString() === match.owner.toString())
      .map((doc) => ({
        _id: doc._id,
        name: doc.name,
        description: doc.description,
        thumbnail: doc.firstThumb ?? null,
        videoCount: doc.videos.length,
        updatedAt: doc.updatedAt,
        visibility: doc.visibility ?? "private",
        isSystem: doc.isSystem ?? false,
      }));
  });

  const ownerResponse = await invokeController(getChannelPublicPlaylists, {
    params: { userId: channelOwnerId.toString() },
    user: { _id: channelOwnerId },
  });

  assert.equal(ownerResponse.statusCode, 200);
  assert.equal(ownerResponse.body.data.length, 5);
  const ownerMatch = capturedPipeline.find((s) => s.$match)?.$match;
  assert.deepEqual(Object.keys(ownerMatch), ["owner"]);
  const ownerProject = capturedPipeline.find((s) => s.$project)?.$project;
  assert.deepEqual(ownerProject.visibility, { $ifNull: ["$visibility", "private"] });
  assert.deepEqual(ownerProject.isSystem, { $ifNull: ["$isSystem", false] });
  assert.equal(ownerProject.owner, undefined);
  assert.equal(ownerProject.videos, undefined);
});

test("getUserPlaylists rejects non-owners with 403 and includes visibility and updatedAt for owner", async (t) => {
  const ownerId = oid("701");
  const otherId = oid("702");

  const forbidden = await invokeController(getUserPlaylists, {
    params: { userId: ownerId.toString() },
    user: { _id: otherId },
  });
  assert.equal(forbidden.statusCode, 403);

  let capturedPipeline = null;
  t.mock.method(Playlist, "aggregate", async (pipeline) => {
    capturedPipeline = pipeline;
    return [
      {
        _id: oid("703"),
        name: "Private List",
        description: "Desc",
        owner: ownerId,
        visibility: "private",
        isSystem: false,
        systemType: null,
        videos: [],
        totalVideos: 0,
        firstVideoThumbnail: null,
        updatedAt: new Date("2026-12-01T12:00:00Z"),
      },
    ];
  });

  const ownerRes = await invokeController(getUserPlaylists, {
    params: { userId: ownerId.toString() },
    user: { _id: ownerId },
  });
  assert.equal(ownerRes.statusCode, 200);
  const projectStage = capturedPipeline.find((s) => s.$project)?.$project;
  assert.equal(projectStage.visibility, 1);
  assert.equal(projectStage.updatedAt, 1);
});

test("createPlaylist and updatePlaylist validate optional visibility and preserve Watch Later protection", async (t) => {
  const ownerId = oid("801");
  const playlistId = oid("802");

  // Invalid visibility on create -> 400
  const invalidCreate = await invokeController(createPlaylist, {
    body: { name: "Test", description: "Desc", visibility: "unlisted" },
    user: { _id: ownerId },
  });
  assert.equal(invalidCreate.statusCode, 400);

  // Default visibility on create -> private
  let createdPayload = null;
  t.mock.method(Playlist, "findOne", async () => null);
  t.mock.method(Playlist, "create", async (doc) => {
    createdPayload = doc;
    return { _id: playlistId, ...doc };
  });

  const defaultCreate = await invokeController(createPlaylist, {
    body: { name: "Default Private", description: "Desc" },
    user: { _id: ownerId },
  });
  assert.equal(defaultCreate.statusCode, 201);
  assert.equal(createdPayload.visibility, "private");

  // Explicit public visibility on create -> public
  const publicCreate = await invokeController(createPlaylist, {
    body: { name: "Public Playlist", description: "Desc", visibility: "public" },
    user: { _id: ownerId },
  });
  assert.equal(publicCreate.statusCode, 201);
  assert.equal(createdPayload.visibility, "public");

  // Update visibility on custom playlist -> 200
  const customDoc = {
    _id: playlistId,
    owner: ownerId,
    isSystem: false,
    name: "Custom",
    description: "Desc",
    visibility: "private",
    async save() {
      return this;
    },
  };
  t.mock.method(Playlist, "findById", async () => customDoc);

  const invalidUpdate = await invokeController(updatePlaylist, {
    params: { playlistId: playlistId.toString() },
    body: { visibility: "friends" },
    user: { _id: ownerId },
  });
  assert.equal(invalidUpdate.statusCode, 400);

  const validUpdate = await invokeController(updatePlaylist, {
    params: { playlistId: playlistId.toString() },
    body: { visibility: "public" },
    user: { _id: ownerId },
  });
  assert.equal(validUpdate.statusCode, 200);
  assert.equal(customDoc.visibility, "public");

  // Watch Later system playlist still blocked -> 403
  t.mock.method(Playlist, "findById", async () => ({
    _id: playlistId,
    owner: ownerId,
    isSystem: true,
    visibility: "private",
  }));
  const systemBlocked = await invokeController(updatePlaylist, {
    params: { playlistId: playlistId.toString() },
    body: { visibility: "public" },
    user: { _id: ownerId },
  });
  assert.equal(systemBlocked.statusCode, 403);
});
