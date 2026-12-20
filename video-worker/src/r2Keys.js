import path from "path";

export const VIDEOS_ROOT = "videos";
export const THUMBNAILS_PREFIX = "videos/thumbnails/";
export const DEFAULT_RAW_FILENAME = "source.mp4";

const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;
const RESERVED_VIDEO_IDS = new Set(["thumbnail", "thumbnails"]);
const SAFE_SEGMENT_REGEX = /^[A-Za-z0-9._-]+$/;
const SAFE_EXTENSION_REGEX = /^[a-z0-9]{1,10}$/;
const RAW_VIDEO_KEY_REGEX = /^videos\/([a-fA-F0-9]{24})\/raw\/([A-Za-z0-9._-]+)$/;
const HLS_OBJECT_KEY_REGEX = /^videos\/([a-fA-F0-9]{24})\/hls\/([A-Za-z0-9._-]+)$/;
const HLS_MANIFEST_KEY_REGEX = /^videos\/([a-fA-F0-9]{24})\/hls\/master\.m3u8$/;
const THUMBNAIL_KEY_REGEX = /^videos\/thumbnails\/([A-Za-z0-9._-]+)$/;
const VIDEO_DELETION_PREFIX_REGEX = /^videos\/([a-fA-F0-9]{24})\/$/;
const URL_SCHEME_REGEX = /^[a-z][a-z0-9+.-]*:\/\//i;
const MAX_FILENAME_LENGTH = 120;

const normalizeString = (value) =>
  typeof value === "string" ? value.trim() : "";

/**
 * Validates that videoId is a non-empty 24-hex MongoDB ObjectId and not a reserved namespace.
 */
export const isValidVideoId = (videoId) => {
  if (videoId === null || videoId === undefined) return false;
  const normalized = String(videoId).trim();
  if (!normalized) return false;
  if (RESERVED_VIDEO_IDS.has(normalized.toLowerCase())) return false;
  if (
    normalized.includes("/") ||
    normalized.includes("\\") ||
    normalized.includes("..")
  ) {
    return false;
  }
  return OBJECT_ID_REGEX.test(normalized);
};

const assertValidVideoId = (videoId, context = "R2 key") => {
  if (!isValidVideoId(videoId)) {
    throw new Error(`Invalid videoId for ${context}`);
  }
  return String(videoId).trim();
};

/**
 * Sanitizes a user-provided filename into a single safe R2 path segment.
 * Strips directory components, normalizes whitespace/special characters, preserves a safe lowercase extension,
 * and falls back to DEFAULT_RAW_FILENAME when empty.
 */
export const sanitizeFilename = (fileName) => {
  if (typeof fileName !== "string") {
    return DEFAULT_RAW_FILENAME;
  }

  const trimmed = fileName.trim();
  if (!trimmed) {
    return DEFAULT_RAW_FILENAME;
  }

  const posixPath = trimmed.replace(/\\/g, "/");
  const baseName = path.posix.basename(posixPath);
  if (!baseName || baseName === "." || baseName === "..") {
    return DEFAULT_RAW_FILENAME;
  }

  const lastDot = baseName.lastIndexOf(".");
  let rawStem = lastDot > 0 ? baseName.slice(0, lastDot) : baseName;
  let rawExt = lastDot > 0 ? baseName.slice(lastDot + 1).toLowerCase() : "";

  const ext = SAFE_EXTENSION_REGEX.test(rawExt) ? rawExt : "mp4";

  let stem = rawStem
    .replace(/\s+/g, "-")
    .replace(/[^A-Za-z0-9._-]/g, "-")
    .replace(/\.{2,}/g, ".")
    .replace(/-{2,}/g, "-")
    .replace(/^[._-]+|[._-]+$/g, "");

  if (!stem) {
    stem = path.posix.basename(DEFAULT_RAW_FILENAME, ".mp4");
  }

  const maxStemLength = Math.max(1, MAX_FILENAME_LENGTH - ext.length - 1);
  if (stem.length > maxStemLength) {
    stem = stem.slice(0, maxStemLength).replace(/[._-]+$/g, "") || "source";
  }

  return `${stem}.${ext}`;
};

/**
 * Builds canonical raw video upload key: videos/{videoId}/raw/{sanitizedFilename}
 */
export const buildRawVideoKey = (videoId, fileName = DEFAULT_RAW_FILENAME) => {
  const normalizedId = assertValidVideoId(videoId, "raw video key");
  const safeName = sanitizeFilename(fileName);
  return `${VIDEOS_ROOT}/${normalizedId}/raw/${safeName}`;
};

/**
 * Builds canonical flat HLS output prefix (without trailing slash): videos/{videoId}/hls
 */
export const buildHlsPrefix = (videoId) => {
  const normalizedId = assertValidVideoId(videoId, "HLS prefix");
  return `${VIDEOS_ROOT}/${normalizedId}/hls`;
};

/**
 * Builds canonical HLS master playlist key: videos/{videoId}/hls/master.m3u8
 */
export const buildHlsManifestKey = (videoId) =>
  `${buildHlsPrefix(videoId)}/master.m3u8`;

/**
 * Builds guarded prefix used for sweeping all raw + HLS objects of a single video: videos/{videoId}/
 */
export const buildVideoDeletionPrefix = (videoId) => {
  const normalizedId = assertValidVideoId(videoId, "video deletion prefix");
  return `${VIDEOS_ROOT}/${normalizedId}/`;
};

/**
 * Rejects full URLs, leading slashes, duplicate slashes, backslashes, and traversal segments.
 */
const hasUnsafeKeyCharacters = (key) => {
  if (!key || typeof key !== "string") return true;
  if (key.trim() !== key) return true;
  if (key.startsWith("/")) return true;
  if (key.includes("\\")) return true;
  if (key.includes("//")) return true;
  if (URL_SCHEME_REGEX.test(key)) return true;
  if (/https?:\/\//i.test(key)) return true;

  const segments = key.split("/");
  if (segments.some((seg) => !seg || seg === "." || seg === "..")) {
    return true;
  }

  return false;
};

/**
 * Validates that a candidate key matches one of the allowed canonical R2 video storage layouts:
 * - videos/{videoId}/raw/{file}
 * - videos/{videoId}/hls/{file}
 * - videos/thumbnails/{file}
 */
export const isValidStorageKey = (key, options = {}) => {
  if (hasUnsafeKeyCharacters(key)) {
    return false;
  }

  const allowedVideoId = options?.allowedVideoId
    ? String(options.allowedVideoId).trim()
    : null;

  if (allowedVideoId && !isValidVideoId(allowedVideoId)) {
    return false;
  }

  const rawMatch = key.match(RAW_VIDEO_KEY_REGEX);
  if (rawMatch) {
    return !allowedVideoId || rawMatch[1].toLowerCase() === allowedVideoId.toLowerCase();
  }

  const hlsMatch = key.match(HLS_OBJECT_KEY_REGEX);
  if (hlsMatch) {
    return !allowedVideoId || hlsMatch[1].toLowerCase() === allowedVideoId.toLowerCase();
  }

  const thumbMatch = key.match(THUMBNAIL_KEY_REGEX);
  if (thumbMatch) {
    return !allowedVideoId && SAFE_SEGMENT_REGEX.test(thumbMatch[1]);
  }

  return false;
};

export const isValidRawVideoKey = (key, allowedVideoId = null) => {
  if (hasUnsafeKeyCharacters(key)) return false;
  const match = key.match(RAW_VIDEO_KEY_REGEX);
  if (!match) return false;
  if (allowedVideoId !== null && allowedVideoId !== undefined) {
    return (
      isValidVideoId(allowedVideoId) &&
      match[1].toLowerCase() === String(allowedVideoId).trim().toLowerCase()
    );
  }
  return true;
};

export const isValidHlsManifestKey = (key, allowedVideoId = null) => {
  if (hasUnsafeKeyCharacters(key)) return false;
  const match = key.match(HLS_MANIFEST_KEY_REGEX);
  if (!match) return false;
  if (allowedVideoId !== null && allowedVideoId !== undefined) {
    return (
      isValidVideoId(allowedVideoId) &&
      match[1].toLowerCase() === String(allowedVideoId).trim().toLowerCase()
    );
  }
  return true;
};

export const isValidThumbnailKey = (key) => {
  if (hasUnsafeKeyCharacters(key)) return false;
  return THUMBNAIL_KEY_REGEX.test(key);
};

export const isValidVideoDeletionPrefix = (prefix) => {
  if (typeof prefix !== "string" || !prefix) return false;
  if (prefix.startsWith("/") || prefix.includes("\\") || prefix.includes("//")) {
    return false;
  }
  if (prefix.includes("..") || URL_SCHEME_REGEX.test(prefix)) {
    return false;
  }
  const match = prefix.match(VIDEO_DELETION_PREFIX_REGEX);
  return Boolean(match && isValidVideoId(match[1]));
};

/**
 * Resolves a relative R2 object key to a public asset URL using R2_PUBLIC_URL.
 * Returns null for empty/null/undefined keys. Rejects full URLs, backslashes, and traversal segments.
 */
export const resolvePublicAssetUrl = (key, env = process.env) => {
  if (key === null || key === undefined) {
    return null;
  }

  const trimmed = normalizeString(String(key));
  if (!trimmed) {
    return null;
  }

  if (URL_SCHEME_REGEX.test(trimmed) || /https?:\/\//i.test(trimmed)) {
    throw new Error(`Invalid R2 key: full URLs are not allowed (${trimmed})`);
  }

  if (trimmed.includes("\\")) {
    throw new Error(`Invalid R2 key: backslashes are not allowed (${trimmed})`);
  }

  const strippedLeading = trimmed.replace(/^\/+/, "");
  const segments = strippedLeading.split("/");
  if (segments.some((seg) => seg === "..")) {
    throw new Error(`Invalid R2 key: path traversal is not allowed (${trimmed})`);
  }

  const normalizedKey = strippedLeading.replace(/\/{2,}/g, "/").replace(/\/+$/, "");
  if (!normalizedKey) {
    return null;
  }

  const baseUrl = normalizeString(env?.R2_PUBLIC_URL).replace(/\/+$/, "");
  if (!baseUrl) {
    return normalizedKey;
  }

  return `${baseUrl}/${normalizedKey}`;
};
