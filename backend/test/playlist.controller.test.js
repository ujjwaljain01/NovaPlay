import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import playlistRouter from "../src/routes/playlist.routes.js";
import {
  getPlaylistById,
  getWatchLaterPlaylist,
  reorderPlaylistVideos,
} from "../src/controllers/playlist.controller.js";
import { verifyJWT } from "../src/middlewares/auth.middleware.js";
import { Playlist } from "../src/models/playlist.model.js";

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

test("playlistRouter applies verifyJWT and mounts PATCH /:playlistId/reorder", () => {
  const jwtLayer = playlistRouter.stack.find(
    (layer) => !layer.route && layer.handle === verifyJWT
  );
  assert.ok(jwtLayer, "Expected verifyJWT middleware on playlistRouter");

  const reorderLayer = playlistRouter.stack.find(
    (layer) => layer.route?.path === "/:playlistId/reorder"
  );
  assert.ok(reorderLayer, "Expected /:playlistId/reorder route");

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
