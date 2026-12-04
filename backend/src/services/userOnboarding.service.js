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
        visibility: "private",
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
 * Finds, creates, or links a Google OAuth user strictly by normalized email,
 * ensuring stale session users are never read or overwritten.
 */
export const findOrLinkGoogleUser = async (
  googleUser,
  deps = { UserModel: User, PlaylistModel: Playlist }
) => {
  if (!googleUser) {
    throw new ApiError(400, "Google user data is missing");
  }

  const { UserModel = User, PlaylistModel = Playlist } = deps;
  const rawEmail = googleUser.emails?.[0]?.value;
  const email =
    typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
  const googleId = googleUser.id;
  const fullName =
    (typeof googleUser.displayName === "string" &&
      googleUser.displayName.trim()) ||
    email.split("@")[0] ||
    "NovaPlay User";
  const avatar = googleUser.photos?.[0]?.value || "";
  const isEmailVerified =
    googleUser._json?.email_verified === true ||
    googleUser.emails?.[0]?.verified === true;

  if (!email || !googleId) {
    throw new ApiError(400, "Google account email or ID is missing");
  }

  // Strictly match existing user by normalized email (never by stale req.user or cross-email googleId)
  let user = await UserModel.findOne({ email });

  if (!user) {
    const emailPrefix =
      email
        .split("@")[0]
        .replace(/[^a-z0-9_]/g, "")
        .slice(0, 20) || "user";
    const generatedUsername =
      emailPrefix + Math.floor(1000 + Math.random() * 9000);

    if (typeof UserModel.updateMany === "function") {
      await UserModel.updateMany(
        { googleId },
        { $unset: { googleId: 1 } }
      );
    }

    user = await UserModel.create({
      googleId,
      email,
      fullName,
      username: generatedUsername,
      avatar,
    });

    await ensureWatchLaterPlaylist(user._id, PlaylistModel);
    return user;
  }

  let needsSave = false;

  if (user.googleId !== googleId) {
    if (!isEmailVerified) {
      throw new ApiError(
        400,
        "Your Google email must be verified to link accounts automatically."
      );
    }

    if (typeof UserModel.updateMany === "function") {
      await UserModel.updateMany(
        { googleId, _id: { $ne: user._id } },
        { $unset: { googleId: 1 } }
      );
    }

    user.googleId = googleId;
    needsSave = true;
  }

  if (!user.avatar && avatar) {
    user.avatar = avatar;
    needsSave = true;
  }

  if (needsSave) {
    await user.save();
  }

  return user;
};
