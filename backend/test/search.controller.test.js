import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import searchRouter from "../src/routes/search.route.js";
import { escapeRegex, globalSearch } from "../src/controllers/search.controller.js";
import { optionalVerifyJWT } from "../src/middlewares/auth.middleware.js";
import { Video } from "../src/models/video.model.js";
import { Tweet } from "../src/models/tweet.model.js";
import { User } from "../src/models/user.model.js";
import { Playlist } from "../src/models/playlist.model.js";

const oid = (hexSuffix) =>
  new mongoose.Types.ObjectId(hexSuffix.padStart(24, "0"));

const invokeController = async (handler, req) => {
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
  await handler(req, res);
  return { statusCode: res.statusCode, body: res.body };
};

test("GET /api/v1/search route uses optionalVerifyJWT before globalSearch", () => {
  const rootLayer = searchRouter.stack.find((layer) => layer.route?.path === "/");
  assert.ok(rootLayer, "Expected '/' route on searchRouter");
  const handlers = rootLayer.route.stack.map((s) => s.handle);
  assert.equal(handlers[0], optionalVerifyJWT);
  assert.equal(handlers[1], globalSearch);
});

test("escapeRegex escapes special regex metacharacters cleanly", () => {
  const escaped = escapeRegex("c++ (2026) [100%]");
  const regex = new RegExp(escaped, "i");
  assert.equal(regex.test("Learn C++ (2026) [100%] today"), true);
  assert.equal(regex.test("Learn C (2026)"), false);
});

test("type=tweets enriches tweet engagement counts and respects authenticated viewer isLiked", async (t) => {
  const userId = oid("101");
  const capturedPipelines = [];

  t.mock.method(Tweet, "aggregate", async (pipeline) => {
    capturedPipelines.push(pipeline);
    return [
      {
        metadata: [{ total: 1 }],
        data: [
          {
            _id: oid("201"),
            content: "Hello #react",
            createdAt: new Date("2026-01-01T12:00:00Z"),
            owner: {
              _id: userId,
              username: "dev",
              fullName: "Dev User",
              avatar: "",
            },
            likesCount: 4,
            commentsCount: 2,
            isLiked: true,
            contentType: "tweet",
          },
        ],
      },
    ];
  });

  const authedRes = await invokeController(globalSearch, {
    query: { q: "react", type: "tweets" },
    user: { _id: userId.toString() },
  });

  assert.equal(authedRes.statusCode, 200);
  assert.equal(authedRes.body.success, true);
  assert.equal(authedRes.body.data.results[0].likesCount, 4);
  assert.equal(authedRes.body.data.results[0].commentsCount, 2);
  assert.equal(authedRes.body.data.results[0].isLiked, true);
  assert.equal("views" in authedRes.body.data.results[0], false);

  const authedPipeline = capturedPipelines[0];
  const likesLookup = authedPipeline.find((s) => s.$lookup?.from === "likes");
  const commentsLookup = authedPipeline.find(
    (s) => s.$lookup?.from === "comments"
  );
  const addFields = authedPipeline.find((s) => s.$addFields?.likesCount);
  const project = authedPipeline.find((s) => s.$project?.views === 0);

  assert.ok(likesLookup, "Expected likes $lookup stage");
  assert.ok(commentsLookup, "Expected comments $lookup stage");
  assert.deepEqual(addFields.$addFields.isLiked, {
    $in: [userId, "$likes.likedBy"],
  });
  assert.equal(project.$project.views, 0);

  // Guest request sets isLiked to false
  await invokeController(globalSearch, {
    query: { q: "react", type: "tweets" },
    user: null,
  });

  const guestAddFields = capturedPipelines[1].find(
    (s) => s.$addFields?.likesCount
  );
  assert.equal(guestAddFields.$addFields.isLiked, false);
});

test("type=all enriches tweets inside $unionWith while keeping videos untouched", async (t) => {
  let capturedPipeline = null;
  t.mock.method(Video, "aggregate", async (pipeline) => {
    capturedPipeline = pipeline;
    return [{ metadata: [{ total: 1 }], data: [{ _id: oid("301"), contentType: "video", views: 50 }] }];
  });

  const res = await invokeController(globalSearch, {
    query: { q: "react", type: "all" },
    user: null,
  });

  assert.equal(res.statusCode, 200);
  const unionStage = capturedPipeline.find((s) => s.$unionWith?.coll === "tweets");
  assert.ok(unionStage, "Expected $unionWith stage for tweets");
  const tweetPipeline = unionStage.$unionWith.pipeline;
  assert.ok(tweetPipeline.some((s) => s.$lookup?.from === "likes"));
  assert.ok(tweetPipeline.some((s) => s.$lookup?.from === "comments"));
  assert.ok(tweetPipeline.some((s) => s.$project?.views === 0));
});

test("partial substring regex fallback runs when $text search returns 0 matches", async (t) => {
  const videoPipelines = [];
  t.mock.method(Video, "aggregate", async (pipeline) => {
    videoPipelines.push(pipeline);
    if (videoPipelines.length === 1) {
      return [{ metadata: [], data: [] }];
    }
    return [
      {
        metadata: [{ total: 1 }],
        data: [
          {
            _id: oid("401"),
            title: "ReactJS Tutorial",
            contentType: "video",
            views: 12,
          },
        ],
      },
    ];
  });

  const res = await invokeController(globalSearch, {
    query: { q: "react", type: "video" },
    user: null,
  });

  assert.equal(res.statusCode, 200);
  assert.equal(videoPipelines.length, 2);
  assert.deepEqual(videoPipelines[0][0].$match.$text, { $search: "react" });
  assert.ok(Array.isArray(videoPipelines[1][0].$match.$or));
  assert.equal(videoPipelines[1][0].$match.$or[0].title instanceof RegExp, true);
  assert.equal(videoPipelines[1][0].$match.$or[0].title.test("ReactJS Tutorial"), true);
  assert.equal(res.body.data.totalResults, 1);

  // Verify type=channel and type=playlist and type=all also fall back safely with special chars
  const userPipelines = [];
  t.mock.method(User, "aggregate", async (pipeline) => {
    userPipelines.push(pipeline);
    return userPipelines.length === 1
      ? [{ metadata: [], data: [] }]
      : [{ metadata: [{ total: 1 }], data: [{ _id: oid("501"), contentType: "channel" }] }];
  });

  const channelRes = await invokeController(globalSearch, {
    query: { q: "c++ (2026)", type: "channel" },
    user: null,
  });
  assert.equal(channelRes.statusCode, 200);
  assert.equal(channelRes.body.data.totalResults, 1);
  assert.equal(
    userPipelines[1][0].$match.$or[0].username.test("c++ (2026)"),
    true
  );

  const playlistPipelines = [];
  t.mock.method(Playlist, "aggregate", async (pipeline) => {
    playlistPipelines.push(pipeline);
    return playlistPipelines.length === 1
      ? [{ metadata: [], data: [] }]
      : [{ metadata: [{ total: 1 }], data: [{ _id: oid("601"), contentType: "playlist" }] }];
  });

  const playlistRes = await invokeController(globalSearch, {
    query: { q: "tut", type: "playlist" },
    user: null,
  });
  assert.equal(playlistRes.statusCode, 200);
  assert.equal(playlistRes.body.data.totalResults, 1);

  const allPipelines = [];
  t.mock.method(Video, "aggregate", async (pipeline) => {
    allPipelines.push(pipeline);
    return allPipelines.length === 1
      ? [{ metadata: [], data: [] }]
      : [{ metadata: [{ total: 1 }], data: [{ _id: oid("701"), contentType: "tweet" }] }];
  });

  const allRes = await invokeController(globalSearch, {
    query: { q: "react", type: "all" },
    user: null,
  });
  assert.equal(allRes.statusCode, 200);
  assert.equal(allPipelines.length, 2);
  const unionStage = allPipelines[1].find((s) => s.$unionWith?.coll === "tweets");
  assert.equal(
    unionStage.$unionWith.pipeline[0].$match.content instanceof RegExp,
    true
  );
});
