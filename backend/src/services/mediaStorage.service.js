import { ApiError } from "../utils/ApiError.js";
import { uploadToR2, deleteFromR2, deleteR2Prefix } from "../utils/r2.js";

const isNonEmptyString = (value) =>
  typeof value === "string" && value.trim() !== "";

export const isR2Key = (publicId) =>
  publicId.startsWith("user/") ||
  publicId.startsWith("videos/") ||
  publicId.startsWith("raw/") ||
  publicId.startsWith("hls/");

const defaultStorageDeps = {
  uploadToR2,
  deleteFromR2,
  deleteR2Prefix,
};

/**
 * Safely deletes a previously stored R2 media asset, skipping empty or legacy non-R2 public IDs.
 */
export const safeDeleteAsset = async (
  publicId,
  _resourceType = "image",
  deps = defaultStorageDeps
) => {
  if (!isNonEmptyString(publicId)) {
    return null;
  }

  const trimmedId = publicId.trim();
  if (!isR2Key(trimmedId)) {
    return null;
  }

  try {
    return await deps.deleteFromR2(trimmedId);
  } catch (error) {
    console.error("Media cleanup warning:", error?.message || error);
    return null;
  }
};

/**
 * Safely deletes all R2 objects under a given prefix (e.g., hls/{videoId}/).
 */
export const safeDeletePrefix = async (prefix, deps = defaultStorageDeps) => {
  if (!isNonEmptyString(prefix)) {
    return null;
  }

  const trimmedPrefix = prefix.trim().replace(/^\/+/, "");
  if (!isR2Key(trimmedPrefix)) {
    return null;
  }

  try {
    const deleteFn = deps.deleteR2Prefix || deleteR2Prefix;
    return await deleteFn(trimmedPrefix);
  } catch (error) {
    console.error("Media prefix cleanup warning:", error?.message || error);
    return null;
  }
};

/**
 * Resolves a profile media update from either direct R2 JSON metadata or a multipart upload persisted to R2.
 */
export const resolveUploadedImage = async (
  {
    filePath,
    contentType,
    originalName,
    bodyUrl,
    bodyPublicId,
    uploadType,
    missingMessage,
    uploadErrorMessage,
  },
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

  const uploaded = await deps.uploadToR2({
    filePath,
    contentType,
    originalName,
    uploadType,
  });

  if (!uploaded?.url) {
    throw new ApiError(400, uploadErrorMessage);
  }

  return {
    url: uploaded.url,
    publicId: isNonEmptyString(uploaded.publicId) ? uploaded.publicId.trim() : "",
  };
};
