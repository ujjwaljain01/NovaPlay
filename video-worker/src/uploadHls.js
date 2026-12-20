import fs from "node:fs";
import path from "node:path";
import pLimit from "p-limit";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import {
  buildHlsManifestKey,
  buildHlsPrefix,
  resolvePublicAssetUrl,
} from "./r2Keys.js";

const UPLOAD_CONCURRENCY = 10;

const HLS_METADATA_BY_EXT = {
  ".m3u8": {
    contentType: "application/vnd.apple.mpegurl",
    cacheControl: "public, max-age=60",
  },
  ".m4s": {
    contentType: "video/iso.segment",
    cacheControl: "public, max-age=31536000, immutable",
  },
  ".mp4": {
    contentType: "video/mp4",
    cacheControl: "public, max-age=31536000, immutable",
  },
};

export const getHlsObjectMetadata = (fileName) => {
  const ext = path.extname(fileName || "").toLowerCase();
  if (ext === ".mp4" && !path.basename(fileName).startsWith("init_")) {
    return null;
  }
  return HLS_METADATA_BY_EXT[ext] || null;
};

/**
 * Uploads all generated flat HLS playlists, init files, and fMP4 segments to R2_BUCKET_NAME
 * under videos/{videoId}/hls/.
 */
export const uploadHlsDirectory = async ({
  client,
  bucket,
  publicUrl,
  publicBaseUrl,
  videoId,
  hlsDir,
} = {}) => {
  const resolvedBaseUrl = publicUrl || publicBaseUrl || "";
  if (!client || typeof client.send !== "function") {
    throw new Error("S3Client instance is required for uploadHlsDirectory");
  }
  if (!bucket || !videoId || !hlsDir) {
    throw new Error(
      "bucket, videoId, and hlsDir are required for uploadHlsDirectory"
    );
  }

  const keyPrefix = buildHlsPrefix(videoId);
  const hlsManifestKey = buildHlsManifestKey(videoId);

  const entries = await fs.promises.readdir(hlsDir, { withFileTypes: true });
  const uploadTargets = entries
    .filter((entry) => entry.isFile())
    .map((entry) => ({
      fileName: entry.name,
      filePath: path.join(hlsDir, entry.name),
      metadata: getHlsObjectMetadata(entry.name),
    }))
    .filter((item) => item.metadata !== null);

  if (!uploadTargets.some((item) => item.fileName === "master.m3u8")) {
    throw new Error(`Missing master.m3u8 in HLS output directory: ${hlsDir}`);
  }

  const limit = pLimit(UPLOAD_CONCURRENCY);

  const uploadedKeys = await Promise.all(
    uploadTargets.map((item) =>
      limit(async () => {
        const key = `${keyPrefix}/${item.fileName}`;
        const body = await fs.promises.readFile(item.filePath);

        await client.send(
          new PutObjectCommand({
            Bucket: bucket.trim(),
            Key: key,
            Body: body,
            ContentType: item.metadata.contentType,
            CacheControl: item.metadata.cacheControl,
          })
        );

        return key;
      })
    )
  );

  const normalizedBase =
    typeof resolvedBaseUrl === "string" && resolvedBaseUrl.trim()
      ? resolvedBaseUrl.trim().replace(/\/+$/, "")
      : "";
  const hlsUrl = normalizedBase
    ? resolvePublicAssetUrl(hlsManifestKey, { R2_PUBLIC_URL: normalizedBase })
    : null;

  return {
    hlsManifestKey,
    uploadedKeys,
    ...(hlsUrl ? { hlsUrl } : {}),
  };
};
