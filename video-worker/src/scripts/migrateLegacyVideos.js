import "dotenv/config";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { pathToFileURL } from "node:url";
import mongoose from "mongoose";
import { CopyObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { resolveMongoConnectionOptions } from "../index.js";
import { Video } from "../models/Video.js";
import {
  createR2Client,
  deleteRawVideo,
  downloadRawVideo,
} from "../r2Client.js";
import {
  buildHlsManifestKey,
  buildRawVideoKey,
  isValidHlsManifestKey,
  isValidRawVideoKey,
  isValidThumbnailKey,
  isValidVideoId,
} from "../r2Keys.js";
import { transcodeToHls } from "../transcode.js";
import { uploadHlsDirectory } from "../uploadHls.js";

const HASHTAG_REGEX = /(?:^|[\s(])#([a-zA-Z0-9_]{1,50})/g;

const MIME_TYPE_BY_EXT = {
  ".mp4": "video/mp4",
  ".m4v": "video/mp4",
  ".mov": "video/quicktime",
  ".webm": "video/webm",
  ".mkv": "video/x-matroska",
  ".avi": "video/x-msvideo",
  ".ogv": "video/ogg",
};

export const LEGACY_FIELDS_TO_UNSET = Object.freeze({
  videoFile: "",
  videoPublicId: "",
  thumbnail: "",
  rawUrl: "",
  thumbnailPublicId: "",
});

export const LEGACY_VIDEO_FILTER = Object.freeze({
  $or: [
    { videoFile: { $exists: true } },
    { videoPublicId: { $exists: true } },
    { thumbnail: { $exists: true } },
    { rawUrl: { $exists: true } },
    { thumbnailPublicId: { $exists: true } },
    { "playback.thumbnailKey": { $exists: true } },
    { status: { $exists: false } },
  ],
});

const isNonEmptyString = (value) =>
  typeof value === "string" && value.trim() !== "";

/**
 * Extracts normalized unique lowercase hashtags from title/description (matches backend utils/hashtags.js).
 */
export const extractHashtags = (...texts) => {
  const combined = texts
    .filter((value) => typeof value === "string" && value.trim().length > 0)
    .join(" ");

  if (!combined) return [];

  const tags = new Set();
  HASHTAG_REGEX.lastIndex = 0;

  let match;
  while ((match = HASHTAG_REGEX.exec(combined)) !== null) {
    const tag = match[1].toLowerCase();
    if (tag) {
      tags.add(tag);
    }
  }

  return Array.from(tags);
};

/**
 * Resolves a video mimeType from an explicit value or filename extension.
 */
export const inferMimeType = (fileNameOrKey = "", explicitMimeType = null) => {
  if (isNonEmptyString(explicitMimeType)) {
    const normalized = explicitMimeType.split(";")[0].trim().toLowerCase();
    if (normalized.startsWith("video/")) {
      return normalized;
    }
  }

  const ext = path.posix
    .extname(String(fileNameOrKey || "").split("?")[0])
    .toLowerCase();
  return MIME_TYPE_BY_EXT[ext] || "video/mp4";
};

/**
 * Extracts a relative R2 object key from a URL belonging to R2_PUBLIC_URL.
 * Returns null if the URL is not under publicUrl or contains unsafe path segments.
 */
export const deriveR2KeyFromUrl = (rawUrl, publicUrl) => {
  if (!isNonEmptyString(rawUrl) || !isNonEmptyString(publicUrl)) {
    return null;
  }

  try {
    const trimmed = rawUrl.trim();
    if (
      trimmed.includes("\\") ||
      /(?:^|\/)(?:\.\.|%2e%2e|%2e\.|\.%2e)(?:\/|\?|#|$)/i.test(trimmed)
    ) {
      return null;
    }

    const candidate = new URL(trimmed);
    const base = new URL(publicUrl.trim());
    if (candidate.origin !== base.origin) {
      return null;
    }

    const basePath = base.pathname.replace(/\/+$/, "");
    let relPath = candidate.pathname;
    if (basePath && basePath !== "/") {
      if (!relPath.startsWith(`${basePath}/`)) {
        return null;
      }
      relPath = relPath.slice(basePath.length);
    }

    const decoded = decodeURIComponent(relPath).replace(/^\/+/, "");
    if (
      !decoded ||
      decoded.includes("\\") ||
      decoded.includes("//") ||
      decoded.split("/").some((seg) => !seg || seg === "." || seg === "..")
    ) {
      return null;
    }

    return decoded;
  } catch {
    return null;
  }
};

/**
 * Returns true if the document still carries any removed legacy fields.
 */
export const hasLegacyFields = (doc = {}) => {
  if (!doc || typeof doc !== "object") return false;
  return (
    Object.prototype.hasOwnProperty.call(doc, "videoFile") ||
    Object.prototype.hasOwnProperty.call(doc, "videoPublicId") ||
    Object.prototype.hasOwnProperty.call(doc, "thumbnail") ||
    Object.prototype.hasOwnProperty.call(doc, "rawUrl") ||
    Object.prototype.hasOwnProperty.call(doc, "thumbnailPublicId") ||
    Boolean(
      doc.playback &&
        typeof doc.playback === "object" &&
        Object.prototype.hasOwnProperty.call(doc.playback, "thumbnailKey")
    )
  );
};

/**
 * Returns true when a document is already migrated to READY with valid canonical R2 keys.
 */
export const isAlreadyMigratedReady = (doc, videoId) => {
  if (!doc || doc.status !== "READY") {
    return false;
  }
  return (
    isValidRawVideoKey(doc.source?.s3Key, videoId) &&
    isValidHlsManifestKey(doc.playback?.hlsManifestKey, videoId)
  );
};

/**
 * Resolves the source R2 key, fallback HTTP download URL, and source filename for a legacy document.
 */
export const resolveLegacyVideoSource = (doc = {}, { publicUrl = "" } = {}) => {
  const videoId = String(doc._id ?? "").trim();

  const existingS3Key = isNonEmptyString(doc.source?.s3Key)
    ? doc.source.s3Key.trim()
    : null;
  const legacyPublicId = isNonEmptyString(doc.videoPublicId)
    ? doc.videoPublicId.trim().replace(/^\/+/, "")
    : null;
  const legacyUrl = isNonEmptyString(doc.videoFile)
    ? doc.videoFile.trim()
    : isNonEmptyString(doc.rawUrl)
      ? doc.rawUrl.trim()
      : null;

  const derivedKeyFromUrl = legacyUrl
    ? deriveR2KeyFromUrl(legacyUrl, publicUrl)
    : null;

  const r2Key = existingS3Key || legacyPublicId || derivedKeyFromUrl || null;
  const downloadUrl =
    legacyUrl && /^https?:\/\//i.test(legacyUrl) ? legacyUrl : null;

  if (!r2Key && !downloadUrl) {
    throw new Error(
      `Video ${videoId} has no source.s3Key, videoPublicId, or videoFile URL`
    );
  }

  let filenameCandidate = "";
  if (r2Key) {
    filenameCandidate = path.posix.basename(r2Key);
  } else if (downloadUrl) {
    try {
      const parsed = new URL(downloadUrl);
      filenameCandidate = path.posix.basename(decodeURIComponent(parsed.pathname));
    } catch {
      filenameCandidate = "source.mp4";
    }
  }

  const canonicalRawKey =
    r2Key && isValidRawVideoKey(r2Key, videoId)
      ? r2Key
      : buildRawVideoKey(videoId, filenameCandidate || "source.mp4");

  return {
    r2Key,
    downloadUrl,
    sourceFilename: filenameCandidate || "source.mp4",
    canonicalRawKey,
  };
};

/**
 * Resolves a valid relative thumbnailKey, falling back to extracting from a legacy thumbnail URL.
 */
export const resolveLegacyThumbnailKey = (doc = {}, { publicUrl = "" } = {}) => {
  if (isNonEmptyString(doc.thumbnailKey)) {
    const trimmed = doc.thumbnailKey.trim();
    if (isValidThumbnailKey(trimmed)) {
      return trimmed;
    }
  }

  if (isNonEmptyString(doc.thumbnail)) {
    const fromPublicUrl = deriveR2KeyFromUrl(doc.thumbnail, publicUrl);
    if (fromPublicUrl && isValidThumbnailKey(fromPublicUrl)) {
      return fromPublicUrl;
    }

    const match = doc.thumbnail.match(/\/(videos\/thumbnails\/[A-Za-z0-9._-]+)(?:[?#]|$)/);
    if (match && isValidThumbnailKey(match[1])) {
      return match[1];
    }
  }

  return null;
};

/**
 * Streams a video from an HTTP(S) URL directly to disk without buffering in memory.
 */
export const downloadFromHttpUrl = async ({
  url,
  destPath,
  fetchFn = globalThis.fetch,
} = {}) => {
  if (typeof fetchFn !== "function") {
    throw new Error("fetch is not available in this Node.js runtime");
  }

  const response = await fetchFn(url);
  if (!response?.ok) {
    throw new Error(
      `HTTP download failed (${response?.status ?? "unknown"} ${response?.statusText ?? ""}): ${url}`
    );
  }
  if (!response.body) {
    throw new Error(`Empty HTTP response body when downloading ${url}`);
  }

  const readable =
    typeof response.body.pipe === "function"
      ? response.body
      : Readable.fromWeb(response.body);

  await pipeline(readable, fs.createWriteStream(destPath));
  return {
    contentType: response.headers?.get?.("content-type") || null,
  };
};

/**
 * Copies an existing object within the same R2 bucket to the canonical raw key.
 */
export const copyR2Object = async ({
  client,
  bucket,
  sourceKey,
  destKey,
  contentType,
} = {}) => {
  const encodedSource = `${bucket.trim()}/${sourceKey
    .trim()
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/")}`;

  const input = {
    Bucket: bucket.trim(),
    CopySource: encodedSource,
    Key: destKey.trim(),
  };

  if (isNonEmptyString(contentType)) {
    input.ContentType = contentType.trim();
    input.MetadataDirective = "REPLACE";
  }

  await client.send(new CopyObjectCommand(input));
  return destKey.trim();
};

/**
 * Streams a local raw video file to R2 under the canonical key without buffering in memory.
 */
export const uploadRawVideoToR2 = async ({
  client,
  bucket,
  key,
  filePath,
  contentType,
  sizeBytes,
} = {}) => {
  const body = fs.createReadStream(filePath);
  const input = {
    Bucket: bucket.trim(),
    Key: key.trim(),
    Body: body,
    ContentType: contentType || "video/mp4",
  };
  if (Number.isFinite(sizeBytes) && sizeBytes > 0) {
    input.ContentLength = sizeBytes;
  }

  await client.send(new PutObjectCommand(input));
  return key.trim();
};

const isNotFoundError = (error) => {
  const code = error?.name || error?.Code || "";
  const status = error?.$metadata?.httpStatusCode;
  return code === "NoSuchKey" || code === "NotFound" || status === 404;
};

/**
 * Builds the MongoDB update payload converting a legacy document into the new Video schema shape.
 * Uses $set for full normalized subdocuments and $unset to remove top-level legacy fields.
 */
export const buildMigrationUpdate = ({
  doc,
  canonicalRawKey,
  thumbnailKey,
  mimeType,
  sizeBytes,
  transcodeResult,
  hlsManifestKey,
  startedAt,
  completedAt,
}) => {
  const videoId = String(doc._id).trim();
  const durationSec = Number(transcodeResult.durationSec);
  const width = Number(transcodeResult.width);
  const height = Number(transcodeResult.height);
  const availableResolutions = Array.isArray(transcodeResult.availableResolutions)
    ? transcodeResult.availableResolutions
    : [];

  const $set = {
    thumbnailKey: thumbnailKey ?? null,
    status: "READY",
    source: {
      s3Key: canonicalRawKey,
      mimeType: mimeType || "video/mp4",
      sizeBytes,
      durationSec,
      isWebPlayable: true,
      height,
      width,
    },
    playback: {
      hlsManifestKey,
      availableResolutions,
      packaging: "CMAF",
    },
    processing: {
      jobId: `migration-${videoId}`,
      progress: 100,
      error: null,
      startedAt,
      completedAt,
    },
    hashtags: extractHashtags(doc.title || "", doc.description || ""),
    duration: durationSec,
  };

  return {
    $set,
    $unset: { ...LEGACY_FIELDS_TO_UNSET },
  };
};

/**
 * Builds a cleanup-only MongoDB update that removes legacy fields without re-transcoding.
 */
export const buildCleanupOnlyUpdate = (doc = {}) => {
  const update = {
    $unset: { ...LEGACY_FIELDS_TO_UNSET },
  };

  if (
    doc.playback &&
    typeof doc.playback === "object" &&
    Object.prototype.hasOwnProperty.call(doc.playback, "thumbnailKey")
  ) {
    const cleanedPlayback = { ...doc.playback };
    delete cleanedPlayback.thumbnailKey;
    update.$set = { playback: cleanedPlayback };
  }

  return update;
};

/**
 * Migrates a single legacy video document: downloads raw video, transcodes to CMAF HLS,
 * uploads HLS + canonical raw copy, updates the Mongo document, and removes legacy fields.
 */
export const migrateSingleVideo = async (doc, deps = {}) => {
  const videoId = String(doc?._id ?? "").trim();
  if (!isValidVideoId(videoId)) {
    throw new Error(`Invalid MongoDB ObjectId for video: ${videoId}`);
  }

  const {
    VideoModel = Video,
    r2Client,
    r2Config,
    downloadRawVideoFn = downloadRawVideo,
    downloadHttpFn = downloadFromHttpUrl,
    copyRawFn = copyR2Object,
    uploadRawFn = uploadRawVideoToR2,
    deleteRawFn = deleteRawVideo,
    transcodeFn = transcodeToHls,
    uploadHlsFn = uploadHlsDirectory,
    tmpDir = os.tmpdir(),
    dryRun = false,
    force = false,
    deleteOldRaw = false,
    logger = console,
  } = deps;

  const publicUrl = r2Config?.publicUrl || "";
  const thumbnailKey = resolveLegacyThumbnailKey(doc, { publicUrl });

  if (!force && isAlreadyMigratedReady(doc, videoId)) {
    if (!hasLegacyFields(doc)) {
      return { status: "skipped", videoId, reason: "already-migrated" };
    }

    if (dryRun) {
      return {
        status: "dry-run-cleanup",
        videoId,
        reason: "already-ready-with-legacy-fields",
      };
    }

    await VideoModel.updateOne({ _id: doc._id }, buildCleanupOnlyUpdate(doc));
    return { status: "cleaned", videoId, reason: "removed-legacy-fields" };
  }

  const source = resolveLegacyVideoSource(doc, { publicUrl });

  if (dryRun) {
    return {
      status: "dry-run",
      videoId,
      title: doc.title || "",
      sourceR2Key: source.r2Key,
      downloadUrl: source.downloadUrl,
      canonicalRawKey: source.canonicalRawKey,
      thumbnailKey,
      hasLegacyFields: hasLegacyFields(doc),
    };
  }

  const startedAt = new Date();
  const workDir = await fs.promises.mkdtemp(
    path.join(tmpDir, "novaplay-migrate-")
  );

  try {
    const rawExt = path.extname(source.sourceFilename) || ".mp4";
    const safeExt = /^\.[a-zA-Z0-9]{1,10}$/.test(rawExt) ? rawExt : ".mp4";
    const inputPath = path.join(workDir, `input${safeExt}`);
    const hlsDir = path.join(workDir, "hls");

    let downloadedFromR2Key = null;
    let downloadedContentType = null;

    if (source.r2Key) {
      try {
        logger.log(`[migrate] [${videoId}] Downloading raw video from R2: ${source.r2Key}`);
        await downloadRawVideoFn({
          client: r2Client,
          bucket: r2Config.bucketName,
          r2Key: source.r2Key,
          destPath: inputPath,
        });
        downloadedFromR2Key = source.r2Key;
      } catch (err) {
        if (source.downloadUrl && isNotFoundError(err)) {
          logger.warn(
            `[migrate] [${videoId}] R2 key not found (${source.r2Key}), falling back to URL download`
          );
          const httpRes = await downloadHttpFn({
            url: source.downloadUrl,
            destPath: inputPath,
          });
          downloadedContentType = httpRes?.contentType || null;
        } else {
          throw err;
        }
      }
    } else {
      logger.log(`[migrate] [${videoId}] Downloading raw video from URL: ${source.downloadUrl}`);
      const httpRes = await downloadHttpFn({
        url: source.downloadUrl,
        destPath: inputPath,
      });
      downloadedContentType = httpRes?.contentType || null;
    }

    const stats = await fs.promises.stat(inputPath);
    if (!stats.size || stats.size <= 0) {
      throw new Error(`Downloaded raw video file is empty (0 bytes) for ${videoId}`);
    }
    const sizeBytes = stats.size;
    const mimeType = inferMimeType(
      source.canonicalRawKey,
      downloadedContentType || doc.source?.mimeType
    );

    logger.log(
      `[migrate] [${videoId}] Transcoding (${(sizeBytes / (1024 * 1024)).toFixed(2)} MB)...`
    );
    let lastLoggedPct = -1;
    const transcodeResult = await transcodeFn({
      inputPath,
      hlsDir,
      onProgress: (pct) => {
        if (pct - lastLoggedPct >= 10 || pct >= 95) {
          lastLoggedPct = pct;
          logger.log(`[migrate] [${videoId}] Transcode progress: ${pct}%`);
        }
      },
    });

    logger.log(`[migrate] [${videoId}] Uploading HLS assets...`);
    const uploadResult = await uploadHlsFn({
      client: r2Client,
      bucket: r2Config.bucketName,
      publicUrl: r2Config.publicUrl,
      videoId,
      hlsDir,
    });
    const hlsManifestKey =
      uploadResult?.hlsManifestKey || buildHlsManifestKey(videoId);

    // Copy or upload the raw file to canonical videos/{videoId}/raw/{filename} only after transcoding succeeds
    if (downloadedFromR2Key !== source.canonicalRawKey) {
      if (downloadedFromR2Key) {
        logger.log(
          `[migrate] [${videoId}] Copying raw video in R2 -> ${source.canonicalRawKey}`
        );
        await copyRawFn({
          client: r2Client,
          bucket: r2Config.bucketName,
          sourceKey: downloadedFromR2Key,
          destKey: source.canonicalRawKey,
          contentType: mimeType,
        });
      } else {
        logger.log(
          `[migrate] [${videoId}] Uploading raw video to R2 -> ${source.canonicalRawKey}`
        );
        await uploadRawFn({
          client: r2Client,
          bucket: r2Config.bucketName,
          key: source.canonicalRawKey,
          filePath: inputPath,
          contentType: mimeType,
          sizeBytes,
        });
      }
    }

    const completedAt = new Date();
    const update = buildMigrationUpdate({
      doc,
      canonicalRawKey: source.canonicalRawKey,
      thumbnailKey,
      mimeType,
      sizeBytes,
      transcodeResult,
      hlsManifestKey,
      startedAt,
      completedAt,
    });

    await VideoModel.updateOne({ _id: doc._id }, update);
    logger.log(`[migrate] [${videoId}] MongoDB document updated to READY.`);

    if (
      deleteOldRaw &&
      downloadedFromR2Key &&
      downloadedFromR2Key !== source.canonicalRawKey
    ) {
      try {
        await deleteRawFn({
          client: r2Client,
          bucket: r2Config.bucketName,
          r2Key: downloadedFromR2Key,
        });
        logger.log(`[migrate] [${videoId}] Deleted old raw object: ${downloadedFromR2Key}`);
      } catch (cleanupError) {
        logger.warn(
          `[migrate] [${videoId}] Warning: failed to delete old raw object ${downloadedFromR2Key}: ${cleanupError.message}`
        );
      }
    }

    return {
      status: "migrated",
      videoId,
      canonicalRawKey: source.canonicalRawKey,
      hlsManifestKey,
      availableResolutions: transcodeResult.availableResolutions,
      sizeBytes,
      durationSec: transcodeResult.durationSec,
    };
  } finally {
    await fs.promises.rm(workDir, { recursive: true, force: true });
  }
};

/**
 * Parses CLI flags for the migration script.
 */
export const parseArgs = (argv = []) => {
  const options = {
    dryRun: false,
    id: null,
    limit: null,
    deleteOldRaw: false,
    force: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--dry-run") {
      options.dryRun = true;
    } else if (arg === "--delete-old-raw") {
      options.deleteOldRaw = true;
    } else if (arg === "--force") {
      options.force = true;
    } else if (arg === "--help" || arg === "-h") {
      options.help = true;
    } else if (arg === "--id") {
      const value = argv[i + 1];
      if (!isNonEmptyString(value) || !isValidVideoId(value)) {
        throw new Error(`--id requires a valid 24-hex ObjectId (got: ${value})`);
      }
      options.id = value.trim();
      i += 1;
    } else if (arg.startsWith("--id=")) {
      const value = arg.slice("--id=".length);
      if (!isNonEmptyString(value) || !isValidVideoId(value)) {
        throw new Error(`--id requires a valid 24-hex ObjectId (got: ${value})`);
      }
      options.id = value.trim();
    } else if (arg === "--limit") {
      const raw = argv[i + 1];
      const parsed = Number(raw);
      if (!Number.isInteger(parsed) || parsed <= 0) {
        throw new Error(`--limit requires a positive integer (got: ${raw})`);
      }
      options.limit = parsed;
      i += 1;
    } else if (arg.startsWith("--limit=")) {
      const raw = arg.slice("--limit=".length);
      const parsed = Number(raw);
      if (!Number.isInteger(parsed) || parsed <= 0) {
        throw new Error(`--limit requires a positive integer (got: ${raw})`);
      }
      options.limit = parsed;
    } else {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }

  return options;
};

const printHelp = () => {
  console.log(`Usage: node src/scripts/migrateLegacyVideos.js [options]

Options:
  --dry-run          Print matching legacy videos and planned R2 keys without modifying anything
  --id <videoId>     Migrate only a single video document by MongoDB _id
  --limit <n>        Process at most n matching documents
  --delete-old-raw   Delete the old R2 raw object after successful migration & DB update
  --force            Re-transcode and re-upload even if already READY with valid canonical keys
  -h, --help         Show this help message
`);
};

/**
 * Connects to MongoDB & R2 and migrates all matching legacy video documents sequentially.
 */
export const runMigration = async (options = {}, env = process.env) => {
  const { uri: mongoUri, options: mongoOptions } =
    resolveMongoConnectionOptions(env);
  const { client: r2Client, config: r2Config } = options.dryRun
    ? {
        client: null,
        config: {
          publicUrl: isNonEmptyString(env.R2_PUBLIC_URL)
            ? env.R2_PUBLIC_URL.trim().replace(/\/+$/, "")
            : "",
          bucketName: isNonEmptyString(env.R2_BUCKET_NAME)
            ? env.R2_BUCKET_NAME.trim()
            : "",
        },
      }
    : createR2Client(env);

  await mongoose.connect(mongoUri, mongoOptions);

  const summary = {
    scanned: 0,
    migrated: 0,
    cleaned: 0,
    skipped: 0,
    dryRun: 0,
    failed: 0,
    errors: [],
  };

  try {
    const query = options.id
      ? { _id: new mongoose.Types.ObjectId(options.id) }
      : LEGACY_VIDEO_FILTER;

    let cursorQuery = Video.find(query).sort({ createdAt: 1 }).lean();
    if (options.limit) {
      cursorQuery = cursorQuery.limit(options.limit);
    }

    const docs = await cursorQuery.exec();
    console.log(
      `[migrate] Found ${docs.length} video document(s) to inspect${
        options.dryRun ? " (DRY RUN)" : ""
      }.`
    );

    for (const doc of docs) {
      summary.scanned += 1;
      const videoId = String(doc._id);
      try {
        const result = await migrateSingleVideo(doc, {
          VideoModel: Video,
          r2Client,
          r2Config,
          dryRun: options.dryRun,
          force: options.force,
          deleteOldRaw: options.deleteOldRaw,
        });

        if (result.status === "migrated") {
          summary.migrated += 1;
          console.log(
            `[migrate] [${videoId}] DONE -> hls=${result.hlsManifestKey}, raw=${result.canonicalRawKey}, resolutions=[${result.availableResolutions.join(",")}]`
          );
        } else if (result.status === "cleaned") {
          summary.cleaned += 1;
          console.log(`[migrate] [${videoId}] CLEANED legacy fields only.`);
        } else if (result.status === "skipped") {
          summary.skipped += 1;
          console.log(`[migrate] [${videoId}] SKIPPED (${result.reason}).`);
        } else if (
          result.status === "dry-run" ||
          result.status === "dry-run-cleanup"
        ) {
          summary.dryRun += 1;
          console.log(`[migrate] [${videoId}] DRY RUN:`, JSON.stringify(result));
        }
      } catch (error) {
        summary.failed += 1;
        summary.errors.push({ videoId, message: error.message });
        console.error(`[migrate] [${videoId}] FAILED:`, error.message || error);
      }
    }
  } finally {
    await mongoose.disconnect();
  }

  console.log("[migrate] Summary:", JSON.stringify(summary, null, 2));
  return summary;
};

const isMainModule =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`[migrate] ${error.message}`);
    process.exit(1);
  }

  if (options.help) {
    printHelp();
    process.exit(0);
  }

  runMigration(options)
    .then((summary) => {
      if (summary.failed > 0) {
        process.exit(1);
      }
    })
    .catch((error) => {
      console.error("[migrate] Fatal error:", error);
      process.exit(1);
    });
}
