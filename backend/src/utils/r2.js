import fs from "fs";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import mime from "mime-types";
import { fileTypeFromBuffer } from "file-type";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  ListObjectsV2Command,
  DeleteObjectsCommand,
} from "@aws-sdk/client-s3";
import { Upload } from "@aws-sdk/lib-storage";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { ApiError } from "./ApiError.js";
import { ApiResponse } from "./ApiResponse.js";
import {
  DEFAULT_RAW_FILENAME,
  buildRawVideoKey,
  buildVideoDeletionPrefix,
  isValidVideoDeletionPrefix,
  resolvePublicAssetUrl,
  sanitizeFilename,
} from "./r2Keys.js";

const IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

const VIDEO_MIME_TYPES = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "video/x-matroska",
]);

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_VIDEO_SIZE_BYTES = 500 * 1024 * 1024; // 500 MB
export const PRESIGNED_URL_TTL_SECONDS = 900; // 15 minutes
const MULTIPART_PART_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

export const R2_UPLOAD_RULES = {
  avatar: {
    folder: "user/avatars",
    allowedMimeTypes: IMAGE_MIME_TYPES,
    maxSizeBytes: MAX_IMAGE_SIZE_BYTES,
    isLarge: false,
  },
  coverImage: {
    folder: "user/coverImages",
    allowedMimeTypes: IMAGE_MIME_TYPES,
    maxSizeBytes: MAX_IMAGE_SIZE_BYTES,
    isLarge: false,
  },
  thumbnail: {
    folder: "videos/thumbnails",
    allowedMimeTypes: IMAGE_MIME_TYPES,
    maxSizeBytes: MAX_IMAGE_SIZE_BYTES,
    isLarge: false,
  },
  video: {
    allowedMimeTypes: VIDEO_MIME_TYPES,
    maxSizeBytes: MAX_VIDEO_SIZE_BYTES,
    isLarge: true,
  },
};

const MAX_DELETE_BATCH_SIZE = 1000;
const IDEMPOTENT_MISSING_CODES = new Set(["NoSuchKey", "NotFound"]);

const isMissingObjectError = (error) => {
  if (!error) return false;
  const code = error.Code || error.code || error.name || "";
  if (IDEMPOTENT_MISSING_CODES.has(code)) return true;
  return error.$metadata?.httpStatusCode === 404;
};

const isNonEmptyString = (value) =>
  typeof value === "string" && value.trim() !== "";

/**
 * Reads R2 configuration lazily from environment variables so tests/startup without R2 creds do not crash.
 */
export const getR2Config = (env = process.env) => {
  const accountId = isNonEmptyString(env.R2_ACCOUNT_ID)
    ? env.R2_ACCOUNT_ID.trim()
    : isNonEmptyString(env.CLOUDFLARE_ACCOUNT_ID)
      ? env.CLOUDFLARE_ACCOUNT_ID.trim()
      : "";
  const accessKeyId = isNonEmptyString(env.R2_ACCESS_KEY_ID)
    ? env.R2_ACCESS_KEY_ID.trim()
    : "";
  const secretAccessKey = isNonEmptyString(env.R2_SECRET_ACCESS_KEY)
    ? env.R2_SECRET_ACCESS_KEY.trim()
    : "";
  const bucketName = isNonEmptyString(env.R2_BUCKET_NAME)
    ? env.R2_BUCKET_NAME.trim()
    : "";
  const publicUrl = isNonEmptyString(env.R2_PUBLIC_URL)
    ? env.R2_PUBLIC_URL.trim().replace(/\/+$/, "")
    : "";

  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucketName,
    publicUrl,
  };
};

/**
 * Validates that all required R2 environment variables are configured before executing storage operations.
 */
export const ensureR2Config = (env = process.env) => {
  const config = getR2Config(env);
  const missing = [];

  if (!config.accountId) missing.push("R2_ACCOUNT_ID");
  if (!config.accessKeyId) missing.push("R2_ACCESS_KEY_ID");
  if (!config.secretAccessKey) missing.push("R2_SECRET_ACCESS_KEY");
  if (!config.bucketName) missing.push("R2_BUCKET_NAME");
  if (!config.publicUrl) missing.push("R2_PUBLIC_URL");

  if (missing.length > 0) {
    throw new ApiError(
      500,
      `Cloudflare R2 configuration is missing: ${missing.join(", ")}`
    );
  }

  return config;
};

let cachedClientSignature = "";
let cachedClient = null;

/**
 * Returns a configured S3Client pointing at Cloudflare R2.
 */
export const getR2Client = (env = process.env) => {
  const config = ensureR2Config(env);
  const signature = `${config.accountId}:${config.accessKeyId}:${config.secretAccessKey}`;

  if (!cachedClient || cachedClientSignature !== signature) {
    cachedClient = new S3Client({
      region: "auto",
      endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
      requestChecksumCalculation: "WHEN_REQUIRED",
    });
    cachedClientSignature = signature;
  }

  return { client: cachedClient, config };
};

/**
 * Resolves the public access URL for an R2 object key using centralized r2Keys URL resolution.
 */
export const resolveR2PublicUrl = (key, env = process.env) => {
  const resolved = resolvePublicAssetUrl(key, env);
  return resolved === null ? "" : resolved;
};

export const normalizeMimeType = (fileType) => {
  if (!isNonEmptyString(fileType)) return "";
  return fileType.split(";")[0].trim().toLowerCase();
};

const resolveSafeExtension = (fileName, normalizedMimeType) => {
  const extFromName = path
    .extname(fileName || "")
    .replace(/^\./, "")
    .toLowerCase();
  if (/^[a-z0-9]{1,10}$/.test(extFromName)) {
    return extFromName;
  }
  const extFromMime = mime.extension(normalizedMimeType);
  if (extFromMime && /^[a-z0-9]{1,10}$/.test(extFromMime)) {
    return extFromMime;
  }
  return "bin";
};

/**
 * Validates upload metadata (uploadType, fileName, MIME type, and fileSize) against R2_UPLOAD_RULES.
 */
export const validateUploadMetadata = ({
  uploadType,
  fileName,
  fileType,
  fileSize,
} = {}) => {
  const rule = isNonEmptyString(uploadType)
    ? R2_UPLOAD_RULES[uploadType.trim()]
    : undefined;

  if (!rule) {
    throw new ApiError(
      400,
      "Invalid uploadType. Allowed types: avatar, coverImage, thumbnail, video"
    );
  }

  if (!isNonEmptyString(fileName)) {
    throw new ApiError(400, "fileName is required");
  }

  const normalizedMime = normalizeMimeType(fileType);
  if (!normalizedMime || !rule.allowedMimeTypes.has(normalizedMime)) {
    throw new ApiError(
      400,
      `Unsupported fileType "${fileType || ""}" for ${uploadType}`
    );
  }

  if (fileSize !== undefined && fileSize !== null && fileSize !== "") {
    const parsedSize = Number(fileSize);
    if (!Number.isFinite(parsedSize) || parsedSize <= 0) {
      throw new ApiError(400, "fileSize must be a positive number");
    }
    if (parsedSize > rule.maxSizeBytes) {
      const maxMb = Math.round(rule.maxSizeBytes / (1024 * 1024));
      throw new ApiError(
        400,
        `File size exceeds the ${maxMb} MB limit for ${uploadType}`
      );
    }
  }

  return {
    uploadType: uploadType.trim(),
    rule,
    normalizedMime,
    safeFileName: path.basename(fileName.trim()),
  };
};

export const RAW_VIDEO_MAGIC_BYTE_RANGE = "bytes=0-4095";
export const RAW_VIDEO_FILENAME = DEFAULT_RAW_FILENAME;
export const RAW_VIDEO_CONTENT_TYPE = "video/mp4";

/**
 * Generates a short-lived presigned PUT URL targeting R2_BUCKET_NAME at videos/{videoId}/raw/{sanitizedFilename}.
 */
export const createRawVideoPresignedUrl = async (
  {
    videoId,
    fileName = RAW_VIDEO_FILENAME,
    fileType = RAW_VIDEO_CONTENT_TYPE,
    fileSize,
  } = {},
  deps = {}
) => {
  const validated = validateUploadMetadata({
    uploadType: "video",
    fileName: isNonEmptyString(fileName) ? fileName : RAW_VIDEO_FILENAME,
    fileType: isNonEmptyString(fileType) ? fileType : RAW_VIDEO_CONTENT_TYPE,
    fileSize,
  });

  if (validated.normalizedMime !== RAW_VIDEO_CONTENT_TYPE) {
    throw new ApiError(400, "Only video/mp4 uploads are supported for raw video presigned URLs");
  }

  let r2Key;
  try {
    r2Key = buildRawVideoKey(videoId, validated.safeFileName);
  } catch (err) {
    throw new ApiError(400, err.message || "Valid videoId is required for raw R2 key");
  }

  const env = deps.env || process.env;
  const { client, config } = deps.getR2Client
    ? deps.getR2Client(env)
    : getR2Client(env);
  const signUrl = deps.getSignedUrl || getSignedUrl;

  const command = new PutObjectCommand({
    Bucket: config.bucketName,
    Key: r2Key,
    ContentType: RAW_VIDEO_CONTENT_TYPE,
  });

  const uploadUrl = await signUrl(client, command, {
    expiresIn: PRESIGNED_URL_TTL_SECONDS,
    signableHeaders: new Set(["content-type"]),
  });

  return {
    s3Key: r2Key,
    r2Key,
    uploadUrl,
  };
};

export const buildR2ObjectKey = ({ uploadType, fileName, fileType, videoId }) => {
  if (uploadType === "video") {
    try {
      return buildRawVideoKey(videoId, sanitizeFilename(fileName));
    } catch (err) {
      throw new ApiError(400, err.message || "Valid videoId is required for video upload key");
    }
  }
  const rule = R2_UPLOAD_RULES[uploadType];
  const ext = resolveSafeExtension(fileName, normalizeMimeType(fileType));
  return `${rule.folder}/${Date.now()}-${uuidv4()}.${ext}`;
};

export const cleanupTempFile = async (localFilePath) => {
  if (!isNonEmptyString(localFilePath)) return;
  try {
    if (fs.existsSync(localFilePath)) {
      await fs.promises.unlink(localFilePath);
    }
  } catch (cleanupError) {
    console.error("Failed to delete local temp file:", cleanupError);
  }
};

const handleR2HttpError = (res, error, fallbackMessage) => {
  if (error instanceof ApiError) {
    return res.status(error.statusCode).json({
      ...new ApiResponse(error.statusCode, null, error.message),
      errors: error.errors || [],
    });
  }
  console.error(fallbackMessage, error);
  return res.status(500).json({
    ...new ApiResponse(500, null, fallbackMessage),
    errors: [],
  });
};

const prepareR2UploadPayload = (
  { filePath, buffer, contentType, originalName, uploadType, videoId },
  deps = {}
) => {
  const detectedMime =
    normalizeMimeType(contentType) ||
    normalizeMimeType(mime.lookup(originalName || filePath || "") || "") ||
    "application/octet-stream";

  const validated = validateUploadMetadata({
    uploadType,
    fileName:
      originalName ||
      path.basename(
        filePath || `upload.${mime.extension(detectedMime) || "bin"}`
      ),
    fileType: detectedMime,
  });

  const env = deps.env || process.env;
  const { client, config } = deps.getR2Client
    ? deps.getR2Client(env)
    : getR2Client(env);

  const key = buildR2ObjectKey({
    uploadType: validated.uploadType,
    fileName: validated.safeFileName,
    fileType: validated.normalizedMime,
    videoId,
  });

  return {
    client,
    config,
    env,
    key,
    contentType: validated.normalizedMime,
    body: buffer || fs.createReadStream(filePath),
  };
};

const runR2Upload = async (options = {}, deps = {}, useMultipart = false) => {
  const { filePath, buffer } = options;
  let prepared = null;
  try {
    if (!isNonEmptyString(filePath) && !buffer) {
      return null;
    }

    prepared = prepareR2UploadPayload(options, deps);

    if (useMultipart) {
      const UploadImpl = deps.UploadClass || Upload;
      const multipartUpload = new UploadImpl({
        client: prepared.client,
        params: {
          Bucket: prepared.config.bucketName,
          Key: prepared.key,
          Body: prepared.body,
          ContentType: prepared.contentType,
        },
        partSize: MULTIPART_PART_SIZE_BYTES,
        leavePartsOnError: false,
      });
      await multipartUpload.done();
    } else {
      await prepared.client.send(
        new PutObjectCommand({
          Bucket: prepared.config.bucketName,
          Key: prepared.key,
          Body: prepared.body,
          ContentType: prepared.contentType,
        })
      );
    }

    const publicUrl = resolveR2PublicUrl(prepared.key, prepared.env);
    return {
      publicId: prepared.key,
      public_id: prepared.key,
      publicUrl,
      url: publicUrl,
    };
  } finally {
    if (
      prepared?.body &&
      !buffer &&
      typeof prepared.body.destroy === "function" &&
      !prepared.body.destroyed
    ) {
      await new Promise((resolve) => {
        prepared.body.once("close", resolve);
        prepared.body.once("error", resolve);
        prepared.body.destroy();
      });
    }
    await cleanupTempFile(filePath);
  }
};

/**
 * Generates a short-lived presigned R2 PUT URL after validating file metadata.
 */
export const generateUploadUrl = async (req, res, _next, deps = {}) => {
  try {
    const { fileName, fileType, fileSize, uploadType, videoId } = req.body || {};
    const validated = validateUploadMetadata({
      uploadType,
      fileName,
      fileType,
      fileSize,
    });

    const env = deps.env || process.env;
    const { client, config } = deps.getR2Client
      ? deps.getR2Client(env)
      : getR2Client(env);
    const signUrl = deps.getSignedUrl || getSignedUrl;

    const key = buildR2ObjectKey({
      uploadType: validated.uploadType,
      fileName: validated.safeFileName,
      fileType: validated.normalizedMime,
      videoId,
    });

    const command = new PutObjectCommand({
      Bucket: config.bucketName,
      Key: key,
      ContentType: validated.normalizedMime,
    });

    const signedUrl = await signUrl(client, command, {
      expiresIn: PRESIGNED_URL_TTL_SECONDS,
      signableHeaders: new Set(["content-type"]),
    });

    return res.status(200).json({
      uploadUrl: signedUrl,
      publicId: key,
      publicUrl: resolveR2PublicUrl(key, env),
    });
  } catch (error) {
    return handleR2HttpError(res, error, "Failed to generate upload URL");
  }
};

/**
 * Uploads a small file or buffer directly to R2 and guarantees local temp-file cleanup.
 */
export const uploadToR2 = (options = {}, deps = {}) =>
  runR2Upload(options, deps, false);

/**
 * Uploads large media files (e.g. >100MB videos) via R2 multipart streaming upload and cleans up local temp files.
 */
export const uploadLargeToR2 = (options = {}, deps = {}) =>
  runR2Upload(options, deps, true);

/**
 * Express handler for server-side proxy fallback uploads when direct client-to-R2 PUT fails.
 */
export const uploadFallbackHandler = async (req, res, _next, deps = {}) => {
  const file = req.file;
  const uploadType = req.body?.uploadType;

  try {
    if (!file) {
      throw new ApiError(400, "Media file is required");
    }

    const validated = validateUploadMetadata({
      uploadType,
      fileName: file.originalname,
      fileType: file.mimetype,
      fileSize: file.size,
    });

    const uploadFn = validated.rule.isLarge
      ? deps.uploadLargeToR2 || uploadLargeToR2
      : deps.uploadToR2 || uploadToR2;

    const uploaded = await uploadFn(
      {
        filePath: file.path,
        buffer: file.buffer,
        contentType: validated.normalizedMime,
        originalName: validated.safeFileName,
        uploadType: validated.uploadType,
        videoId: req.body?.videoId,
      },
      deps
    );

    if (!uploaded?.publicUrl || !uploaded?.publicId) {
      throw new ApiError(500, "Failed to upload file to R2 storage");
    }

    if (typeof res.setHeader === "function") {
      res.setHeader("X-Content-Type-Options", "nosniff");
    }

    return res.status(200).json(
      new ApiResponse(
        200,
        {
          publicId: uploaded.publicId,
          publicUrl: uploaded.publicUrl,
        },
        "File uploaded to R2 via fallback"
      )
    );
  } catch (error) {
    await cleanupTempFile(file?.path);
    return handleR2HttpError(res, error, "Failed to upload file via fallback");
  }
};

const readBodyAsBuffer = async (body) => {
  if (!body) return Buffer.alloc(0);
  if (Buffer.isBuffer(body)) return body;
  if (body instanceof Uint8Array) return Buffer.from(body);
  if (typeof body.transformToByteArray === "function") {
    const bytes = await body.transformToByteArray();
    return Buffer.from(bytes);
  }
  if (typeof body[Symbol.asyncIterator] === "function") {
    const chunks = [];
    for await (const chunk of body) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }
  return Buffer.alloc(0);
};

/**
 * Fetches a byte range (default first 4 KB) of an object from R2 as a Buffer.
 */
export const fetchR2ObjectRange = async (
  key,
  range = RAW_VIDEO_MAGIC_BYTE_RANGE,
  deps = {}
) => {
  if (!isNonEmptyString(key)) {
    throw new ApiError(400, "Object key is required");
  }

  const env = deps.env || process.env;
  const { client, config } = deps.getR2Client
    ? deps.getR2Client(env)
    : getR2Client(env);

  const response = await client.send(
    new GetObjectCommand({
      Bucket: config.bucketName,
      Key: key.trim(),
      Range: range,
    })
  );

  return readBodyAsBuffer(response?.Body);
};

/**
 * Validates that a buffer's magic bytes match video/mp4 via file-type.
 */
export const validateMp4MagicBytes = async (buffer, deps = {}) => {
  if (!buffer || buffer.length === 0) {
    throw new ApiError(400, "Uploaded file is empty or unreadable");
  }

  const detectFileType = deps.fileTypeFromBuffer || fileTypeFromBuffer;
  const detected = await detectFileType(buffer);

  if (!detected || detected.mime !== RAW_VIDEO_CONTENT_TYPE) {
    throw new ApiError(
      400,
      `Invalid MP4 file signature (detected: ${detected?.mime || "unknown"}). Only valid MP4 files are allowed.`
    );
  }

  return detected;
};

/**
 * Deletes an object from R2 by object key when R2 bucket configuration is present.
 * Treats NoSuchKey / 404 responses as idempotent success.
 */
export const deleteFromR2 = async (key, deps = {}) => {
  if (!isNonEmptyString(key)) {
    return null;
  }

  const trimmedKey = key.trim();
  const env = deps.env || process.env;
  const config = getR2Config(env);
  if (
    !config.bucketName ||
    !config.accountId ||
    !config.accessKeyId ||
    !config.secretAccessKey
  ) {
    return null;
  }

  try {
    const { client } = deps.getR2Client
      ? deps.getR2Client(env)
      : getR2Client(env);

    await client.send(
      new DeleteObjectCommand({
        Bucket: config.bucketName,
        Key: trimmedKey,
      })
    );
    return { deleted: true, notFound: false };
  } catch (error) {
    if (isMissingObjectError(error)) {
      return { deleted: false, notFound: true };
    }
    console.error("Error deleting object from R2:", error);
    return null;
  }
};

/**
 * Deletes all objects under a guarded video prefix (videos/{videoId}/) using paginated
 * ListObjectsV2Command and batched DeleteObjectsCommand (<= 1000 keys per batch).
 * Inspects DeleteObjectsCommand Errors to tolerate NoSuchKey/NotFound idempotently.
 */
export const deleteR2Prefix = async (prefix, deps = {}) => {
  if (!isNonEmptyString(prefix)) {
    throw new ApiError(400, "Valid video deletion prefix is required");
  }

  const trimmedPrefix = prefix.trim();
  if (!isValidVideoDeletionPrefix(trimmedPrefix)) {
    throw new ApiError(400, `Unsafe R2 deletion prefix rejected: ${trimmedPrefix}`);
  }

  // Re-verify through buildVideoDeletionPrefix to guarantee trailing slash and valid ObjectId
  const videoIdSegment = trimmedPrefix.slice("videos/".length, -1);
  let guardedPrefix;
  try {
    guardedPrefix = buildVideoDeletionPrefix(videoIdSegment);
  } catch {
    throw new ApiError(400, `Unsafe R2 deletion prefix rejected: ${trimmedPrefix}`);
  }

  const env = deps.env || process.env;
  const config = getR2Config(env);
  if (
    !config.bucketName ||
    !config.accountId ||
    !config.accessKeyId ||
    !config.secretAccessKey
  ) {
    return null;
  }

  const { client } = deps.getR2Client
    ? deps.getR2Client(env)
    : getR2Client(env);

  let continuationToken = undefined;
  let deletedCount = 0;
  let ignoredMissingCount = 0;

  do {
    const listed = await client.send(
      new ListObjectsV2Command({
        Bucket: config.bucketName,
        Prefix: guardedPrefix,
        ContinuationToken: continuationToken,
      })
    );

    const objects = (listed?.Contents || [])
      .filter((item) => isNonEmptyString(item?.Key) && item.Key.startsWith(guardedPrefix))
      .map((item) => ({ Key: item.Key }));

    for (let i = 0; i < objects.length; i += MAX_DELETE_BATCH_SIZE) {
      const batch = objects.slice(i, i + MAX_DELETE_BATCH_SIZE);
      const deleteResult = await client.send(
        new DeleteObjectsCommand({
          Bucket: config.bucketName,
          Delete: { Objects: batch, Quiet: false },
        })
      );

      const errors = Array.isArray(deleteResult?.Errors)
        ? deleteResult.Errors
        : [];
      const fatalErrors = [];

      for (const err of errors) {
        if (IDEMPOTENT_MISSING_CODES.has(err?.Code)) {
          ignoredMissingCount += 1;
        } else {
          fatalErrors.push(err);
        }
      }

      if (fatalErrors.length > 0) {
        const detail = fatalErrors
          .map((err) => `${err.Key || "unknown"}:${err.Code || "UnknownError"}`)
          .join(", ");
        throw new ApiError(502, `Failed to delete R2 objects under ${guardedPrefix}: ${detail}`);
      }

      deletedCount += batch.length - errors.length;
    }

    continuationToken = listed?.IsTruncated
      ? listed.NextContinuationToken
      : undefined;
  } while (continuationToken);

  return { deletedCount, ignoredMissingCount };
};
