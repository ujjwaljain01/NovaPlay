import mongoose from "mongoose";
import { Video } from "../models/video.model.js";
import { Subscription } from "../models/subscription.model.js";
import { Like } from "../models/like.model.js";
import { Comment } from "../models/comment.model.js";
import { ChannelDailyMetric } from "../models/channelDailyMetric.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asynchandler.js";
import { attachResolvedVideoUrls } from "../utils/videoMedia.js";
import {
  ANALYTICS_GRANULARITIES,
  ANALYTICS_RANGES,
  buildAnalyticsWindow,
  mergeAnalyticsSeries,
} from "../utils/analyticsDate.js";

const getChannelStats = asyncHandler(async (req, res) => {
  const ownerId = req.user?._id;

  if (!ownerId) {
    throw new ApiError(401, "Unauthorized request");
  }

  const ownerObjectId = new mongoose.Types.ObjectId(ownerId);

  const [subscriberCount, channelStats] = await Promise.all([
    Subscription.countDocuments({ channel: ownerObjectId }),
    Video.aggregate([
      {
        $match: { owner: ownerObjectId },
      },
      {
        $lookup: {
          from: "comments",
          let: { videoId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$targetId", "$$videoId"] },
                    { $eq: ["$targetType", "Video"] },
                  ],
                },
              },
            },
            { $count: "count" },
          ],
          as: "commentStats",
        },
      },
      {
        $lookup: {
          from: "likes",
          let: { videoId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$targetId", "$$videoId"] },
                    { $eq: ["$targetType", "Video"] },
                  ],
                },
              },
            },
            { $count: "count" },
          ],
          as: "likeStats",
        },
      },
      {
        $group: {
          _id: null,
          videos: { $sum: 1 },
          totalViews: { $sum: "$views" },
          totalComments: {
            $sum: { $ifNull: [{ $first: "$commentStats.count" }, 0] },
          },
          totalLikes: {
            $sum: { $ifNull: [{ $first: "$likeStats.count" }, 0] },
          },
        },
      },
    ]),
  ]);

  const statsData = channelStats[0] || {};

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        videos: statsData.videos || 0,
        totalViews: statsData.totalViews || 0,
        subscriberCount,
        totalComments: statsData.totalComments || 0,
        totalLikes: statsData.totalLikes || 0,
      },
      "Channel stats retrieved successfully"
    )
  );
});

const getChannelVideos = asyncHandler(async (req, res) => {
  const ownerId = req.user?._id;

  if (!ownerId) {
    throw new ApiError(401, "Unauthorized request");
  }

  const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(
    Math.max(Number.parseInt(req.query.limit, 10) || 10, 1),
    100
  );

  const aggregate = Video.aggregate([
    { 
      // 1. Filter by owner immediately to leverage indexing
      $match: { owner: new mongoose.Types.ObjectId(ownerId) } 
    },
    { 
      // 2. Lookup total comments for each video
      $lookup: {
        from: "comments",
        localField: "_id",
        foreignField: "video",
        as: "comments"
      }
    },
    { 
      // 3. Lookup total likes for each video
      $lookup: {
        from: "likes",
        localField: "_id",
        foreignField: "targetId",
        as: "likes"
      }
    },
    {
      // 4. Transform data and project metrics
      $project: {
        title: 1,
        thumbnailKey: 1,
        status: 1,
        source: 1,
        playback: 1,
        views: 1,
        isPublished: 1,
        duration: 1,
        createdAt: 1,
        commentCount: { $size: "$comments" },
        likeCount: {
          $size: {
            $filter: {
              input: "$likes",
              as: "like",
              cond: { $eq: ["$$like.targetType", "Video"] }
            }
          }
        }
      }
    },
    { 
      // 5. Sort by latest upload
      $sort: { createdAt: -1 } 
    }
  ]);

  // AggregatePaginate processes the aggregate pipeline efficiently with limits
  const videos = await Video.aggregatePaginate(aggregate, { page, limit });
  if (Array.isArray(videos?.docs)) {
    videos.docs = videos.docs.map((video) => attachResolvedVideoUrls(video));
  }

  return res
    .status(200)
    .json(
      new ApiResponse(200, videos, "Channel videos retrieved successfully")
    );
});

const buildBucketExpression = (dateField, granularity) =>
  granularity === "week"
    ? {
        $dateTrunc: {
          date: `$${dateField}`,
          unit: "week",
          binSize: 1,
          startOfWeek: "monday",
        },
      }
    : {
        $dateTrunc: {
          date: `$${dateField}`,
          unit: "day",
        },
      };

const aggregateMetricSeries = (Model, match, dateField, granularity, sumExpr = 1) =>
  Model.aggregate([
    { $match: match },
    {
      $group: {
        _id: buildBucketExpression(dateField, granularity),
        count: { $sum: sumExpr },
      },
    },
    { $sort: { _id: 1 } },
  ]);

const getChannelAnalytics = asyncHandler(async (req, res) => {
  const ownerId = req.user?._id;

  if (!ownerId) {
    throw new ApiError(401, "Unauthorized request");
  }

  const rawRange = req.query?.range;
  const rawGranularity = req.query?.granularity;

  const range =
    rawRange === undefined || rawRange === ""
      ? "30d"
      : typeof rawRange === "string"
        ? rawRange.trim()
        : null;
  if (!range || !ANALYTICS_RANGES.includes(range)) {
    throw new ApiError(
      400,
      `Invalid analytics range. Expected one of: ${ANALYTICS_RANGES.join(", ")}`
    );
  }

  const granularity =
    rawGranularity === undefined || rawGranularity === ""
      ? "day"
      : typeof rawGranularity === "string"
        ? rawGranularity.trim()
        : null;
  if (!granularity || !ANALYTICS_GRANULARITIES.includes(granularity)) {
    throw new ApiError(
      400,
      `Invalid analytics granularity. Expected one of: ${ANALYTICS_GRANULARITIES.join(", ")}`
    );
  }

  const ownerObjectId = new mongoose.Types.ObjectId(ownerId);
  const windowConfig = buildAnalyticsWindow({ range, granularity });
  const { startDate, endDate, queryEndDate, buckets } = windowConfig;

  const ownedVideos = await Video.find({ owner: ownerObjectId })
    .select("_id")
    .lean();
  const videoIds = ownedVideos.map((video) => video._id);

  const createdRangeFilter = { $gte: startDate, $lte: queryEndDate };

  const [viewRows, subscriberRows, likeRows, commentRows] = await Promise.all([
    aggregateMetricSeries(
      ChannelDailyMetric,
      { owner: ownerObjectId, date: { $gte: startDate, $lte: endDate } },
      "date",
      granularity,
      "$views"
    ),
    aggregateMetricSeries(
      Subscription,
      { channel: ownerObjectId, createdAt: createdRangeFilter },
      "createdAt",
      granularity
    ),
    videoIds.length > 0
      ? aggregateMetricSeries(
          Like,
          {
            targetType: "Video",
            targetId: { $in: videoIds },
            createdAt: createdRangeFilter,
          },
          "createdAt",
          granularity
        )
      : Promise.resolve([]),
    videoIds.length > 0
      ? aggregateMetricSeries(
          Comment,
          {
            targetType: "Video",
            targetId: { $in: videoIds },
            createdAt: createdRangeFilter,
          },
          "createdAt",
          granularity
        )
      : Promise.resolve([]),
  ]);

  const { series, totals } = mergeAnalyticsSeries(buckets, {
    viewRows,
    subscriberRows,
    likeRows,
    commentRows,
  });

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        range,
        granularity,
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        totals,
        series,
      },
      "Channel analytics retrieved successfully"
    )
  );
});

export { getChannelStats, getChannelVideos, getChannelAnalytics };
