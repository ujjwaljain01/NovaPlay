import { ApiError } from "../utils/ApiError.js";
import { uploadOnCloudinary, deleteFromCloudinary } from "../utils/cloudinary.js";
import { deleteFromR2 } from "../utils/r2.js";

const isNonEmptyString = (value) =>
  typeof value === "string" && value.trim() !== "";

const isR2Key = (publicId) =>
  publicId.startsWith("user/") || publicId.startsWith("videos/");

const defaultStorageDeps = {
  uploadOnCloudinary,
  deleteFromCloudinary,
  deleteFromR2,
};

/**
 * Safely deletes a previously stored media asset, skipping empty public IDs.
 */
export const safeDeleteAsset = async (
  publicId,
  resourceType = "image",
  deps = defaultStorageDeps
) => {
  if (!isNonEmptyString(publicId)) {
    return null;
  }

  const trimmedId = publicId.trim();

  try {
    if (isR2Key(trimmedId)) {
      return await deps.deleteFromR2(trimmedId);
    }
    return await deps.deleteFromCloudinary(trimmedId, resourceType);
  } catch (error) {
    console.error("Media cleanup warning:", error?.message || error);
    return null;
  }
};

/**
 * Resolves a profile media update from either direct R2 JSON metadata or a multipart upload.
 */
export const resolveUploadedImage = async (
  { filePath, bodyUrl, bodyPublicId, uploadType, missingMessage, uploadErrorMessage },
  deps = defaultStorageDeps
) => {
  if (isNonEmptyString(bodyUrl)) {
    return {
      url: bodyUrl.trim(),
      publicId: isNonEmptyString(bodyPublicId) ? bodyPublicId.trim() : "",
    };
  }

  if (!isNonEmptyString(filePath)) {
    throw new ApiError(400, missingMessage);
  }

  const uploaded = await deps.uploadOnCloudinary(filePath, uploadType);

  if (!uploaded?.url) {
    throw new ApiError(400, uploadErrorMessage);
  }

  return {
    url: uploaded.url,
    publicId: isNonEmptyString(uploaded.public_id) ? uploaded.public_id.trim() : "",
  };
};
