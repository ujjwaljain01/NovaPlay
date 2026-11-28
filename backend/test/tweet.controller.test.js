import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import tweetRouter from "../src/routes/tweet.routes.js";
import {
  deleteTweet,
  getAllTweets,
  getTweetById,
  getUserTweets,
} from "../src/controllers/tweet.controller.js";
import { Tweet } from "../src/models/tweet.model.js";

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

test("Tweet model does not define views and tweet router does not expose /:tweetId/view", () => {
  assert.equal(Tweet.schema.path("views"), undefined);
  const viewRoute = tweetRouter.stack.find(
    (layer) => layer.route?.path === "/:tweetId/view"
  );
  assert.equal(viewRoute, undefined);
});

test("deleteTweet deletes owned tweet and enforces ownership", async (t) => {
  const userId = oid("102");
  const tweetId = oid("203");

  t.mock.method(Tweet, "deleteOne", async () => ({ deletedCount: 1 }));

  const ok = await invokeController(deleteTweet, {
    params: { tweetId: tweetId.toString() },
    user: { _id: userId },
  });
  assert.equal(ok.statusCode, 200);

  t.mock.method(Tweet, "deleteOne", async () => ({ deletedCount: 0 }));
  t.mock.method(Tweet, "findById", async () => ({
    _id: tweetId,
    owner: oid("999"),
  }));

  const forbidden = await invokeController(deleteTweet, {
    params: { tweetId: tweetId.toString() },
    user: { _id: userId },
  });
  assert.equal(forbidden.error.statusCode, 403);
});

test("getAllTweets supports all and recently_uploaded, rejects watched/new_to_you, and strips views", async (t) => {
  const userId = oid("103");
  const t1 = oid("401");
  const t2 = oid("402");
  const t3 = oid("403");
  const dataset = [
    {
      _id: t1,
      content: "first",
      createdAt: new Date("2026-01-01T10:00:00Z"),
      owner: { _id: userId },
      likesCount: 0,
      commentsCount: 0,
      isLiked: false,
    },
    {
      _id: t2,
      content: "second",
      createdAt: new Date("2026-01-03T10:00:00Z"),
      owner: { _id: userId },
      likesCount: 1,
      commentsCount: 0,
      isLiked: true,
    },
    {
      _id: t3,
      content: "third",
      createdAt: new Date("2026-01-02T10:00:00Z"),
      owner: { _id: userId },
      likesCount: 0,
      commentsCount: 1,
      isLiked: false,
    },
  ];

  for (const rejectedFilter of ["watched", "new_to_you", "bogus"]) {
    const res = await invokeController(getAllTweets, {
      query: { filter: rejectedFilter },
      user: { _id: userId },
    });
    assert.equal(res.error.statusCode, 400);
  }

  let capturedPipeline = null;
  t.mock.method(Tweet, "findById", () => ({
    select: () => ({
      lean: async () => ({ _id: t2, createdAt: dataset[1].createdAt }),
    }),
  }));
  t.mock.method(Tweet, "aggregate", async (pipeline) => {
    capturedPipeline = pipeline;
    const sorted = [...dataset].sort(
      (a, b) =>
        b.createdAt - a.createdAt ||
        b._id.toString().localeCompare(a._id.toString())
    );
    const matchOr = pipeline[0].$match.$or;
    const filtered = matchOr
      ? sorted.filter((item) => item.createdAt < dataset[1].createdAt)
      : sorted;
    const limitStage = pipeline.find((s) => "$limit" in s);
    return filtered.slice(0, limitStage.$limit);
  });

  const recentPage1 = await invokeController(getAllTweets, {
    query: { filter: "recently_uploaded", limit: "1" },
  });
  assert.deepEqual(capturedPipeline[1].$sort, { createdAt: -1, _id: -1 });
  assert.equal(recentPage1.body.data.docs[0]._id.toString(), t2.toString());
  assert.equal(recentPage1.body.data.hasNextPage, true);

  const addFieldsStage = capturedPipeline.find((s) => "$addFields" in s);
  assert.equal(addFieldsStage.$addFields.views, undefined);
  const finalProjectStage = [...capturedPipeline]
    .reverse()
    .find((s) => "$project" in s);
  assert.equal(finalProjectStage.$project.views, 0);

  const recentPage2 = await invokeController(getAllTweets, {
    query: {
      filter: "recently_uploaded",
      limit: "1",
      nextCursor: t2.toString(),
    },
  });
  assert.equal(recentPage2.body.data.docs[0]._id.toString(), t3.toString());
  assert.equal(recentPage2.body.data.hasNextPage, true);
});

test("getTweetById and getUserTweets omit views from enrichment pipeline", async (t) => {
  const userId = oid("104");
  const tweetId = oid("404");
  const capturedPipelines = [];

  t.mock.method(Tweet, "aggregate", async (pipeline) => {
    capturedPipelines.push(pipeline);
    return [
      {
        _id: tweetId,
        content: "hello",
        owner: { _id: userId, username: "u", fullName: "U", avatar: "" },
        likesCount: 0,
        commentsCount: 0,
        isLiked: false,
      },
    ];
  });

  const detail = await invokeController(getTweetById, {
    params: { tweetId: tweetId.toString() },
  });
  assert.equal(detail.statusCode, 200);
  assert.equal("views" in detail.body.data, false);

  const userTweets = await invokeController(getUserTweets, {
    params: { userId: userId.toString() },
    query: {},
  });
  assert.equal(userTweets.statusCode, 200);
  assert.equal("views" in userTweets.body.data.tweets[0], false);

  for (const pipeline of capturedPipelines) {
    const addFieldsStage = pipeline.find((s) => "$addFields" in s);
    assert.equal(addFieldsStage.$addFields.views, undefined);
    const finalProject = [...pipeline].reverse().find((s) => "$project" in s);
    assert.equal(finalProject.$project.views, 0);
  }
});
