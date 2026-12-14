import mongoose from "mongoose";
import { Video } from "../models/video.model.js";
import { User } from "../models/user.model.js";
import { Tweet } from "../models/tweet.model.js";
import { Playlist } from "../models/playlist.model.js";
import { EXPLORE_CATEGORY_TAGS, normalizeTag } from "../utils/hashtags.js";
import {
  PUBLIC_VIDEO_STATUS_FILTER,
  attachResolvedFeedItemUrls,
} from "../utils/videoMedia.js";

export const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Helper function using non-mutating date logic
const getDateFilter = (dateFilter) => {
  const now = new Date();
  switch (dateFilter) {
    case "today":
      return {
        $gte: new Date(now.getFullYear(), now.getMonth(), now.getDate()),
      };
    case "week":
      return { $gte: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000) };
    case "month":
      return {
        $gte: new Date(now.getFullYear(), now.getMonth() - 1, now.getDate()),
      };
    case "year":
      return {
        $gte: new Date(now.getFullYear() - 1, now.getMonth(), now.getDate()),
      };
    default:
      return null;
  }
};

const getOptionalCurrentUserId = (req) =>
  req.user?._id && mongoose.isValidObjectId(req.user._id)
    ? new mongoose.Types.ObjectId(req.user._id)
    : null;

const buildTweetEngagementStages = (currentUserId) => [
  {
    $lookup: {
      from: "likes",
      let: { tweetId: "$_id" },
      pipeline: [
        {
          $match: {
            $expr: {
              $and: [
                { $eq: ["$targetId", "$$tweetId"] },
                { $eq: ["$targetType", "Tweet"] },
              ],
            },
          },
        },
      ],
      as: "likes",
    },
  },
  {
    $lookup: {
      from: "comments",
      let: { tweetId: "$_id" },
      pipeline: [
        {
          $match: {
            $expr: {
              $and: [
                { $eq: ["$targetId", "$$tweetId"] },
                { $eq: ["$targetType", "Tweet"] },
                { $eq: ["$parentCommentId", null] },
              ],
            },
          },
        },
        {
          $lookup: {
            from: "comments",
            localField: "_id",
            foreignField: "parentCommentId",
            as: "replies",
          },
        },
        {
          $project: {
            total: { $add: [1, { $size: "$replies" }] },
          },
        },
      ],
      as: "commentThreads",
    },
  },
  {
    $addFields: {
      likesCount: { $size: "$likes" },
      commentsCount: { $sum: "$commentThreads.total" },
      isLiked: currentUserId
        ? { $in: [currentUserId, "$likes.likedBy"] }
        : false,
    },
  },
  {
    $project: {
      likes: 0,
      commentThreads: 0,
      views: 0,
    },
  },
];

const ownerLookupStages = [
  {
    $lookup: {
      from: "users",
      localField: "owner",
      foreignField: "_id",
      as: "ownerDetails",
    },
  },
  { $unwind: "$ownerDetails" },
  {
    $addFields: {
      owner: {
        _id: "$ownerDetails._id",
        username: "$ownerDetails.username",
        fullName: "$ownerDetails.fullName",
        avatar: "$ownerDetails.avatar",
      },
    },
  },
];

const buildAllPipeline = ({
  videoMatch,
  tweetMatch,
  useTextScore,
  currentUserId,
  skip,
  limit,
}) => [
  { $match: videoMatch },
  ...(useTextScore ? [{ $addFields: { score: { $meta: "textScore" } } }] : []),
  { $addFields: { contentType: "video" } },
  {
    $unionWith: {
      coll: "tweets",
      pipeline: [
        { $match: tweetMatch },
        ...(useTextScore
          ? [{ $addFields: { score: { $meta: "textScore" } } }]
          : []),
        { $addFields: { contentType: "tweet" } },
        ...buildTweetEngagementStages(currentUserId),
      ],
    },
  },
  ...ownerLookupStages,
  { $project: { ownerDetails: 0 } },
  {
    $sort: useTextScore
      ? { score: { $meta: "textScore" }, createdAt: -1 }
      : { createdAt: -1 },
  },
  {
    $facet: {
      metadata: [{ $count: "total" }],
      data: [{ $skip: skip }, { $limit: limit }],
    },
  },
];

const buildScopedPipeline = ({
  type,
  matchStage,
  useTextScore,
  currentUserId,
  skip,
  limit,
}) => {
  const pipeline = [{ $match: matchStage }];

  if (useTextScore) {
    pipeline.push({ $addFields: { score: { $meta: "textScore" } } });
  }

  if (type !== "channel") {
    pipeline.push(
      ...ownerLookupStages,
      {
        $addFields: {
          contentType: type === "tweets" ? "tweet" : type,
        },
      },
      ...(type === "tweets" ? buildTweetEngagementStages(currentUserId) : []),
      {
        $project: {
          ownerDetails: 0,
          ...(type === "tweets" ? { views: 0 } : {}),
        },
      }
    );
  } else {
    const channelProject = {
      _id: 1,
      username: 1,
      fullName: 1,
      avatar: 1,
      createdAt: 1,
    };
    if (useTextScore) {
      channelProject.score = { $meta: "textScore" };
    }

    pipeline.push(
      { $project: channelProject },
      { $addFields: { contentType: "channel" } }
    );
  }

  pipeline.push(
    {
      $sort: useTextScore
        ? { score: { $meta: "textScore" }, createdAt: -1 }
        : { createdAt: -1 },
    },
    {
      $facet: {
        metadata: [{ $count: "total" }],
        data: [{ $skip: skip }, { $limit: limit }],
      },
    }
  );

  return pipeline;
};

const buildRegexMatchForScope = (type, regex, dateRange) => {
  const base = {};
  if (dateRange && type !== "channel") {
    base.createdAt = dateRange;
  }

  if (type === "video") {
    return {
      ...base,
      isPublished: true,
      status: PUBLIC_VIDEO_STATUS_FILTER,
      $or: [{ title: regex }, { description: regex }],
    };
  }
  if (type === "tweets") {
    return {
      ...base,
      content: regex,
    };
  }
  if (type === "channel") {
    return {
      $or: [{ username: regex }, { fullName: regex }],
    };
  }
  if (type === "playlist") {
    return {
      ...base,
      $or: [{ name: regex }, { description: regex }],
    };
  }
  return base;
};

export const globalSearch = async (req, res) => {
  try {
    const {
      q = "",
      tag = "",
      page = 1,
      limit = 10,
      type = "all", // values: all, video, channel, playlist, tweets
      date = "anytime",
    } = req.query;

    const parsedPage = Math.max(1, parseInt(page, 10) || 1);
    const parsedLimit = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
    const skip = (parsedPage - 1) * parsedLimit;
    const dateRange = getDateFilter(date);
    const currentUserId = getOptionalCurrentUserId(req);

    const trimmedQ = typeof q === "string" ? q.trim() : "";
    const explicitTag = normalizeTag(tag);
    const activeTag =
      explicitTag || (trimmedQ.startsWith("#") ? normalizeTag(trimmedQ) : "");
    const lowerQ = trimmedQ.toLowerCase();
    const categoryTags =
      !activeTag && EXPLORE_CATEGORY_TAGS[lowerQ]
        ? EXPLORE_CATEGORY_TAGS[lowerQ]
        : null;

    // MongoDB forbids $meta: "textScore" when $text is omitted or combined inside $or.
    const useTextScore = Boolean(trimmedQ && !activeTag && !categoryTags);

    // ----------------------------------------------------
    // CASE 1: Default View ("all") -> Videos + Tweets Union
    // ----------------------------------------------------
    if (type === "all") {
      const videoMatch = {
        isPublished: true,
        status: PUBLIC_VIDEO_STATUS_FILTER,
      };
      const tweetMatch = {};

      if (activeTag) {
        videoMatch.hashtags = activeTag;
        tweetMatch.hashtags = activeTag;
      } else if (categoryTags) {
        videoMatch.$or = [
          { hashtags: { $in: categoryTags } },
          { $text: { $search: trimmedQ } },
        ];
        tweetMatch.$or = [
          { hashtags: { $in: categoryTags } },
          { $text: { $search: trimmedQ } },
        ];
      } else if (trimmedQ) {
        videoMatch.$text = { $search: trimmedQ };
        tweetMatch.$text = { $search: trimmedQ };
      }

      if (dateRange) {
        videoMatch.createdAt = dateRange;
        tweetMatch.createdAt = dateRange;
      }

      let aggregationResult = await Video.aggregate(
        buildAllPipeline({
          videoMatch,
          tweetMatch,
          useTextScore,
          currentUserId,
          skip,
          limit: parsedLimit,
        })
      );

      let totalResults = aggregationResult[0]?.metadata[0]?.total || 0;
      let results = aggregationResult[0]?.data || [];

      if (totalResults === 0 && useTextScore) {
        const safeRegex = new RegExp(escapeRegex(trimmedQ), "i");
        aggregationResult = await Video.aggregate(
          buildAllPipeline({
            videoMatch: buildRegexMatchForScope("video", safeRegex, dateRange),
            tweetMatch: buildRegexMatchForScope("tweets", safeRegex, dateRange),
            useTextScore: false,
            currentUserId,
            skip,
            limit: parsedLimit,
          })
        );
        totalResults = aggregationResult[0]?.metadata[0]?.total || 0;
        results = aggregationResult[0]?.data || [];
      }

      return res.status(200).json({
        success: true,
        data: {
          results: results.map((item) => attachResolvedFeedItemUrls(item)),
          page: parsedPage,
          hasNextPage: skip + parsedLimit < totalResults,
          totalResults,
        },
      });
    }

    // ----------------------------------------------------
    // CASE 2: Single Dedicated Scope Filter Selected
    // ----------------------------------------------------
    const scopeModels = {
      video: Video,
      channel: User,
      playlist: Playlist,
      tweets: Tweet,
    };

    const queryModel = scopeModels[type];
    if (!queryModel) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid type parameter filter" });
    }

    const matchStage =
      type === "video"
        ? { isPublished: true, status: PUBLIC_VIDEO_STATUS_FILTER }
        : {};
    const supportsHashtags = type === "video" || type === "tweets";

    if (activeTag) {
      if (!supportsHashtags) {
        return res.status(200).json({
          success: true,
          data: {
            results: [],
            page: parsedPage,
            hasNextPage: false,
            totalResults: 0,
          },
        });
      }
      matchStage.hashtags = activeTag;
    } else if (categoryTags && supportsHashtags) {
      matchStage.$or = [
        { hashtags: { $in: categoryTags } },
        { $text: { $search: trimmedQ } },
      ];
    } else if (trimmedQ) {
      matchStage.$text = { $search: trimmedQ };
    }

    if (dateRange && type !== "channel") matchStage.createdAt = dateRange;

    const useSingleTextScore = Boolean(
      trimmedQ && !activeTag && !(categoryTags && supportsHashtags)
    );

    let singleModelAggregation = await queryModel.aggregate(
      buildScopedPipeline({
        type,
        matchStage,
        useTextScore: useSingleTextScore,
        currentUserId,
        skip,
        limit: parsedLimit,
      })
    );

    let totalDocs = singleModelAggregation[0]?.metadata[0]?.total || 0;
    let results = singleModelAggregation[0]?.data || [];

    if (totalDocs === 0 && useSingleTextScore) {
      const safeRegex = new RegExp(escapeRegex(trimmedQ), "i");
      singleModelAggregation = await queryModel.aggregate(
        buildScopedPipeline({
          type,
          matchStage: buildRegexMatchForScope(type, safeRegex, dateRange),
          useTextScore: false,
          currentUserId,
          skip,
          limit: parsedLimit,
        })
      );
      totalDocs = singleModelAggregation[0]?.metadata[0]?.total || 0;
      results = singleModelAggregation[0]?.data || [];
    }

    return res.status(200).json({
      success: true,
      data: {
        results: results.map((item) => attachResolvedFeedItemUrls(item)),
        page: parsedPage,
        hasNextPage: skip + parsedLimit < totalDocs,
        totalResults: totalDocs,
      },
    });
  } catch (error) {
    console.error("Global search error execution:", error);
    return res
      .status(500)
      .json({ success: false, message: "Server search processing failed" });
  }
};
