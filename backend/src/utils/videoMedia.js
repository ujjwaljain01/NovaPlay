import { resolveR2PublicUrl } from "./r2.js";

export const PUBLIC_VIDEO_STATUS_FILTER = {
  $nin: [
    "UPLOADING",
    "PROCESSING",
    "FAILED",
    "uploading",
    "queued",
    "processing",
    "failed",
  ],
};

/**
 * Resolves transient CDN URLs from relative R2 keys on video responses without persisting full URLs.
 */
export const attachResolvedVideoUrls = (video, env = process.env) => {
  if (!video || typeof video !== "object") {
    return video;
  }

  const plain =
    typeof video.toObject === "function" ? video.toObject() : { ...video };

  const hlsManifestKey = plain.playback?.hlsManifestKey || null;
  const rawS3Key = plain.source?.s3Key || null;
  const thumbnailKey = plain.playback?.thumbnailKey || null;

  const hlsUrl = hlsManifestKey
    ? resolveR2PublicUrl(hlsManifestKey, env)
    : null;
  const rawUrl = rawS3Key ? resolveR2PublicUrl(rawS3Key, env) : null;
  const resolvedThumbnail =
    (typeof plain.thumbnail === "string" && plain.thumbnail.trim() !== ""
      ? plain.thumbnail
      : null) || (thumbnailKey ? resolveR2PublicUrl(thumbnailKey, env) : "");

  const resolvedDuration =
    Number.isFinite(plain.duration) && plain.duration > 0
      ? plain.duration
      : Number.isFinite(plain.source?.durationSec)
        ? plain.source.durationSec
        : (plain.duration ?? 0);

  return {
    ...plain,
    thumbnail: resolvedThumbnail,
    duration: resolvedDuration,
    hlsUrl,
    rawUrl,
    thumbnailUrl: resolvedThumbnail,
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
      Boolean(item.source || item.playback || item.videoFile));

  return isVideo ? attachResolvedVideoUrls(item, env) : item;
};
