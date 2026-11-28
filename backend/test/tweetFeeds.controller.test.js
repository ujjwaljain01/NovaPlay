import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { getExploreFeed } from "../src/controllers/explore.controller.js";
import { globalSearch } from "../src/controllers/search.controller.js";
import { getSubscriptionsFeed } from "../src/controllers/subscription.controller.js";
import { Video } from "../src/models/video.model.js";
import { Tweet } from "../src/models/tweet.model.js";
import { Subscription } from "../src/models/subscription.model.js";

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

test("getExploreFeed omits views from tweet projections and scores trending tweets by engagement", async (t) => {
  let capturedPipeline = null;

  t.mock.method(Tweet, "aggregate", async (pipeline) => {
    capturedPipeline = pipeline;
    return [{ metadata: [{ total: 0 }], data: [] }];
  });

  const trendingTweets = await invokeController(getExploreFeed, {
    params: { category: "trending" },
    query: { type: "tweets" },
  });
  assert.equal(trendingTweets.statusCode, 200);
  const tweetProject = capturedPipeline.find(
    (s) => s.$project && s.$project.feedType?.$literal === "tweet"
  );
  assert.ok(tweetProject);
  assert.equal(tweetProject.$project.views, undefined);

  const velocityStage = capturedPipeline.find(
    (s) => s.$addFields && "velocityScore" in s.$addFields
  );
  assert.ok(velocityStage);
  const numeratorCond = velocityStage.$addFields.velocityScore.$divide[0].$cond;
  assert.deepEqual(numeratorCond[0], { $eq: ["$feedType", "tweet"] });

  t.mock.method(Video, "aggregate", async (pipeline) => {
    capturedPipeline = pipeline;
    return [{ metadata: [{ total: 0 }], data: [] }];
  });

  const gamingAll = await invokeController(getExploreFeed, {
    params: { category: "gaming" },
    query: { type: "all" },
  });
  assert.equal(gamingAll.statusCode, 200);
  const videoProject = capturedPipeline.find(
    (s) => s.$project && s.$project.feedType?.$literal === "video"
  );
  assert.ok(videoProject.$project.views);
  const unionTweetProject = capturedPipeline
    .find((s) => "$unionWith" in s)
    .$unionWith.pipeline.find((s) => "$project" in s);
  assert.equal(unionTweetProject.$project.views, undefined);
});

test("globalSearch omits views on tweet results while keeping video views", async (t) => {
  let capturedPipeline = null;

  t.mock.method(Video, "aggregate", async (pipeline) => {
    capturedPipeline = pipeline;
    return [{ metadata: [{ total: 0 }], data: [] }];
  });

  const allSearch = await invokeController(globalSearch, {
    query: { q: "hello", type: "all" },
  });
  assert.equal(allSearch.statusCode, 200);
  const unionTweetStages = capturedPipeline.find((s) => "$unionWith" in s)
    .$unionWith.pipeline;
  const tweetAddFields = unionTweetStages.find((s) => "$addFields" in s);
  assert.equal(tweetAddFields.$addFields.views, undefined);
  const tweetStripViews = unionTweetStages.find((s) => "$project" in s);
  assert.equal(tweetStripViews.$project.views, 0);

  t.mock.method(Tweet, "aggregate", async (pipeline) => {
    capturedPipeline = pipeline;
    return [{ metadata: [{ total: 0 }], data: [] }];
  });

  const tweetsSearch = await invokeController(globalSearch, {
    query: { q: "hello", type: "tweets" },
  });
  assert.equal(tweetsSearch.statusCode, 200);
  const addFields = capturedPipeline.find(
    (s) => s.$addFields && s.$addFields.contentType === "tweet"
  );
  assert.equal(addFields.$addFields.views, undefined);
  const stripProject = capturedPipeline.find(
    (s) => s.$project && s.$project.ownerDetails === 0
  );
  assert.equal(stripProject.$project.views, 0);
});

test("getSubscriptionsFeed omits views from tweet items while keeping video views", async (t) => {
  const userId = oid("901");
  const channelId = oid("902");
  let capturedPipeline = null;

  t.mock.method(Subscription, "distinct", async () => [channelId]);
  t.mock.method(Video, "aggregate", async (pipeline) => {
    capturedPipeline = pipeline;
    return [];
  });

  const res = await invokeController(getSubscriptionsFeed, {
    user: { _id: userId },
    query: { offset: "0", limit: "20" },
  });
  assert.equal(res.statusCode, 200);
  const videoProject = capturedPipeline.find(
    (s) => s.$project && s.$project.feedType?.$literal === "video"
  );
  assert.equal(videoProject.$project.views, 1);

  const tweetProject = capturedPipeline
    .find((s) => "$unionWith" in s)
    .$unionWith.pipeline.find((s) => "$project" in s);
  assert.equal(tweetProject.$project.views, undefined);
});
