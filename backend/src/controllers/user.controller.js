import { asyncHandler } from "../utils/asynchandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { User } from "../models/user.model.js";
import { Video } from "../models/video.model.js";
import {
  findOrLinkGoogleUser,
  registerUserAccount,
} from "../services/userOnboarding.service.js";
import { updateUserProfileMedia } from "../services/profileMedia.service.js";
import {
  PUBLIC_VIDEO_STATUS_FILTER,
  attachResolvedVideoUrls,
} from "../utils/videoMedia.js";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

export const getCookieOptions = () => {
  const isHttpsClient =
    process.env.NODE_ENV === "production" ||
    process.env.CLIENT_URL?.startsWith("https://") ||
    process.env.CORS_ORIGIN?.startsWith("https://");

  return {
    httpOnly: true,
    secure: Boolean(isHttpsClient),
    sameSite: isHttpsClient ? "none" : "lax",
    path: "/",
  };
};

const generateAccessAndRefreshTokens = async (userId) => {
  try {
    const user = await User.findById(userId);
    if (!user) throw new ApiError(404, "User not found");

    const accessToken = user.generateAccessToken();
    const refreshToken = user.generateRefreshToken();

    user.refreshToken = refreshToken;
    await user.save({ validateBeforeSave: false });

    return { accessToken, refreshToken };
  } catch (error) {
    throw new ApiError(
      500,
      error?.message ||
        "Something went wrong while generating refresh and access token"
    );
  }
};

// router.post("/register", registerUser);
const registerUser = asyncHandler(async (req, res) => {
  const createdUser = await registerUserAccount(req.body || {});

  return res
    .status(201)
    .json(new ApiResponse(201, createdUser, "User registered successfully"));
});

// router.post("/login", loginUser);
const loginUser = asyncHandler(async (req, res) => {
  // req -> data
  // get username or email
  // validate email and pass
  // find the user
  // password check
  // access and refresh token
  // if correct login
  // send cookie
  // return user

  const { email, username, password } = req.body;

  if (!username && !email)
    throw new ApiError(100, "username or email required");

  const user = await User.findOne({
    $or: [{ username }, { email }],
  });

  if (!user) throw new ApiError(404, "User does not exist");

  const isPasswordValid = await user.isPasswordCorrect(password);

  if (!isPasswordValid) throw new ApiError(401, "Invalid User Credentials");

  const { accessToken, refreshToken } = await generateAccessAndRefreshTokens(
    user._id
  );

  const loggedInUser = await User.findById(user._id).select(
    "-password -refreshToken"
  );

  const options = getCookieOptions();

  return res
    .status(200)
    .cookie("accessToken", accessToken, options)
    .cookie("refreshToken", refreshToken, options)
    .json(
      new ApiResponse(
        200,
        {
          user: loggedInUser,
          refreshToken,
          accessToken,
        },
        "User Logged in successfully"
      )
    );
});

// router.post("/logout", optionalVerifyJWT, logoutUser);
const logoutUser = asyncHandler(async (req, res) => {
  const userId = req.user?._id ?? req.user?.id;
  if (userId) {
    await User.findByIdAndUpdate(userId, {
      $unset: {
        refreshToken: 1,
      },
    });
  } else if (req.cookies?.refreshToken) {
    try {
      const decoded = jwt.verify(
        req.cookies.refreshToken,
        process.env.REFRESH_TOKEN_SECRET
      );
      if (decoded?._id) {
        await User.findByIdAndUpdate(decoded._id, {
          $unset: { refreshToken: 1 },
        });
      }
    } catch {
      // Expired or invalid refresh token; still clear cookies below
    }
  }

  const options = getCookieOptions();

  return res
    .status(200)
    .clearCookie("accessToken", options)
    .clearCookie("refreshToken", options)
    .json(new ApiResponse(200, {}, "User Logged Out"));
});

// router.post("/refresh-token", refreshAccessToken);
const refreshAccessToken = asyncHandler(async (req, res) => {
  const incomingRefreshToken =
    req.cookies?.refreshToken || req.body?.refreshToken;

  if (!incomingRefreshToken) throw new ApiError(401, "Unauthorized Request");

  try {
    const decodeToken = jwt.verify(
      incomingRefreshToken,
      process.env.REFRESH_TOKEN_SECRET
    );

    const user = await User.findById(decodeToken?._id);

    if (!user) throw new ApiError(401, "Invalid Refresh Token");

    if (incomingRefreshToken !== user?.refreshToken) {
      throw new ApiError(401, "Refresh token is expired or used");
    }

    const options = getCookieOptions();

    const { accessToken, refreshToken } = await generateAccessAndRefreshTokens(
      user._id
    );

    return res
      .status(200)
      .cookie("accessToken", accessToken, options)
      .cookie("refreshToken", refreshToken, options)
      .json(
        new ApiResponse(
          200,
          { accessToken, refreshToken },
          "Access Token Refreshed"
        )
      );
  } catch (error) {
    throw new ApiError(401, error?.message || "Invalid Refresh Token");
  }
});

// router.post("/change-password", verifyJWT, changeCurrentPassword);
const changeCurrentPassword = asyncHandler(async (req, res) => {
  const { oldPassword, newPassword } = req.body;

  if (!oldPassword || !newPassword)
    throw new ApiError(400, "Old or new password are required");

  const user = await User.findById(req.user?._id);

  if (!user) throw new ApiError(400, "User is missing");

  const isPasswordCorrect = await user.isPasswordCorrect(oldPassword);

  if (!isPasswordCorrect) throw new ApiError(400, "Invalid old password");

  user.password = newPassword;

  await user.save();

  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Password changed successfully"));
});

// router.get("/current-user", verifyJWT, getCurrentUser);
const getCurrentUser = asyncHandler(async (req, res) => {
  return res
    .status(200)
    .json(new ApiResponse(200, req.user, "current user fetched successfully"));
});

// router.patch("/update-account", verifyJWT, updateAccountDetails);
const updateAccountDetails = asyncHandler(async (req, res) => {
  const { fullName, email } = req.body;

  if (!fullName || !email) throw new ApiError(400, "All fields are required");

  const user = await User.findByIdAndUpdate(
    req.user?._id,
    {
      $set: {
        fullName,
        email,
      },
    },
    { returnDocument: "after" }
  ).select("-password");

  return res
    .status(200)
    .json(new ApiResponse(200, user, "Account details updated Successfully"));
});

// router.patch("/avatar", verifyJWT, optionalSingleImageUpload("avatar"), updateUserAvatar);
const updateUserAvatar = asyncHandler(async (req, res) => {
  const { user, message } = await updateUserProfileMedia({
    userId: req.user._id,
    mediaKey: "avatar",
    filePath: req.file?.path,
    contentType: req.file?.mimetype,
    originalName: req.file?.originalname,
    body: req.body,
  });

  return res.status(200).json(new ApiResponse(200, user, message));
});

// router.patch("/coverImage", verifyJWT, optionalSingleImageUpload("coverImage"), updateUserCoverImage);
const updateUserCoverImage = asyncHandler(async (req, res) => {
  const { user, message } = await updateUserProfileMedia({
    userId: req.user._id,
    mediaKey: "coverImage",
    filePath: req.file?.path,
    contentType: req.file?.mimetype,
    originalName: req.file?.originalname,
    body: req.body,
  });

  return res.status(200).json(new ApiResponse(200, user, message));
});

// router.get("/c/:username", verifyJWT, getUserChannelProfile);
const getUserChannelProfile = asyncHandler(async (req, res) => {
  const { username } = req.params;

  if (!username?.trim()) {
    throw new ApiError(400, "Username is missing");
  }

  const channel = await User.aggregate([
    {
      $match: {
        username: username?.toLowerCase(),
      },
    },
    {
      $lookup: {
        from: "subscriptions",
        localField: "_id",
        foreignField: "channel",
        as: "subscribers",
      },
    },
    {
      $lookup: {
        from: "subscriptions",
        localField: "_id",
        foreignField: "subscriber",
        as: "subscribedTo",
      },
    },
    {
      $addFields: {
        subscribersCount: {
          $size: "$subscribers",
        },
        ChannelsSubscriberToCount: {
          $size: "$subscribedTo",
        },
        isSubscribed: req.user?._id
          ? {
              $cond: {
                if: {
                  $in: [
                    new mongoose.Types.ObjectId(req.user._id),
                    "$subscribers.subscriber",
                  ],
                },
                then: true,
                else: false,
              },
            }
          : false,
      },
    },
    {
      $project: {
        fullName: 1,
        username: 1,
        subscribersCount: 1,
        ChannelsSubscriberToCount: 1,
        isSubscribed: 1,
        email: 1,
        avatar: 1,
        coverImage: 1,
        createdAt: 1,
      },
    },
  ]);

  if (!channel?.length) throw new ApiError(404, "channel does not exist");

  console.log(channel);

  return res
    .status(200)
    .json(
      new ApiResponse(200, channel[0], "User channel is fetched successfully")
    );
});

// router.get("/c/:username/videos", getUserChannelVideos);
const getUserChannelVideos = asyncHandler(async (req, res) => {
  const { username } = req.params;

  if (!username?.trim()) {
    throw new ApiError(400, "Username is missing");
  }

  const channelUser = await User.findOne({
    username: username.trim().toLowerCase(),
  }).select("_id");

  if (!channelUser) {
    throw new ApiError(404, "Channel does not exist");
  }

  const limit = Math.min(100, Number.parseInt(req.query.limit, 10) || 10);
  const { nextCursor } = req.query;

  const matchFilter = {
    owner: channelUser._id,
    isPublished: true,
    status: PUBLIC_VIDEO_STATUS_FILTER,
  };

  if (nextCursor) {
    if (!mongoose.isValidObjectId(nextCursor)) {
      throw new ApiError(400, "Invalid cursor id");
    }
    matchFilter._id = { $lt: new mongoose.Types.ObjectId(nextCursor) };
  }

  const videos = await Video.aggregate([
    {
      $match: matchFilter,
    },
    {
      $sort: { _id: -1 },
    },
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
      $addFields: {
        likeCount: {
          $ifNull: [{ $first: "$likeStats.count" }, 0],
        },
      },
    },
    {
      $project: {
        status: 1,
        source: 1,
        playback: 1,
        processing: 1,
        thumbnailKey: 1,
        title: 1,
        description: 1,
        duration: 1,
        views: 1,
        isPublished: 1,
        likeCount: 1,
        createdAt: 1,
        updatedAt: 1,
        "owner._id": 1,
        "owner.username": 1,
        "owner.fullName": 1,
        "owner.avatar": 1,
      },
    },
  ]);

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
      "Channel videos fetched successfully"
    )
  );
});

// router.get("/history", verifyJWT, getWatchHistory);
const getWatchHistory = asyncHandler(async (req, res) => {
  const watchHistory = await User.aggregate([
    {
      $match: {
        _id: new mongoose.Types.ObjectId(req.user._id),
      },
    },
    {
      $unwind: {
        path: "$watchHistory",
        includeArrayIndex: "historyOrder",
        preserveNullAndEmptyArrays: false,
      },
    },
    {
      $lookup: {
        from: "videos",
        localField: "watchHistory",
        foreignField: "_id",
        as: "video",
        pipeline: [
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
                    fullName: 1,
                    username: 1,
                    avatar: 1,
                  },
                },
              ],
            },
          },
          {
            $unwind: "$owner",
          },
        ],
      },
    },
    {
      $unwind: "$video",
    },
    {
      $sort: { historyOrder: 1 },
    },
    {
      $replaceRoot: {
        newRoot: "$video",
      },
    },
  ]);

  const resolvedWatchHistory = (watchHistory ?? []).map((video) =>
    attachResolvedVideoUrls(video)
  );

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        resolvedWatchHistory,
        "Watch history fetched successfully"
      )
    );
});

// router.patch("/history", verifyJWT, addToWatchHistory);
const addToWatchHistory = asyncHandler(async (req, res) => {
  const { videoId } = req.body || {};

  if (!videoId || !mongoose.isValidObjectId(videoId)) {
    throw new ApiError(400, "Invalid video id");
  }

  const videoExists = await Video.exists({ _id: videoId });
  if (!videoExists) {
    throw new ApiError(404, "Video not found");
  }

  const videoObjectId = new mongoose.Types.ObjectId(videoId);

  await User.findByIdAndUpdate(req.user._id, {
    $pull: { watchHistory: videoObjectId },
  });

  const updatedUser = await User.findByIdAndUpdate(
    req.user._id,
    {
      $push: {
        watchHistory: {
          $each: [videoObjectId],
          $position: 0,
        },
      },
    },
    { returnDocument: "after", projection: { watchHistory: 1 } }
  );

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        updatedUser?.watchHistory ?? [],
        "Watch history updated successfully"
      )
    );
});

// router.patch("/preferences", verifyJWT, updateUserPreferences);
const updateUserPreferences = asyncHandler(async (req, res) => {
  const { autoplay } = req.body || {};

  if (typeof autoplay !== "boolean") {
    throw new ApiError(400, "autoplay preference must be a boolean");
  }

  const user = await User.findByIdAndUpdate(
    req.user._id,
    {
      $set: {
        "preferences.autoplay": autoplay,
      },
    },
    { returnDocument: "after" }
  ).select("-password -refreshToken");

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        user.preferences ?? { autoplay },
        "Preferences updated successfully"
      )
    );
});

const googleAuthCallback = asyncHandler(async (req, res) => {
  const clientUrl = process.env.CLIENT_URL || "/";
  const loginRedirectUrl = `${clientUrl.replace(/\/$/, "")}/login`;

  try {
    const resolvedUser = req.user?._id
      ? req.user
      : await findOrLinkGoogleUser(req.user);

    const { accessToken, refreshToken } = await generateAccessAndRefreshTokens(
      resolvedUser._id
    );

    const createdUser = await User.findById(resolvedUser._id).select(
      "-password -refreshToken"
    );

    if (!createdUser) {
      return res.redirect(`${loginRedirectUrl}?error=oauth_failed`);
    }

    const options = getCookieOptions();

    return res
      .cookie("accessToken", accessToken, options)
      .cookie("refreshToken", refreshToken, options)
      .redirect(clientUrl);
  } catch {
    return res.redirect(`${loginRedirectUrl}?error=oauth_failed`);
  }
});

export {
  registerUser,
  loginUser,
  logoutUser,
  refreshAccessToken,
  changeCurrentPassword,
  getCurrentUser,
  updateAccountDetails,
  updateUserAvatar,
  updateUserCoverImage,
  getUserChannelProfile,
  getUserChannelVideos,
  getWatchHistory,
  addToWatchHistory,
  updateUserPreferences,
  googleAuthCallback,
};
