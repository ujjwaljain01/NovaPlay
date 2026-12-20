import mongoose from "mongoose";
import { Playlist } from "../models/playlist.model.js";
import { Video } from "../models/video.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asynchandler.js";
import { resolvePublicAssetUrl } from "../utils/r2Keys.js";
import { attachResolvedVideoUrls } from "../utils/videoMedia.js";

const resolvePlaylistVideos = (playlist) => {
  if (!playlist || typeof playlist !== "object") return playlist;
  return {
    ...playlist,
    videos: Array.isArray(playlist.videos)
      ? playlist.videos.map((video) => attachResolvedVideoUrls(video))
      : [],
  };
};

const resolvePlaylistSummary = (playlist) => {
  if (!playlist || typeof playlist !== "object") return playlist;
  const thumbnailKey =
    typeof playlist.thumbnailKey === "string" && playlist.thumbnailKey.trim() !== ""
      ? playlist.thumbnailKey.trim()
      : null;
  return {
    ...playlist,
    thumbnailKey,
    thumbnailUrl: thumbnailKey ? resolvePublicAssetUrl(thumbnailKey) : null,
  };
};

const ensureValidObjectId = (id, name = "id") => {
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, `Invalid ${name}`);
  }
};

const ensurePlaylistOwner = (playlist, userId) => {
  if (!playlist.owner || playlist.owner.toString() !== userId?.toString()) {
    throw new ApiError(403, "You are not allowed to modify this playlist");
  }
};

const ensureNotSystemPlaylist = (playlist) => {
  if (playlist.isSystem) {
    throw new ApiError(403, "System playlists cannot be modified or deleted");
  }
};

const sanitizeText = (text) => (typeof text === "string" ? text.trim() : "");

const ALLOWED_VISIBILITIES = new Set(["public", "private"]);

const parseOptionalVisibility = (rawVisibility) => {
  if (rawVisibility === undefined) return undefined;
  if (typeof rawVisibility !== "string") {
    throw new ApiError(400, "Visibility must be 'public' or 'private'");
  }
  const normalized = rawVisibility.trim();
  if (!ALLOWED_VISIBILITIES.has(normalized)) {
    throw new ApiError(400, "Visibility must be 'public' or 'private'");
  }
  return normalized;
};

const buildPopulatedPlaylistPipeline = (matchFilter) => [
  {
    $match: matchFilter,
  },
  {
    $lookup: {
      from: "videos",
      localField: "videos",
      foreignField: "_id",
      as: "videoDetails",
      pipeline: [
        {
          $lookup: {
            from: "users",
            localField: "owner",
            foreignField: "_id",
            as: "ownerDetails",
            pipeline: [
              {
                $project: {
                  fullName: 1,
                  _id: 1,
                },
              },
            ],
          },
        },
        {
          $unwind: {
            path: "$ownerDetails",
            preserveNullAndEmptyArrays: true,
          },
        },
        {
          $project: {
            _id: 1,
            title: 1,
            thumbnailKey: 1,
            status: 1,
            source: 1,
            playback: 1,
            duration: 1,
            owner: "$ownerDetails",
          },
        },
      ],
    },
  },
  {
    $addFields: {
      videoDetails: {
        $filter: {
          input: {
            $map: {
              input: "$videos",
              as: "videoId",
              in: {
                $ifNull: [
                  {
                    $arrayElemAt: [
                      {
                        $filter: {
                          input: "$videoDetails",
                          as: "video",
                          cond: { $eq: ["$$video._id", "$$videoId"] },
                        },
                      },
                      0,
                    ],
                  },
                  null,
                ],
              },
            },
          },
          as: "item",
          cond: { $ne: ["$$item", null] },
        },
      },
    },
  },
  {
    $lookup: {
      from: "users",
      localField: "owner",
      foreignField: "_id",
      as: "playlistOwnerDetails",
      pipeline: [
        {
          $project: {
            avatar: 1,
            fullName: 1,
            _id: 1,
          },
        },
      ],
    },
  },
  {
    $unwind: {
      path: "$playlistOwnerDetails",
      preserveNullAndEmptyArrays: true,
    },
  },
  {
    $project: {
      _id: 1,
      name: 1,
      description: 1,
      visibility: { $ifNull: ["$visibility", "private"] },
      isSystem: 1,
      systemType: 1,
      videos: "$videoDetails",
      owner: "$playlistOwnerDetails",
    },
  },
];

const ensureWatchLaterPlaylist = async (ownerId) =>
  Playlist.findOneAndUpdate(
    { owner: ownerId, systemType: "watch_later" },
    {
      $setOnInsert: {
        name: "Watch Later",
        description: "Saved videos to watch later",
        owner: ownerId,
        visibility: "private",
        isSystem: true,
        systemType: "watch_later",
        videos: [],
      },
    },
    { upsert: true, new: true }
  );

//router.route("/").post(createPlaylist);
const createPlaylist = asyncHandler(async (req, res) => {
  if (!req.user?._id) {
    throw new ApiError(401, "Authentication required to create a playlist");
  }

  const name = sanitizeText(req.body?.name);
  const description = sanitizeText(req.body?.description);
  const visibility = parseOptionalVisibility(req.body?.visibility) ?? "private";

  if (!name) {
    throw new ApiError(400, "Playlist name is required");
  }

  if (!description) {
    throw new ApiError(400, "Playlist description is required");
  }

  const existingPlaylist = await Playlist.findOne({
    name: { $regex: `^${name}$`, $options: "i" },
    owner: req.user._id,
  });

  if (existingPlaylist) {
    throw new ApiError(409, "A playlist with this name already exists");
  }

  const playlist = await Playlist.create({
    name,
    description,
    owner: req.user._id,
    visibility,
  });

  if (!playlist) {
    throw new ApiError(500, "Failed to create playlist");
  }

  return res
    .status(201)
    .json(new ApiResponse(201, playlist, "Playlist created successfully"));
});

//router.route("/watch-later").get(getWatchLaterPlaylist);
const getWatchLaterPlaylist = asyncHandler(async (req, res) => {
  if (!req.user?._id) {
    throw new ApiError(401, "Authentication required");
  }

  const watchLaterDoc = await ensureWatchLaterPlaylist(req.user._id);
  const playlist = await Playlist.aggregate(
    buildPopulatedPlaylistPipeline({ _id: watchLaterDoc._id })
  );

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        resolvePlaylistVideos(playlist[0] ?? watchLaterDoc),
        "Watch Later playlist fetched successfully"
      )
    );
});

//router.route("/:playlistId").get(getPlaylistById);
const getPlaylistById = asyncHandler(async (req, res) => {
  const { playlistId } = req.params;

  ensureValidObjectId(playlistId, "playlist id");

  const playlist = await Playlist.aggregate(
    buildPopulatedPlaylistPipeline({
      _id: new mongoose.Types.ObjectId(playlistId),
    })
  );

  if (!playlist || playlist.length === 0) {
    throw new ApiError(404, "Playlist not found");
  }

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        resolvePlaylistVideos(playlist[0]),
        "Playlist fetched successfully"
      )
    );
});

//router.route("/:playlistId").patch(updatePlaylist);
const updatePlaylist = asyncHandler(async (req, res) => {
  const { playlistId } = req.params;

  ensureValidObjectId(playlistId, "playlist id");

  const playlist = await Playlist.findById(playlistId);

  if (!playlist) {
    throw new ApiError(404, "Playlist not found");
  }

  ensurePlaylistOwner(playlist, req.user?._id);
  ensureNotSystemPlaylist(playlist);

  const name =
    req.body?.name !== undefined ? sanitizeText(req.body.name) : undefined;
  const description =
    req.body?.description !== undefined
      ? sanitizeText(req.body.description)
      : undefined;
  const visibility = parseOptionalVisibility(req.body?.visibility);

  if (
    name === undefined &&
    description === undefined &&
    visibility === undefined
  ) {
    throw new ApiError(
      400,
      "At least one field (name, description, or visibility) is required"
    );
  }

  if (name !== undefined) {
    if (!name) {
      throw new ApiError(400, "Playlist name cannot be empty");
    }

    const duplicate = await Playlist.findOne({
      _id: { $ne: playlistId },
      owner: req.user._id,
      name: { $regex: `^${name}$`, $options: "i" },
    });

    if (duplicate) {
      throw new ApiError(409, "A playlist with this name already exists");
    }

    playlist.name = name;
  }

  if (description !== undefined) {
    if (!description) {
      throw new ApiError(400, "Playlist description cannot be empty");
    }

    playlist.description = description;
  }

  if (visibility !== undefined) {
    playlist.visibility = visibility;
  }

  const updatedPlaylist = await playlist.save();

  return res
    .status(200)
    .json(
      new ApiResponse(200, updatedPlaylist, "Playlist updated successfully")
    );
});

//router.route("/:playlistId").delete(deletePlaylist);
const deletePlaylist = asyncHandler(async (req, res) => {
  const { playlistId } = req.params;
  ensureValidObjectId(playlistId, "playlist id");

  const playlist = await Playlist.findById(playlistId);

  if (!playlist) {
    throw new ApiError(404, "Playlist not found");
  }

  ensurePlaylistOwner(playlist, req.user?._id);
  ensureNotSystemPlaylist(playlist);

  await playlist.deleteOne();

  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Playlist deleted successfully"));
});

//router.route("/add/:videoId/:playlistId").patch(addVideoToPlaylist);
const addVideoToPlaylist = asyncHandler(async (req, res) => {
  const { videoId, playlistId } = req.params;
  ensureValidObjectId(videoId, "video id");
  ensureValidObjectId(playlistId, "playlist id");

  const playlist = await Playlist.findById(playlistId);
  if (!playlist) {
    throw new ApiError(404, "Playlist not found");
  }

  ensurePlaylistOwner(playlist, req.user?._id);

  const video = await Video.findById(videoId);
  if (!video) {
    throw new ApiError(404, "Video not found");
  }

  if (playlist.videos.some((id) => id.toString() === videoId)) {
    throw new ApiError(409, "Video already exists in the playlist");
  }

  playlist.videos.push(video._id);
  const updatedPlaylist = await playlist.save();

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        updatedPlaylist,
        "Video added to playlist successfully"
      )
    );
});

//router.route()
const removeVideoFromPlaylist = asyncHandler(async (req, res) => {
  const { videoId, playlistId } = req.params;
  ensureValidObjectId(videoId, "video id");
  ensureValidObjectId(playlistId, "playlist id");

  const playlist = await Playlist.findById(playlistId);
  if (!playlist) {
    throw new ApiError(404, "Playlist not found");
  }

  ensurePlaylistOwner(playlist, req.user?._id);

  if (!playlist.videos.some((id) => id.toString() === videoId)) {
    throw new ApiError(404, "Video not found in the playlist");
  }

  playlist.videos = playlist.videos.filter((id) => id.toString() !== videoId);
  const updatedPlaylist = await playlist.save();

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        updatedPlaylist,
        "Video removed from playlist successfully"
      )
    );
});

const countIdFrequencies = (ids) => {
  const counts = new Map();
  for (const id of ids) {
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
};

const isExactVideoIdPermutation = (currentIds, requestedIds) => {
  if (currentIds.length !== requestedIds.length) {
    return false;
  }

  const currentCounts = countIdFrequencies(currentIds);
  const requestedCounts = countIdFrequencies(requestedIds);

  if (currentCounts.size !== requestedCounts.size) {
    return false;
  }

  for (const [id, count] of currentCounts.entries()) {
    if (requestedCounts.get(id) !== count) {
      return false;
    }
  }

  return true;
};

//router.route("/:playlistId/reorder").patch(reorderPlaylistVideos);
const reorderPlaylistVideos = asyncHandler(async (req, res) => {
  const { playlistId } = req.params;
  ensureValidObjectId(playlistId, "playlist id");

  const { videoIds } = req.body ?? {};
  if (!Array.isArray(videoIds)) {
    throw new ApiError(400, "videoIds must be an array");
  }

  for (const videoId of videoIds) {
    if (typeof videoId !== "string" || !mongoose.isValidObjectId(videoId)) {
      throw new ApiError(400, "videoIds must contain valid video ids");
    }
  }

  const playlist = await Playlist.findById(playlistId);
  if (!playlist) {
    throw new ApiError(404, "Playlist not found");
  }

  ensurePlaylistOwner(playlist, req.user?._id);

  const currentIds = playlist.videos.map((id) => id.toString());
  const requestedIds = videoIds.map((id) =>
    new mongoose.Types.ObjectId(id).toString()
  );

  if (!isExactVideoIdPermutation(currentIds, requestedIds)) {
    throw new ApiError(
      400,
      "videoIds must match the playlist's current videos without duplicates"
    );
  }

  playlist.videos = requestedIds.map((id) => new mongoose.Types.ObjectId(id));
  const updatedPlaylist = await playlist.save();

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        updatedPlaylist,
        "Playlist videos reordered successfully"
      )
    );
});

const buildFirstVideoLookupStage = () => ({
  $lookup: {
    from: "videos",
    let: { firstVideoId: { $arrayElemAt: ["$videos", 0] } },
    pipeline: [
      { $match: { $expr: { $eq: ["$_id", "$$firstVideoId"] } } },
      { $project: { _id: 0, thumbnailKey: 1 } },
    ],
    as: "firstVideo",
  },
});

//router.route("/channel/:userId").get(optionalVerifyJWT, getChannelPublicPlaylists);
const getChannelPublicPlaylists = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  ensureValidObjectId(userId, "user id");

  const ownerObjectId = new mongoose.Types.ObjectId(userId);
  const isOwner = Boolean(
    req.user?._id && req.user._id.toString() === ownerObjectId.toString()
  );

  const matchFilter = isOwner
    ? { owner: ownerObjectId }
    : {
        owner: ownerObjectId,
        visibility: "public",
        isSystem: { $ne: true },
        $or: [{ systemType: null }, { systemType: { $exists: false } }],
      };

  const projectStage = isOwner
    ? {
        _id: 1,
        name: 1,
        description: 1,
        thumbnailKey: {
          $ifNull: [{ $arrayElemAt: ["$firstVideo.thumbnailKey", 0] }, null],
        },
        videoCount: { $size: { $ifNull: ["$videos", []] } },
        updatedAt: 1,
        visibility: { $ifNull: ["$visibility", "private"] },
        isSystem: { $ifNull: ["$isSystem", false] },
      }
    : {
        _id: 1,
        name: 1,
        description: 1,
        thumbnailKey: {
          $ifNull: [{ $arrayElemAt: ["$firstVideo.thumbnailKey", 0] }, null],
        },
        videoCount: { $size: { $ifNull: ["$videos", []] } },
        updatedAt: 1,
      };

  const playlists = await Playlist.aggregate([
    {
      $match: matchFilter,
    },
    {
      $sort: { updatedAt: -1 },
    },
    buildFirstVideoLookupStage(),
    {
      $project: projectStage,
    },
  ]);

  const resolvedPlaylists = playlists.map(resolvePlaylistSummary);

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        resolvedPlaylists,
        isOwner
          ? "Channel playlists fetched successfully"
          : "Channel public playlists fetched successfully"
      )
    );
});

//router.route("/user/:userId").get(getUserPlaylists);
const getUserPlaylists = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  ensureValidObjectId(userId, "user id");

  const normalizedUserId = new mongoose.Types.ObjectId(userId).toString();
  if (!req.user?._id || req.user._id.toString() !== normalizedUserId) {
    throw new ApiError(403, "You are not allowed to access these playlists");
  }

  const playlists = await Playlist.aggregate([
    {
      $match: { owner: new mongoose.Types.ObjectId(userId) },
    },
    buildFirstVideoLookupStage(),
    {
      $project: {
        _id: 1,
        name: 1,
        description: 1,
        owner: 1,
        visibility: 1,
        isSystem: 1,
        systemType: 1,
        videos: 1,
        totalVideos: { $size: "$videos" },
        thumbnailKey: {
          $ifNull: [{ $arrayElemAt: ["$firstVideo.thumbnailKey", 0] }, null],
        },
        updatedAt: 1,
      },
    },
  ]);

  const resolvedPlaylists = playlists.map(resolvePlaylistSummary);

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        resolvedPlaylists,
        "User playlists fetched successfully"
      )
    );
});

export {
  createPlaylist,
  getChannelPublicPlaylists,
  getPlaylistById,
  getWatchLaterPlaylist,
  updatePlaylist,
  deletePlaylist,
  addVideoToPlaylist,
  removeVideoFromPlaylist,
  reorderPlaylistVideos,
  getUserPlaylists,
};
