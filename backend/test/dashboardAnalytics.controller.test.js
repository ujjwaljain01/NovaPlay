import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import dashboardRouter from "../src/routes/dashboard.routes.js";
import { getChannelAnalytics } from "../src/controllers/dashboard.controller.js";
import { verifyJWT } from "../src/middlewares/auth.middleware.js";
import { Video } from "../src/models/video.model.js";
import { Subscription } from "../src/models/subscription.model.js";
import { Like } from "../src/models/like.model.js";
import { Comment } from "../src/models/comment.model.js";
import { ChannelDailyMetric } from "../src/models/channelDailyMetric.model.js";
import {
  buildAnalyticsWindow,
  getUtcDayStart,
  mergeAnalyticsSeries,
} from "../src/utils/analyticsDate.js";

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

test("GET /api/v1/dashboard/analytics route requires verifyJWT", () => {
  assert.equal(dashboardRouter.stack[0].handle, verifyJWT);
  const analyticsLayer = dashboardRouter.stack.find(
    (layer) => layer.route?.path === "/analytics"
  );
  assert.ok(analyticsLayer);
  const getHandles = analyticsLayer.route.stack
    .filter((entry) => entry.method === "get")
    .map((entry) => entry.handle);
  assert.equal(getHandles.at(-1), getChannelAnalytics);
});

test("getChannelAnalytics rejects unauthenticated requests with 401 and invalid params with 400", async () => {
  const unauthRes = await invokeController(getChannelAnalytics, {
    query: {},
  });
  assert.equal(unauthRes.error.statusCode, 401);

  const userId = oid("101");

  const badRange = await invokeController(getChannelAnalytics, {
    user: { _id: userId },
    query: { range: "14d" },
  });
  assert.equal(badRange.error.statusCode, 400);

  const arrayRange = await invokeController(getChannelAnalytics, {
    user: { _id: userId },
    query: { range: ["7d", "30d"] },
  });
  assert.equal(arrayRange.error.statusCode, 400);

  const badGranularity = await invokeController(getChannelAnalytics, {
    user: { _id: userId },
    query: { range: "30d", granularity: "month" },
  });
  assert.equal(badGranularity.error.statusCode, 400);
});

test("getChannelAnalytics returns 30 zero-filled UTC buckets for new creators with zero history", async (t) => {
  const userId = oid("202");

  t.mock.method(Video, "find", () => ({
    select: () => ({
      lean: async () => [],
    }),
  }));
  t.mock.method(ChannelDailyMetric, "aggregate", async () => []);
  t.mock.method(Subscription, "aggregate", async () => []);

  let likeCalled = false;
  let commentCalled = false;
  t.mock.method(Like, "aggregate", async () => {
    likeCalled = true;
    return [];
  });
  t.mock.method(Comment, "aggregate", async () => {
    commentCalled = true;
    return [];
  });

  const res = await invokeController(getChannelAnalytics, {
    user: { _id: userId },
    query: {},
  });

  assert.equal(res.statusCode, 200);
  assert.equal(likeCalled, false);
  assert.equal(commentCalled, false);
  assert.equal(res.body.data.range, "30d");
  assert.equal(res.body.data.granularity, "day");
  assert.equal(res.body.data.series.length, 30);
  assert.deepEqual(res.body.data.totals, {
    views: 0,
    subscribers: 0,
    likes: 0,
    comments: 0,
  });

  for (let i = 0; i < res.body.data.series.length; i += 1) {
    const point = res.body.data.series[i];
    assert.match(point.date, /^\d{4}-\d{2}-\d{2}T00:00:00\.000Z$/);
    assert.deepEqual(
      {
        views: point.views,
        subscribers: point.subscribers,
        likes: point.likes,
        comments: point.comments,
      },
      { views: 0, subscribers: 0, likes: 0, comments: 0 }
    );
    if (i > 0) {
      assert.ok(point.date > res.body.data.series[i - 1].date);
    }
  }
});

test("getChannelAnalytics aggregates sparse 7d activity with zero-filled gaps and accurate totals", async (t) => {
  const userId = oid("303");
  const v1 = oid("401");
  const today = getUtcDayStart(new Date());
  const twoDaysAgo = new Date(today.getTime() - 2 * 24 * 60 * 60 * 1000);

  t.mock.method(Video, "find", () => ({
    select: () => ({
      lean: async () => [{ _id: v1 }],
    }),
  }));
  t.mock.method(ChannelDailyMetric, "aggregate", async () => [
    { _id: twoDaysAgo, count: 15 },
    { _id: today, count: 25 },
  ]);
  t.mock.method(Subscription, "aggregate", async () => [
    { _id: today, count: 3 },
  ]);
  t.mock.method(Like, "aggregate", async () => [
    { _id: twoDaysAgo, count: 4 },
    { _id: today, count: 6 },
  ]);
  t.mock.method(Comment, "aggregate", async () => [
    { _id: twoDaysAgo, count: 2 },
  ]);

  const res = await invokeController(getChannelAnalytics, {
    user: { _id: userId },
    query: { range: "7d", granularity: "day" },
  });

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.range, "7d");
  assert.equal(res.body.data.series.length, 7);
  assert.deepEqual(res.body.data.totals, {
    views: 40,
    subscribers: 3,
    likes: 10,
    comments: 2,
  });

  const zeroDays = res.body.data.series.filter(
    (p) => p.views === 0 && p.subscribers === 0 && p.likes === 0 && p.comments === 0
  );
  assert.equal(zeroDays.length, 5);
});

test("getChannelAnalytics supports 90d weekly granularity with Monday-aligned UTC buckets", async (t) => {
  const userId = oid("505");

  t.mock.method(Video, "find", () => ({
    select: () => ({
      lean: async () => [],
    }),
  }));
  t.mock.method(ChannelDailyMetric, "aggregate", async () => []);
  t.mock.method(Subscription, "aggregate", async () => []);

  const res = await invokeController(getChannelAnalytics, {
    user: { _id: userId },
    query: { range: "90d", granularity: "week" },
  });

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.range, "90d");
  assert.equal(res.body.data.granularity, "week");
  assert.ok(res.body.data.series.length >= 13 && res.body.data.series.length <= 14);
  for (const bucket of res.body.data.series) {
    assert.equal(new Date(bucket.date).getUTCDay(), 1);
  }
});

test("buildAnalyticsWindow and mergeAnalyticsSeries produce contiguous buckets for 7d/30d/90d", () => {
  const fixedNow = new Date("2026-12-04T18:30:00.000Z");
  const w90 = buildAnalyticsWindow({
    range: "90d",
    granularity: "day",
    now: fixedNow,
  });
  assert.equal(w90.buckets.length, 90);
  assert.equal(w90.startDate.toISOString(), "2026-09-06T00:00:00.000Z");
  assert.equal(w90.endDate.toISOString(), "2026-12-04T00:00:00.000Z");

  const merged = mergeAnalyticsSeries(w90.buckets, {
    viewRows: [{ _id: "2026-09-06T00:00:00.000Z", count: 12 }],
    likeRows: [{ _id: "2026-12-04T00:00:00.000Z", count: 5 }],
  });
  assert.equal(merged.series[0].views, 12);
  assert.equal(merged.series[89].likes, 5);
  assert.deepEqual(merged.totals, {
    views: 12,
    subscribers: 0,
    likes: 5,
    comments: 0,
  });
});
