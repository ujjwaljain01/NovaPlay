import mongoose from "mongoose";
import { Video } from "../models/video.model.js";
import { Playlist } from "../models/playlist.model.js";
import { User } from "../models/user.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asynchandler.js";
import {
  emptyFeedPage,
  normalizeFeedFilter,
  parseFeedPagination,
  sliceOrderedIds,
} from "../utils/feedFilters.js";

const ensureValidVideoId = (id) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, "Invalid video id");
  }
};

const ensureOwner = (video, userId) => {
  if (!video.owner || video.owner.toString() !== userId?.toString()) {
    throw new ApiError(403, "You are not allowed to modify this video");
  }
};

// router.route("/").post(verifyJWT, publishVideo)
// Reads from req.body — files are uploaded to R2 by the client before this call.
const publishVideo = asyncHandler(async (req, res) => {
  const {
    title,
    description,
    videoFile,
    videoPublicId,
    thumbnail,
    thumbnailPublicId,
    duration,
  } = req.body || {};

  if (
    typeof title !== "string" ||
    title.trim() === "" ||
    typeof description !== "string" ||
    description.trim() === ""
  ) {
    throw new ApiError(400, "Title and description are required");
  }

  if (!videoFile || !thumbnail) {
    throw new ApiError(400, "videoFile and thumbnail URLs are required");
  }

  if (!videoPublicId || !thumbnailPublicId) {
    throw new ApiError(400, "videoPublicId and thumbnailPublicId are required");
  }

  const parsedDuration = Number(duration);
  if (!parsedDuration || parsedDuration <= 0) {
    throw new ApiError(400, "A valid duration is required");
  }

  const video = await Video.create({
    videoFile,
    videoPublicId,
    thumbnail,
    thumbnailPublicId,
    owner: req.user._id,
    title: title.trim(),
    description: description.trim(),
    duration: parsedDuration,
  });

  return res
    .status(201)
    .json(new ApiResponse(201, video, "Video published successfully"));
});

// router.route("/:id").get(optionalVerifyJWT, getVideoById)
const getVideoById = asyncHandler(async (req, res) => {
  const { videoId } = req.params;
  ensureValidVideoId(videoId);

  const videoObjectId = new mongoose.Types.ObjectId(videoId);
  const viewerId = req.user?._id
    ? new mongoose.Types.ObjectId(req.user._id)
    : null;

  const [video] = await Video.aggregate([
    {
      $match: { _id: videoObjectId },
    },
    {
      $lookup: {
        from: "users",
        localField: "owner",
        foreignField: "_id",
        as: "owner",
        pipeline: [
          {
            $project: {
              _id: 1,
              username: 1,
              fullName: 1,
              avatar: 1,
            },
          },
        ],
      },
    },
    {
      $unwind: "$owner",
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
          {
            $group: {
              _id: null,
              likeCount: { $sum: 1 },
              isLiked: {
                $max: viewerId
                  ? { $cond: [{ $eq: ["$likedBy", viewerId] }, 1, 0] }
                  : 0,
              },
            },
          },
        ],
        as: "likeStats",
      },
    },
    {
      $lookup: {
        from: "subscriptions",
        let: { channelId: "$owner._id" },
        pipeline: [
          {
            $match: {
              $expr: { $eq: ["$channel", "$$channelId"] },
            },
          },
          {
            $group: {
              _id: null,
              subscribersCount: { $sum: 1 },
              isSubscribed: {
                $max: viewerId
                  ? { $cond: [{ $eq: ["$subscriber", viewerId] }, 1, 0] }
                  : 0,
              },
            },
          },
        ],
        as: "subscriptionStats",
      },
    },
    {
      $addFields: {
        likeCount: { $ifNull: [{ $first: "$likeStats.likeCount" }, 0] },
        isLiked: {
          $eq: [{ $ifNull: [{ $first: "$likeStats.isLiked" }, 0] }, 1],
        },
        isSubscribed: {
          $eq: [
            { $ifNull: [{ $first: "$subscriptionStats.isSubscribed" }, 0] },
            1,
          ],
        },
        "owner.subscribersCount": {
          $ifNull: [{ $first: "$subscriptionStats.subscribersCount" }, 0],
        },
      },
    },
    {
      $project: {
        likeStats: 0,
        subscriptionStats: 0,
      },
    },
  ]);

  if (!video) {
    throw new ApiError(404, "Video not found");
  }

  return res
    .status(200)
    .json(new ApiResponse(200, video, "Video fetched successfully"));
});

// router.route("/").get(getAllVideos)
const getAllVideos = asyncHandler(async (req, res) => {
  const pagination = parseFeedPagination(req.query, 100);
  const limit = pagination.limit;
  const filter = normalizeFeedFilter(req.query.filter, Boolean(req.user?._id));
  const { nextCursor } = pagination;

  if (filter === "watched" && !req.user?._id) {
    return res
      .status(200)
      .json(new ApiResponse(200, emptyFeedPage(), "Videos fetched successfully"));
  }

  let watchedIds = [];
  if (filter === "watched" && req.user?._id) {
    const user = await User.findById(req.user._id).select("watchHistory").lean();
    const rawWatchedIds = user?.watchHistory ?? [];
    if (rawWatchedIds.length > 0) {
      const publishedVideos = await Video.find({
        _id: { $in: rawWatchedIds },
        isPublished: true,
      })
        .select("_id")
        .lean();
      const publishedSet = new Set(publishedVideos.map((v) => v._id.toString()));
      const seen = new Set();
      watchedIds = rawWatchedIds.filter((id) => {
        const key = id.toString();
        if (!publishedSet.has(key) || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    }
    watchedIds = sliceOrderedIds(watchedIds, pagination);
    if (!watchedIds.length) {
      return res
        .status(200)
        .json(new ApiResponse(200, emptyFeedPage(), "Videos fetched successfully"));
    }
  }

  // 1. Build a clean, dynamic match filter first
  const matchFilter = { isPublished: true };
  if (filter === "watched") {
    matchFilter._id = { $in: watchedIds.slice(0, limit + 1) };
  } else {
    if (filter === "new_to_you" && req.user?._id) {
      const user = await User.findById(req.user._id).select("watchHistory").lean();
      matchFilter._id = { $nin: user?.watchHistory ?? [] };
    }
    if (nextCursor) {
      if (filter === "recently_uploaded") {
        const cursorVideo = await Video.findOne({ _id: nextCursor, isPublished: true }).select("createdAt").lean();
        if (!cursorVideo) throw new ApiError(400, "Invalid cursor");
        matchFilter.$or = [
          { createdAt: { $lt: cursorVideo.createdAt } },
          { createdAt: cursorVideo.createdAt, _id: { $lt: new mongoose.Types.ObjectId(nextCursor) } },
        ];
      } else {
        matchFilter._id = { ...(matchFilter._id || {}), $lt: new mongoose.Types.ObjectId(nextCursor) };
      }
    }
  }

  // 2. Pass the entire pipeline directly as a clean, scannable array
  let videos = await Video.aggregate([
    {
      $match: matchFilter,
    },
    {
      $sort: filter === "recently_uploaded" ? { createdAt: -1, _id: -1 } : { _id: -1 },
    },
    ...(filter !== "watched" && pagination.page ? [{ $skip: pagination.skip }] : []),
    {
      $limit: limit + 1,
    },
    {
      $lookup: {
        from: "users",
        localField: "owner",
        foreignField: "_id",
        as: "owner",
      },
    },
    {
      $unwind: "$owner",
    },
    {
      $project: {
        videoFile: 1,
        thumbnail: 1,
        title: 1,
        description: 1,
        duration: 1,
        views: 1,
        isPublished: 1,
        createdAt: 1,
        updatedAt: 1,
        "owner._id": 1,
        "owner.username": 1,
        "owner.fullName": 1,
        "owner.avatar": 1,
      },
    },
  ]);

  if (filter === "watched") {
    const order = new Map(watchedIds.map((id, index) => [id.toString(), index]));
    videos.sort((a, b) => order.get(a._id.toString()) - order.get(b._id.toString()));
  }

  // 3. Process infinite scroll evaluation
  const hasNextPage = videos.length > limit;
  if (hasNextPage) {
    videos.pop();
  }

  const lastVideo = videos[videos.length - 1];
  const endCursor = lastVideo ? lastVideo._id : null;

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        docs: videos,
        nextCursor: hasNextPage ? endCursor : null,
        hasNextPage,
      },
      "Videos fetched successfully for infinite scroll"
    )
  );
});

// router.route("/:id/assets").patch()
const updateVideoAssets = asyncHandler(async (req, res) => {
  ensureValidVideoId(req.params.videoId);

  const videoFile = req.files?.video?.[0];
  const thumbnailFile = req.files?.thumbnail?.[0];

  if (!videoFile && !thumbnailFile) {
    throw new ApiError(
      400,
      "Provide either a video file or a thumbnail to update"
    );
  }

  const video = await Video.findById(req.params.videoId);
  if (!video) {
    throw new ApiError(404, "Video not found");
  }

  ensureOwner(video, req.user?._id);

  let uploadedVideo = null;
  let uploadedThumbnail = null;
  const oldVideoPublicId = video.videoPublicId;
  const oldThumbnailPublicId = video.thumbnailPublicId;

  try {
    if (videoFile) {
      const duration = await getVideoDuration(videoFile.path);

      uploadedVideo = await uploadLargeOnCloudinary(videoFile.path, "video");
      if (!uploadedVideo) {
        throw new ApiError(500, "Failed to upload video file to Cloudinary");
      }

      video.videoFile = uploadedVideo.secure_url;
      video.videoPublicId = uploadedVideo.public_id;
      video.duration = duration;
    }

    if (thumbnailFile) {
      uploadedThumbnail = await uploadOnCloudinary(
        thumbnailFile.path,
        "thumbnail"
      );
      if (!uploadedThumbnail) {
        throw new ApiError(
          500,
          "Failed to upload thumbnail file to Cloudinary"
        );
      }

      video.thumbnail = uploadedThumbnail.secure_url;
      video.thumbnailPublicId = uploadedThumbnail.public_id;
    }

    await video.save();

    await Promise.all([
      uploadedVideo && oldVideoPublicId
        ? deleteFromCloudinary(oldVideoPublicId, "video")
        : Promise.resolve(),
      uploadedThumbnail && oldThumbnailPublicId
        ? deleteFromCloudinary(oldThumbnailPublicId, "image")
        : Promise.resolve(),
    ]);

    return res
      .status(200)
      .json(new ApiResponse(200, video, "Video assets updated successfully"));
  } catch (error) {
    await Promise.all([
      uploadedVideo ? cleanupUpload(uploadedVideo, "video") : Promise.resolve(),
      uploadedThumbnail
        ? cleanupUpload(uploadedThumbnail, "image")
        : Promise.resolve(),
    ]);

    throw new ApiError(500, "Failed to update video assets", error.message);
  } finally {
    if (videoFile?.path && fs.existsSync(videoFile.path)) {
      try {
        fs.unlinkSync(videoFile.path);
      } catch (e) {
        console.error("Video unlink error:", e);
      }
    }
    if (thumbnailFile?.path && fs.existsSync(thumbnailFile.path)) {
      try {
        fs.unlinkSync(thumbnailFile.path);
      } catch (e) {
        console.error("Thumbnail unlink error:", e);
      }
    }
  }
});

// router.route("/my-videos").get(verifyJWT, getMyVideos)
const getMyVideos = asyncHandler(async (req, res) => {
  if (!req.user?._id) {
    throw new ApiError(401, "Authentication required");
  }

  const ownerId = new mongoose.Types.ObjectId(req.user._id);

  const videos = await Video.aggregate([
    { $match: { owner: ownerId } },
    { $sort: { createdAt: -1 } },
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
      $project: {
        _id: 1,
        title: 1,
        description: 1,
        thumbnail: 1,
        thumbnailPublicId: 1,
        videoFile: 1,
        duration: 1,
        views: 1,
        isPublished: 1,
        createdAt: 1,
        updatedAt: 1,
        likeCount: { $ifNull: [{ $first: "$likeStats.count" }, 0] },
        commentCount: { $ifNull: [{ $first: "$commentStats.count" }, 0] },
      },
    },
  ]);

  return res
    .status(200)
    .json(new ApiResponse(200, videos, "Creator videos fetched successfully"));
});

// router.route("/:videoId").patch(verifyJWT, updateVideo)
const updateVideo = asyncHandler(async (req, res) => {
  const { videoId } = req.params;
  ensureValidVideoId(videoId);

  const { title, description, thumbnail, thumbnailPublicId, isPublished } =
    req.body || {};

  if (
    title === undefined &&
    description === undefined &&
    thumbnail === undefined &&
    isPublished === undefined
  ) {
    throw new ApiError(
      400,
      "Provide at least one field (title, description, thumbnail, isPublished) to update"
    );
  }

  const video = await Video.findById(videoId);
  if (!video) {
    throw new ApiError(404, "Video not found");
  }

  ensureOwner(video, req.user?._id);

  if (title !== undefined) {
    if (typeof title !== "string" || title.trim() === "") {
      throw new ApiError(400, "Title cannot be empty");
    }
    video.title = title.trim();
  }

  if (description !== undefined) {
    if (typeof description !== "string" || description.trim() === "") {
      throw new ApiError(400, "Description cannot be empty");
    }
    video.description = description.trim();
  }

  if (thumbnail !== undefined) {
    if (typeof thumbnail !== "string" || thumbnail.trim() === "") {
      throw new ApiError(400, "Thumbnail URL cannot be empty");
    }
    video.thumbnail = thumbnail.trim();
    if (
      thumbnailPublicId !== undefined &&
      typeof thumbnailPublicId === "string" &&
      thumbnailPublicId.trim() !== ""
    ) {
      video.thumbnailPublicId = thumbnailPublicId.trim();
    }
  }

  if (isPublished !== undefined) {
    if (typeof isPublished !== "boolean") {
      throw new ApiError(400, "isPublished must be a boolean");
    }
    video.isPublished = isPublished;
  }

  await video.save();

  return res
    .status(200)
    .json(new ApiResponse(200, video, "Video updated successfully"));
});

// router.route("/:id/details").patch()
const updateVideoDetails = asyncHandler(async (req, res) => {
  ensureValidVideoId(req.params.videoId);

  const { title, description } = req.body || {};

  if (title === undefined && description === undefined) {
    throw new ApiError(400, "Provide either title or description to update");
  }

  const video = await Video.findById(req.params.videoId);

  if (!video) {
    throw new ApiError(404, "Video not found");
  }

  ensureOwner(video, req.user?._id);

  if (title !== undefined) {
    if (typeof title !== "string" || title.trim() === "") {
      throw new ApiError(400, "Title cannot be empty");
    }
    video.title = title.trim();
  }

  if (description !== undefined) {
    if (typeof description !== "string" || description.trim() === "") {
      throw new ApiError(400, "Description cannot be empty");
    }
    video.description = description.trim();
  }

  await video.save();

  return res
    .status(200)
    .json(new ApiResponse(200, video, "Video details updated successfully"));
});

// router.route("/:id").delete(verifyJWT, deleteVideo)
const deleteVideo = asyncHandler(async (req, res) => {
  ensureValidVideoId(req.params.videoId);

  const video = await Video.findById(req.params.videoId);
  if (!video) {
    throw new ApiError(404, "Video not found");
  }
  ensureOwner(video, req.user?._id);

  await video.deleteOne();
  await Promise.all([
    Playlist.updateMany(
      { videos: video._id },
      { $pull: { videos: video._id } }
    ),
    User.updateMany(
      { watchHistory: video._id },
      { $pull: { watchHistory: video._id } }
    ),
  ]);

  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Video deleted successfully"));
});

// router.route("/:id/toggle-publish").patch(verifyJWT, togglePublishStatus)
const togglePublishStatus = asyncHandler(async (req, res) => {
  ensureValidVideoId(req.params.videoId);

  const video = await Video.findById(req.params.videoId);
  if (!video) {
    throw new ApiError(404, "Video not found");
  }
  ensureOwner(video, req.user?._id);

  video.isPublished = !video.isPublished;
  await video.save();

  return res
    .status(200)
    .json(new ApiResponse(200, video, "Publish status updated successfully"));
});

//
const incrementViews = asyncHandler(async (req, res) => {
  const { videoId } = req.params;

  ensureValidVideoId(videoId);

  const updatedVideo = await Video.findByIdAndUpdate(
    videoId,
    { $inc: { views: 1 } },
    { new: true, projection: { views: 1 } }
  );

  if (!updatedVideo) {
    throw new ApiError(404, "Video not found");
  }

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        updatedVideo.views,
        "Video views incremented successfully"
      )
    );
});

export {
  publishVideo,
  getVideoById,
  getAllVideos,
  getMyVideos,
  updateVideo,
  updateVideoAssets,
  updateVideoDetails,
  deleteVideo,
  togglePublishStatus,
  incrementViews,
};
