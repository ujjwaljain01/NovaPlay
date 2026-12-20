import mongoose from "mongoose";
import ffmpeg from "fluent-ffmpeg";
import ffprobeInstaller from "@ffprobe-installer/ffprobe";
import { Video } from "../models/video.model.js";
import { ChannelDailyMetric } from "../models/channelDailyMetric.model.js";
import { Playlist } from "../models/playlist.model.js";
import { User } from "../models/user.model.js";
import { getUtcDayStart } from "../utils/analyticsDate.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asynchandler.js";
import {
  safeDeleteAsset,
  safeDeletePrefix,
} from "../services/mediaStorage.service.js";
import {
  uploadToR2,
  uploadLargeToR2,
  validateUploadMetadata,
  cleanupTempFile,
  createRawVideoPresignedUrl,
  fetchR2ObjectRange,
  validateMp4MagicBytes,
  deleteFromR2,
  RAW_VIDEO_MAGIC_BYTE_RANGE,
  RAW_VIDEO_FILENAME,
  RAW_VIDEO_CONTENT_TYPE,
} from "../utils/r2.js";
import {
  PUBLIC_VIDEO_STATUS_FILTER,
  attachResolvedVideoUrls,
} from "../utils/videoMedia.js";
import {
  buildRawVideoKey,
  buildVideoDeletionPrefix,
  isValidRawVideoKey,
  isValidThumbnailKey,
} from "../utils/r2Keys.js";
import { enqueueVideoTranscodeJob } from "../queues/videoTranscode.queue.js";
import {
  emptyFeedPage,
  normalizeFeedFilter,
  parseFeedPagination,
  sliceOrderedIds,
} from "../utils/feedFilters.js";

ffmpeg.setFfprobePath(ffprobeInstaller.path);

const probeVideoDuration = (filePath) =>
  new Promise((resolve, reject) => {
    ffmpeg.ffprobe(filePath, (error, metadata) => {
      if (error) return reject(error);
      const parsed = Number(metadata?.format?.duration);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        return reject(new Error("Could not determine video duration"));
      }
      resolve(parsed);
    });
  });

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

const isNonEmptyString = (value) =>
  typeof value === "string" && value.trim() !== "";

const validateOptionalThumbnailKey = (value) => {
  if (value === undefined) {
    return undefined;
  }
  if (value === null || value === "") {
    return null;
  }
  if (typeof value !== "string" || !isValidThumbnailKey(value.trim())) {
    throw new ApiError(
      400,
      "thumbnailKey must be null or a relative R2 key under videos/thumbnails/"
    );
  }
  return value.trim();
};

const applyDraftMetadata = (video, body = {}) => {
  const { title, description, thumbnailKey, isPublished, sizeBytes, durationSec } =
    body;

  if (typeof title === "string" && title.trim() !== "") {
    video.title = title.trim();
  }
  if (typeof description === "string" && description.trim() !== "") {
    video.description = description.trim();
  }
  if (typeof isPublished === "boolean") {
    video.isPublished = isPublished;
  }

  const normalizedThumbKey = validateOptionalThumbnailKey(thumbnailKey);
  if (normalizedThumbKey !== undefined) {
    video.thumbnailKey = normalizedThumbKey;
  }

  const parsedSize = Number(sizeBytes);
  if (Number.isFinite(parsedSize) && parsedSize > 0) {
    video.source = {
      ...(video.source || {}),
      sizeBytes: parsedSize,
    };
  }

  const parsedDuration = Number(durationSec);
  if (Number.isFinite(parsedDuration) && parsedDuration > 0) {
    video.source = {
      ...(video.source || {}),
      durationSec: parsedDuration,
    };
  }
};

// router.route("/upload-url").post(verifyJWT, generateRawVideoUploadUrl)
const createRawVideoUploadUrlHandler = (deps = {}) =>
  asyncHandler(async (req, res) => {
    if (!req.user?._id) {
      throw new ApiError(401, "Authentication required");
    }

    const signRawVideoUrl =
      deps.createRawVideoPresignedUrl || createRawVideoPresignedUrl;

    const {
      fileName,
      fileType,
      fileSize,
      videoId,
      title,
      description,
      thumbnailKey,
      isPublished,
      durationSec,
    } = req.body || {};

    const resolvedFileName = isNonEmptyString(fileName)
      ? fileName.trim()
      : RAW_VIDEO_FILENAME;
    const resolvedFileType =
      fileType !== undefined ? fileType : RAW_VIDEO_CONTENT_TYPE;

    validateUploadMetadata({
      uploadType: "video",
      fileName: resolvedFileName,
      fileType: resolvedFileType,
      fileSize,
    });

    const normalizedThumbnailKey = validateOptionalThumbnailKey(thumbnailKey);

    const hasVideoId =
      videoId !== undefined && videoId !== null && String(videoId).trim() !== "";

    if (hasVideoId) {
      ensureValidVideoId(videoId);
      const existingVideo = await Video.findById(videoId);
      if (!existingVideo) {
        throw new ApiError(404, "Video not found");
      }
      ensureOwner(existingVideo, req.user._id);

      const { s3Key, uploadUrl } = await signRawVideoUrl({
        videoId: existingVideo._id.toString(),
        fileName: resolvedFileName,
        fileType: resolvedFileType,
        fileSize,
      });
      const resolvedKey =
        s3Key || buildRawVideoKey(existingVideo._id.toString(), resolvedFileName);

      existingVideo.status = "UPLOADING";
      if (normalizedThumbnailKey !== undefined) {
        existingVideo.thumbnailKey = normalizedThumbnailKey;
      }
      existingVideo.source = {
        ...(existingVideo.source || {}),
        s3Key: resolvedKey,
        mimeType: RAW_VIDEO_CONTENT_TYPE,
        ...(Number.isFinite(Number(fileSize)) && Number(fileSize) > 0
          ? { sizeBytes: Number(fileSize) }
          : {}),
        ...(Number.isFinite(Number(durationSec)) && Number(durationSec) > 0
          ? { durationSec: Number(durationSec) }
          : {}),
        isWebPlayable: false,
      };
      existingVideo.playback = {
        ...(existingVideo.playback || {}),
        hlsManifestKey: null,
        availableResolutions: [],
        packaging: "CMAF",
      };
      existingVideo.processing = {
        jobId: null,
        progress: 0,
        error: null,
        startedAt: null,
        completedAt: null,
      };
      applyDraftMetadata(existingVideo, {
        title,
        description,
        isPublished,
      });
      await existingVideo.save();

      return res.status(200).json(
        new ApiResponse(
          200,
          {
            videoId: existingVideo._id.toString(),
            s3Key: resolvedKey,
            r2Key: resolvedKey,
            uploadUrl,
          },
          "Raw video upload URL generated successfully"
        )
      );
    }

    const newVideoId = new mongoose.Types.ObjectId();
    const { s3Key, uploadUrl } = await signRawVideoUrl({
      videoId: newVideoId.toString(),
      fileName: resolvedFileName,
      fileType: resolvedFileType,
      fileSize,
    });
    const resolvedKey =
      s3Key || buildRawVideoKey(newVideoId.toString(), resolvedFileName);

    const draftPayload = {
      _id: newVideoId,
      owner: req.user._id,
      status: "UPLOADING",
      thumbnailKey: normalizedThumbnailKey ?? null,
      source: {
        s3Key: resolvedKey,
        mimeType: RAW_VIDEO_CONTENT_TYPE,
        ...(Number.isFinite(Number(fileSize)) && Number(fileSize) > 0
          ? { sizeBytes: Number(fileSize) }
          : {}),
        ...(Number.isFinite(Number(durationSec)) && Number(durationSec) > 0
          ? { durationSec: Number(durationSec) }
          : {}),
        isWebPlayable: false,
      },
      playback: {
        hlsManifestKey: null,
        availableResolutions: [],
        packaging: "CMAF",
      },
      processing: {
        jobId: null,
        progress: 0,
        error: null,
        startedAt: null,
        completedAt: null,
      },
    };
    if (typeof title === "string" && title.trim() !== "") {
      draftPayload.title = title.trim();
    }
    if (typeof description === "string" && description.trim() !== "") {
      draftPayload.description = description.trim();
    }
    if (typeof isPublished === "boolean") {
      draftPayload.isPublished = isPublished;
    }

    const video = await Video.create(draftPayload);

    return res.status(200).json(
      new ApiResponse(
        200,
        {
          videoId: video._id.toString(),
          s3Key: resolvedKey,
          r2Key: resolvedKey,
          uploadUrl,
        },
        "Raw video upload URL generated successfully"
      )
    );
  });

const generateRawVideoUploadUrl = createRawVideoUploadUrlHandler();

// router.route("/:videoId/upload-complete").post(verifyJWT, completeVideoUpload)
// Also aliased at POST /:videoId/enqueue without duplication
const createCompleteVideoUploadHandler = (deps = {}) =>
  asyncHandler(async (req, res) => {
    if (!req.user?._id) {
      throw new ApiError(401, "Authentication required");
    }

    const fetchRange = deps.fetchR2ObjectRange || fetchR2ObjectRange;
    const validateMp4 = deps.validateMp4MagicBytes || validateMp4MagicBytes;
    const deleteObject = deps.deleteFromR2 || deleteFromR2;
    const enqueueJob =
      deps.enqueueVideoTranscodeJob || enqueueVideoTranscodeJob;

    const { videoId } = req.params;
    ensureValidVideoId(videoId);

    const video = await Video.findById(videoId);
    if (!video) {
      throw new ApiError(404, "Video not found");
    }
    ensureOwner(video, req.user._id);

    const normalizedVideoId = video._id.toString();
    const rawBodyKey = req.body?.s3Key ?? req.body?.r2Key;
    const bodyS3Key = isNonEmptyString(rawBodyKey) ? rawBodyKey.trim() : "";

    if (bodyS3Key && !isValidRawVideoKey(bodyS3Key, normalizedVideoId)) {
      throw new ApiError(400, "Invalid s3Key for this video");
    }

    const existingS3Key = video.source?.s3Key;
    if (bodyS3Key && existingS3Key && existingS3Key !== bodyS3Key) {
      throw new ApiError(400, "s3Key does not match video source.s3Key");
    }

    const s3Key = existingS3Key || bodyS3Key;
    if (!isNonEmptyString(s3Key) || !isValidRawVideoKey(s3Key, normalizedVideoId)) {
      throw new ApiError(400, "Video is missing a valid source.s3Key");
    }

    let headerBytes;
    try {
      headerBytes = await fetchRange(s3Key, RAW_VIDEO_MAGIC_BYTE_RANGE);
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (error?.name === "NoSuchKey" || error?.$metadata?.httpStatusCode === 404) {
        throw new ApiError(400, "Uploaded raw video object was not found in storage");
      }
      throw new ApiError(502, "Failed to read uploaded video header from storage");
    }

    try {
      await validateMp4(headerBytes);
    } catch (validationError) {
      await Promise.resolve(deleteObject(s3Key)).catch(() => null);
      video.status = "FAILED";
      video.source = {
        ...(video.source || {}),
        s3Key,
        isWebPlayable: false,
      };
      video.processing = {
        ...(video.processing || {}),
        progress: 0,
        error: validationError?.message || "Invalid MP4 file signature",
        completedAt: new Date(),
      };
      await video.save();
      throw validationError instanceof ApiError
        ? validationError
        : new ApiError(400, "Invalid MP4 file signature");
    }

    applyDraftMetadata(video, req.body || {});
    video.status = "PROCESSING";
    video.source = {
      ...(video.source || {}),
      s3Key,
      mimeType: RAW_VIDEO_CONTENT_TYPE,
      isWebPlayable: true,
    };
    video.playback = {
      ...(video.playback || {}),
      hlsManifestKey: null,
      packaging: "CMAF",
    };
    video.processing = {
      ...(video.processing || {}),
      progress: 0,
      error: null,
      startedAt: new Date(),
      completedAt: null,
    };

    const job = await enqueueJob({
      videoId: video._id.toString(),
      s3Key,
    });
    const jobId =
      job?.jobId !== undefined && job?.jobId !== null
        ? String(job.jobId)
        : job?.id !== undefined && job?.id !== null
          ? String(job.id)
          : null;

    video.processing.jobId = jobId;
    await video.save();

    const serializedVideo = attachResolvedVideoUrls(video, deps.env);

    if (typeof res.setHeader === "function") {
      res.setHeader("X-Content-Type-Options", "nosniff");
    }

    return res.status(202).json(
      new ApiResponse(
        202,
        {
          video: serializedVideo,
          thumbnailUrl: serializedVideo.thumbnailUrl,
          hlsUrl: serializedVideo.hlsUrl,
          fallbackVideoUrl: serializedVideo.fallbackVideoUrl,
          availableResolutions: serializedVideo.availableResolutions,
          rawHeaders: {
            "Content-Type": RAW_VIDEO_CONTENT_TYPE,
            "X-Content-Type-Options": "nosniff",
          },
          videoId: video._id.toString(),
          s3Key,
          status: video.status,
          jobId,
        },
        "Video upload validated and transcoding job queued"
      )
    );
  });

const completeVideoUpload = createCompleteVideoUploadHandler();
const enqueueVideoTranscode = completeVideoUpload;
const createEnqueueVideoTranscodeHandler = createCompleteVideoUploadHandler;

// router.route("/:videoId/status").get(verifyJWT, getVideoStatus)
const createGetVideoStatusHandler = (deps = {}) =>
  asyncHandler(async (req, res) => {
    if (!req.user?._id) {
      throw new ApiError(401, "Authentication required");
    }

    const { videoId } = req.params;
    ensureValidVideoId(videoId);

    const video = await Video.findById(videoId);
    if (!video) {
      throw new ApiError(404, "Video not found");
    }
    ensureOwner(video, req.user._id);

    const serialized = attachResolvedVideoUrls(video, deps.env);

    if (typeof res.setHeader === "function") {
      res.setHeader("X-Content-Type-Options", "nosniff");
    }

    return res.status(200).json(
      new ApiResponse(
        200,
        {
          videoId: video._id.toString(),
          status: serialized.status || null,
          source: serialized.source || null,
          playback: serialized.playback || null,
          processing: serialized.processing || null,
          thumbnailKey: serialized.thumbnailKey,
          thumbnailUrl: serialized.thumbnailUrl,
          hlsUrl: serialized.hlsUrl,
          fallbackVideoUrl: serialized.fallbackVideoUrl,
          availableResolutions: serialized.availableResolutions,
        },
        "Video status fetched successfully"
      )
    );
  });

const getVideoStatus = createGetVideoStatusHandler();

// router.route("/:videoId/retry").post(verifyJWT, retryVideoTranscode)
const createRetryVideoTranscodeHandler = (deps = {}) =>
  asyncHandler(async (req, res) => {
    if (!req.user?._id) {
      throw new ApiError(401, "Authentication required");
    }

    const enqueueJob =
      deps.enqueueVideoTranscodeJob || enqueueVideoTranscodeJob;

    const { videoId } = req.params;
    ensureValidVideoId(videoId);

    const video = await Video.findById(videoId);
    if (!video) {
      throw new ApiError(404, "Video not found");
    }
    ensureOwner(video, req.user._id);

    if (video.status !== "FAILED") {
      throw new ApiError(400, "Only FAILED videos can be retried");
    }

    const s3Key = video.source?.s3Key;
    if (!isNonEmptyString(s3Key) || !isValidRawVideoKey(s3Key.trim(), video._id.toString())) {
      throw new ApiError(400, "Cannot retry transcode without a valid source.s3Key");
    }

    video.status = "PROCESSING";
    video.processing = {
      ...(video.processing || {}),
      progress: 0,
      error: null,
      startedAt: new Date(),
      completedAt: null,
    };

    const job = await enqueueJob({
      videoId: video._id.toString(),
      s3Key: s3Key.trim(),
    });
    const jobId =
      job?.jobId !== undefined && job?.jobId !== null
        ? String(job.jobId)
        : job?.id !== undefined && job?.id !== null
          ? String(job.id)
          : null;

    video.processing.jobId = jobId;
    await video.save();

    return res.status(202).json(
      new ApiResponse(
        202,
        {
          video: attachResolvedVideoUrls(video),
          videoId: video._id.toString(),
          s3Key: s3Key.trim(),
          status: video.status,
          jobId,
        },
        "Video transcoding job re-queued"
      )
    );
  });

const retryVideoTranscode = createRetryVideoTranscodeHandler();

// router.route("/").post(verifyJWT, publishVideo)
// Creates a video record referencing relative R2 keys uploaded directly by the client.
const publishVideo = asyncHandler(async (req, res) => {
  const {
    videoId,
    title,
    description,
    s3Key,
    thumbnailKey,
    durationSec,
    isPublished,
  } = req.body || {};

  if (
    typeof title !== "string" ||
    title.trim() === "" ||
    typeof description !== "string" ||
    description.trim() === ""
  ) {
    throw new ApiError(400, "Title and description are required");
  }

  const targetVideoId = videoId
    ? (() => {
        ensureValidVideoId(videoId);
        return new mongoose.Types.ObjectId(videoId);
      })()
    : new mongoose.Types.ObjectId();

  if (!isNonEmptyString(s3Key) || !isValidRawVideoKey(s3Key.trim(), targetVideoId.toString())) {
    throw new ApiError(
      400,
      "s3Key must be a relative R2 key under videos/{videoId}/raw/"
    );
  }

  const normalizedThumbnailKey = validateOptionalThumbnailKey(thumbnailKey) ?? null;

  const parsedDuration = Number(durationSec);
  if (!Number.isFinite(parsedDuration) || parsedDuration <= 0) {
    throw new ApiError(400, "A valid durationSec is required");
  }

  const video = await Video.create({
    _id: targetVideoId,
    owner: req.user._id,
    title: title.trim(),
    description: description.trim(),
    thumbnailKey: normalizedThumbnailKey,
    status: "QUEUED",
    isPublished: typeof isPublished === "boolean" ? isPublished : false,
    source: {
      s3Key: s3Key.trim(),
      mimeType: RAW_VIDEO_CONTENT_TYPE,
      durationSec: parsedDuration,
      isWebPlayable: false,
    },
    playback: {
      hlsManifestKey: null,
      availableResolutions: [],
      packaging: "CMAF",
    },
  });

  return res
    .status(201)
    .json(
      new ApiResponse(
        201,
        attachResolvedVideoUrls(video),
        "Video published successfully"
      )
    );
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

  if (
    video.status === "UPLOADING" &&
    (!viewerId || video.owner?._id?.toString() !== viewerId.toString())
  ) {
    throw new ApiError(404, "Video not found");
  }

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        attachResolvedVideoUrls(video),
        "Video fetched successfully"
      )
    );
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
        status: PUBLIC_VIDEO_STATUS_FILTER,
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
  const matchFilter = {
    isPublished: true,
    status: PUBLIC_VIDEO_STATUS_FILTER,
  };
  if (filter === "watched") {
    matchFilter._id = { $in: watchedIds.slice(0, limit + 1) };
  } else {
    if (filter === "new_to_you" && req.user?._id) {
      const user = await User.findById(req.user._id).select("watchHistory").lean();
      matchFilter._id = { $nin: user?.watchHistory ?? [] };
    }
    if (nextCursor) {
      if (filter === "recently_uploaded") {
        const cursorVideo = await Video.findOne({
          _id: nextCursor,
          isPublished: true,
          status: PUBLIC_VIDEO_STATUS_FILTER,
        })
          .select("createdAt")
          .lean();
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
        thumbnailKey: 1,
        status: 1,
        source: 1,
        playback: 1,
        processing: 1,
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

  const resolvedVideos = videos.map((video) => attachResolvedVideoUrls(video));
  const lastVideo = resolvedVideos[resolvedVideos.length - 1];
  const endCursor = lastVideo ? lastVideo._id : null;

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        docs: resolvedVideos,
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
  const {
    s3Key: bodyS3Key,
    thumbnailKey: bodyThumbnailKey,
    durationSec: bodyDurationSec,
    duration: bodyDuration,
  } = req.body || {};

  const hasJsonVideo = isNonEmptyString(bodyS3Key);
  const hasJsonThumbnail = bodyThumbnailKey !== undefined;

  if (!videoFile && !thumbnailFile && !hasJsonVideo && !hasJsonThumbnail) {
    throw new ApiError(
      400,
      "Provide either a video file/s3Key or a thumbnail file/thumbnailKey to update"
    );
  }

  const video = await Video.findById(req.params.videoId);
  if (!video) {
    throw new ApiError(404, "Video not found");
  }

  ensureOwner(video, req.user?._id);

  let uploadedVideo = null;
  let uploadedThumbnail = null;
  const oldVideoKey = video.source?.s3Key || null;
  const oldThumbnailKey = video.thumbnailKey || null;
  let videoReplaced = false;
  let thumbnailReplaced = false;

  try {
    if (videoFile) {
      validateUploadMetadata({
        uploadType: "video",
        fileName: videoFile.originalname,
        fileType: videoFile.mimetype,
        fileSize: videoFile.size,
      });

      const parsedBodyDuration = Number(bodyDurationSec ?? bodyDuration);
      const durationSec =
        Number.isFinite(parsedBodyDuration) && parsedBodyDuration > 0
          ? parsedBodyDuration
          : await probeVideoDuration(videoFile.path);

      uploadedVideo = await uploadLargeToR2({
        filePath: videoFile.path,
        contentType: videoFile.mimetype,
        originalName: videoFile.originalname,
        uploadType: "video",
        videoId: video._id.toString(),
      });
      if (!uploadedVideo?.publicId) {
        throw new ApiError(500, "Failed to upload video file to R2");
      }

      video.source = {
        ...(video.source || {}),
        s3Key: uploadedVideo.publicId,
        mimeType: videoFile.mimetype,
        sizeBytes: videoFile.size,
        durationSec,
      };
      videoReplaced = true;
    } else if (hasJsonVideo) {
      const trimmedS3Key = bodyS3Key.trim();
      if (!isValidRawVideoKey(trimmedS3Key, video._id.toString())) {
        throw new ApiError(
          400,
          "s3Key must be a relative R2 key under videos/{videoId}/raw/"
        );
      }
      const parsedDuration = Number(bodyDurationSec ?? bodyDuration);
      if (!Number.isFinite(parsedDuration) || parsedDuration <= 0) {
        throw new ApiError(400, "A valid durationSec is required");
      }
      video.source = {
        ...(video.source || {}),
        s3Key: trimmedS3Key,
        durationSec: parsedDuration,
      };
      videoReplaced = true;
    }

    if (thumbnailFile) {
      validateUploadMetadata({
        uploadType: "thumbnail",
        fileName: thumbnailFile.originalname,
        fileType: thumbnailFile.mimetype,
        fileSize: thumbnailFile.size,
      });

      uploadedThumbnail = await uploadToR2({
        filePath: thumbnailFile.path,
        contentType: thumbnailFile.mimetype,
        originalName: thumbnailFile.originalname,
        uploadType: "thumbnail",
      });
      if (!uploadedThumbnail?.publicId) {
        throw new ApiError(500, "Failed to upload thumbnail file to R2");
      }

      video.thumbnailKey = uploadedThumbnail.publicId;
      thumbnailReplaced = true;
    } else if (hasJsonThumbnail) {
      video.thumbnailKey = validateOptionalThumbnailKey(bodyThumbnailKey) ?? null;
      thumbnailReplaced = true;
    }

    await video.save();

    await Promise.all([
      videoReplaced &&
      oldVideoKey &&
      oldVideoKey !== video.source?.s3Key
        ? safeDeleteAsset(oldVideoKey, "video")
        : Promise.resolve(),
      thumbnailReplaced &&
      oldThumbnailKey &&
      oldThumbnailKey !== video.thumbnailKey
        ? safeDeleteAsset(oldThumbnailKey, "image")
        : Promise.resolve(),
    ]);

    return res
      .status(200)
      .json(
        new ApiResponse(
          200,
          attachResolvedVideoUrls(video),
          "Video assets updated successfully"
        )
      );
  } catch (error) {
    await Promise.all([
      uploadedVideo?.publicId
        ? safeDeleteAsset(uploadedVideo.publicId, "video")
        : Promise.resolve(),
      uploadedThumbnail?.publicId
        ? safeDeleteAsset(uploadedThumbnail.publicId, "image")
        : Promise.resolve(),
    ]);

    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(500, error?.message || "Failed to update video assets");
  } finally {
    await Promise.all([
      cleanupTempFile(videoFile?.path),
      cleanupTempFile(thumbnailFile?.path),
    ]);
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
        thumbnailKey: 1,
        status: 1,
        source: 1,
        playback: 1,
        processing: 1,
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

  const resolvedVideos = videos.map((video) => attachResolvedVideoUrls(video));

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        resolvedVideos,
        "Creator videos fetched successfully"
      )
    );
});

// router.route("/:videoId").patch(verifyJWT, updateVideo)
const updateVideo = asyncHandler(async (req, res) => {
  const { videoId } = req.params;
  ensureValidVideoId(videoId);

  const { title, description, thumbnailKey, isPublished } = req.body || {};

  if (
    title === undefined &&
    description === undefined &&
    thumbnailKey === undefined &&
    isPublished === undefined
  ) {
    throw new ApiError(
      400,
      "Provide at least one field (title, description, thumbnailKey, isPublished) to update"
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

  const oldThumbnailKey = video.thumbnailKey || null;

  if (thumbnailKey !== undefined) {
    video.thumbnailKey = validateOptionalThumbnailKey(thumbnailKey) ?? null;
  }

  if (isPublished !== undefined) {
    if (typeof isPublished !== "boolean") {
      throw new ApiError(400, "isPublished must be a boolean");
    }
    video.isPublished = isPublished;
  }

  await video.save();

  if (oldThumbnailKey && oldThumbnailKey !== video.thumbnailKey) {
    await safeDeleteAsset(oldThumbnailKey, "image");
  }

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        attachResolvedVideoUrls(video),
        "Video updated successfully"
      )
    );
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
    .json(
      new ApiResponse(
        200,
        attachResolvedVideoUrls(video),
        "Video details updated successfully"
      )
    );
});

// router.route("/:id").delete(verifyJWT, deleteVideo)
const createDeleteVideoHandler = (deps = {}) =>
  asyncHandler(async (req, res) => {
    let videoPrefix;
    try {
      videoPrefix = buildVideoDeletionPrefix(req.params.videoId);
    } catch {
      throw new ApiError(400, "Invalid video id");
    }

    const video = await Video.findById(req.params.videoId);
    if (!video) {
      throw new ApiError(404, "Video not found");
    }
    ensureOwner(video, req.user?._id);

    // Re-guard prefix from persisted document ID before sweeping R2
    videoPrefix = buildVideoDeletionPrefix(video._id.toString());

    const deleteAssetFn = deps.safeDeleteAsset || safeDeleteAsset;
    const deletePrefixFn = deps.safeDeletePrefix || safeDeletePrefix;

    // 1. Sweep all raw + HLS objects under videos/{videoId}/ BEFORE deleting the MongoDB document
    await deletePrefixFn(videoPrefix);

    // 2. Separately delete the exact thumbnail object (never a prefix sweep on videos/thumbnails/)
    const thumbnailKey =
      typeof video.thumbnailKey === "string" && video.thumbnailKey.trim() !== ""
        ? video.thumbnailKey.trim()
        : null;
    if (thumbnailKey && isValidThumbnailKey(thumbnailKey)) {
      await deleteAssetFn(thumbnailKey, "image");
    }

    // 3. Delete MongoDB document and clean up references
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

const deleteVideo = createDeleteVideoHandler();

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
    .json(
      new ApiResponse(
        200,
        attachResolvedVideoUrls(video),
        "Publish status updated successfully"
      )
    );
});

//
const incrementViews = asyncHandler(async (req, res) => {
  const { videoId } = req.params;

  ensureValidVideoId(videoId);

  const updatedVideo = await Video.findByIdAndUpdate(
    videoId,
    { $inc: { views: 1 } },
    { new: true, projection: { views: 1, owner: 1 } }
  );

  if (!updatedVideo) {
    throw new ApiError(404, "Video not found");
  }

  if (updatedVideo.owner) {
    try {
      await ChannelDailyMetric.updateOne(
        { owner: updatedVideo.owner, date: getUtcDayStart() },
        { $inc: { views: 1 } },
        { upsert: true }
      );
    } catch (metricError) {
      console.error("Failed to record daily channel view metric:", metricError);
    }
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
  createRawVideoUploadUrlHandler,
  createCompleteVideoUploadHandler,
  createEnqueueVideoTranscodeHandler,
  createGetVideoStatusHandler,
  createRetryVideoTranscodeHandler,
  createDeleteVideoHandler,
  generateRawVideoUploadUrl,
  completeVideoUpload,
  enqueueVideoTranscode,
  getVideoStatus,
  retryVideoTranscode,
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
