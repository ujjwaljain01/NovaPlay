import { User } from "../models/user.model.js";
import { Playlist } from "../models/playlist.model.js";
import { ApiError } from "../utils/ApiError.js";

const isNonEmptyString = (value) =>
  typeof value === "string" && value.trim() !== "";

/**
 * Validates and normalizes required credential registration fields.
 */
export const validateRegistrationPayload = ({
  fullName,
  username,
  email,
  password,
} = {}) => {
  if (
    [fullName, username, email, password].some(
      (field) => !isNonEmptyString(field)
    )
  ) {
    throw new ApiError(400, "All fields are required");
  }

  return {
    fullName: fullName.trim(),
    username: username.trim().toLowerCase(),
    email: email.trim().toLowerCase(),
    password,
  };
};

/**
 * Ensures the system Watch Later playlist exists for a newly created user.
 */
export const ensureWatchLaterPlaylist = async (
  userId,
  PlaylistModel = Playlist
) => {
  return PlaylistModel.findOneAndUpdate(
    { owner: userId, systemType: "watch_later" },
    {
      $setOnInsert: {
        name: "Watch Later",
        description: "Saved videos to watch later",
        owner: userId,
        isSystem: true,
        systemType: "watch_later",
        videos: [],
      },
    },
    { upsert: true, new: true }
  );
};

/**
 * Registers a user account without requiring avatar or cover image media.
 */
export const registerUserAccount = async (
  body = {},
  deps = { UserModel: User, PlaylistModel: Playlist }
) => {
  const { UserModel = User, PlaylistModel = Playlist } = deps;
  const { fullName, username, email, password } =
    validateRegistrationPayload(body);

  const existingUser = await UserModel.findOne({
    $or: [{ username }, { email }],
  });

  if (existingUser) {
    throw new ApiError(409, "User with username or email already exists");
  }

  const user = await UserModel.create({
    fullName,
    username,
    email,
    password,
    avatar: isNonEmptyString(body.avatar) ? body.avatar.trim() : "",
    coverImage: isNonEmptyString(body.coverImage) ? body.coverImage.trim() : "",
    avatarPublicId: isNonEmptyString(body.avatarPublicId)
      ? body.avatarPublicId.trim()
      : "",
    coverImagePublicId: isNonEmptyString(body.coverImagePublicId)
      ? body.coverImagePublicId.trim()
      : "",
  });

  const createdUser = await UserModel.findById(user._id).select(
    "-password -refreshToken"
  );

  if (!createdUser) {
    throw new ApiError(500, "Something went wrong while registering the user");
  }

  await ensureWatchLaterPlaylist(user._id, PlaylistModel);

  return createdUser;
};

/**
 * Finds, creates, or links a Google OAuth user while preserving existing account-linking rules.
 */
export const findOrLinkGoogleUser = async (
  googleUser,
  deps = { UserModel: User, PlaylistModel: Playlist }
) => {
  if (!googleUser) {
    throw new ApiError(400, "Google user data is missing");
  }

  const { UserModel = User, PlaylistModel = Playlist } = deps;
  const email = googleUser.emails?.[0]?.value;
  const googleId = googleUser.id;
  const fullName = googleUser.displayName;
  const avatar = googleUser.photos?.[0]?.value || "";
  const isEmailVerified = googleUser._json?.email_verified === true;

  if (!email || !googleId) {
    throw new ApiError(400, "Google account email or ID is missing");
  }

  let user = await UserModel.findOne({ $or: [{ googleId }, { email }] });

  if (!user) {
    const generatedUsername =
      email.split("@")[0] + Math.floor(1000 + Math.random() * 9000);

    user = await UserModel.create({
      googleId,
      email,
      fullName,
      username: generatedUsername,
      avatar,
    });

    await ensureWatchLaterPlaylist(user._id, PlaylistModel);
  } else if (!user.googleId) {
    if (!isEmailVerified) {
      throw new ApiError(
        400,
        "Your Google email must be verified to link accounts automatically."
      );
    }

    user.googleId = googleId;
    if (!user.avatar && avatar) {
      user.avatar = avatar;
    }
    await user.save();
  }

  return user;
};
