import { resolvePublicAssetUrl } from "./r2Keys.js";

export const PUBLIC_VIDEO_STATUS_FILTER = "READY";

/**
 * Resolves the progressive fallback playback URL for a video from source.s3Key
 * strictly when source.isWebPlayable is true.
 * Encapsulated here so switching raw/ to presigned GET URLs only changes this helper.
 */
export const resolveFallbackVideoUrl = (video, env = process.env) => {
  if (!video || typeof video !== "object") {
    return null;
  }

  const isWebPlayable = video.source?.isWebPlayable === true;
  const rawS3Key = video.source?.s3Key;

  if (!isWebPlayable || !rawS3Key) {
    return null;
  }

  return resolvePublicAssetUrl(rawS3Key, env);
};

/**
 * Resolves transient CDN URLs from relative R2 keys on video responses without persisting full URLs.
 * Emits standardized top-level thumbnailKey, thumbnailUrl, hlsUrl, fallbackVideoUrl, status, and availableResolutions.
 */
export const attachResolvedVideoUrls = (video, env = process.env) => {
  if (!video || typeof video !== "object") {
    return video;
  }

  const plain =
    typeof video.toObject === "function" ? video.toObject() : { ...video };

  const thumbnailKey =
    typeof plain.thumbnailKey === "string" && plain.thumbnailKey.trim() !== ""
      ? plain.thumbnailKey.trim()
      : null;

  const hlsManifestKey =
    typeof plain.playback?.hlsManifestKey === "string" &&
    plain.playback.hlsManifestKey.trim() !== ""
      ? plain.playback.hlsManifestKey.trim()
      : null;

  const thumbnailUrl = thumbnailKey
    ? resolvePublicAssetUrl(thumbnailKey, env)
    : null;
  const hlsUrl = hlsManifestKey
    ? resolvePublicAssetUrl(hlsManifestKey, env)
    : null;
  const fallbackVideoUrl = resolveFallbackVideoUrl(plain, env);

  const availableResolutions = Array.isArray(plain.playback?.availableResolutions)
    ? plain.playback.availableResolutions
    : Array.isArray(plain.availableResolutions)
      ? plain.availableResolutions
      : [];

  const resolvedDuration =
    Number.isFinite(plain.source?.durationSec) && plain.source.durationSec > 0
      ? plain.source.durationSec
      : Number.isFinite(plain.duration) && plain.duration > 0
        ? plain.duration
        : (plain.source?.durationSec ?? plain.duration ?? 0);

  // Strip removed legacy aliases if ever present on raw objects
  const cleaned = { ...plain };
  delete cleaned.videoFile;
  delete cleaned.thumbnail;
  delete cleaned.rawUrl;
  delete cleaned.videoPublicId;
  delete cleaned.thumbnailPublicId;

  if (cleaned.playback && typeof cleaned.playback === "object") {
    const cleanedPlayback = { ...cleaned.playback };
    delete cleanedPlayback.thumbnailKey;
    cleaned.playback = cleanedPlayback;
  }

  return {
    ...cleaned,
    thumbnailKey,
    thumbnailUrl,
    hlsUrl,
    fallbackVideoUrl,
    status: plain.status,
    availableResolutions,
    duration: resolvedDuration,
  };
};

/**
 * Applies CDN URL resolution only to video entries inside mixed feed responses.
 */
export const attachResolvedFeedItemUrls = (item, env = process.env) => {
  if (!item || typeof item !== "object") {
    return item;
  }

  const isVideo =
    item.feedType === "video" ||
    item.contentType === "video" ||
    (!item.feedType &&
      !item.contentType &&
      Boolean(item.source || item.playback || "thumbnailKey" in item));

  return isVideo ? attachResolvedVideoUrls(item, env) : item;
};
