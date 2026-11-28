import { User } from "../models/user.model.js";
import { ApiError } from "../utils/ApiError.js";
import {
  resolveUploadedImage,
  safeDeleteAsset,
} from "./mediaStorage.service.js";

export const PROFILE_MEDIA_CONFIG = {
  avatar: {
    mediaField: "avatar",
    publicIdField: "avatarPublicId",
    uploadType: "avatar",
    missingMessage: "Avatar file is missing",
    uploadErrorMessage: "Error while uploading avatar",
    successMessage: "Avatar is updated successfully",
  },
  coverImage: {
    mediaField: "coverImage",
    publicIdField: "coverImagePublicId",
    uploadType: "coverImage",
    missingMessage: "Cover Image file is missing",
    uploadErrorMessage: "Error while uploading cover image",
    successMessage: "Cover Image is updated successfully",
  },
};

const defaultDeps = {
  UserModel: User,
  resolveUploadedImage,
  safeDeleteAsset,
};

/**
 * Updates a user's avatar or cover image uniformly and cleans up any non-empty previous asset.
 */
export const updateUserProfileMedia = async (
  { userId, mediaKey, filePath, contentType, originalName, body = {} },
  deps = defaultDeps
) => {
  const config = PROFILE_MEDIA_CONFIG[mediaKey];
  if (!config) {
    throw new ApiError(400, `Unsupported profile media type: ${mediaKey}`);
  }

  const {
    UserModel = User,
    resolveUploadedImage: resolveUpload = resolveUploadedImage,
    safeDeleteAsset: deleteAsset = safeDeleteAsset,
  } = deps;

  const uploaded = await resolveUpload({
    filePath,
    contentType,
    originalName,
    bodyUrl: body?.[config.mediaField],
    bodyPublicId: body?.[config.publicIdField],
    uploadType: config.uploadType,
    missingMessage: config.missingMessage,
    uploadErrorMessage: config.uploadErrorMessage,
  });

  const previousUser = await UserModel.findById(userId);
  if (!previousUser) {
    await deleteAsset(uploaded.publicId, "image");
    throw new ApiError(404, "User not found");
  }

  const updatedUser = await UserModel.findByIdAndUpdate(
    userId,
    {
      $set: {
        [config.mediaField]: uploaded.url,
        [config.publicIdField]: uploaded.publicId,
      },
    },
    { returnDocument: "after" }
  ).select("-password -refreshToken");

  if (!updatedUser) {
    await deleteAsset(uploaded.publicId, "image");
    throw new ApiError(400, "Error while updating the user");
  }

  const previousPublicId = previousUser[config.publicIdField];
  if (previousPublicId && previousPublicId !== uploaded.publicId) {
    await deleteAsset(previousPublicId, "image");
  }

  return {
    user: updatedUser,
    message: config.successMessage,
  };
};
