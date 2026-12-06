import fs from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

const isNonEmptyString = (value) =>
  typeof value === "string" && value.trim() !== "";

/**
 * Reads worker R2 configuration lazily from environment variables.
 */
export const getWorkerR2Config = (env = process.env) => {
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
 * Validates that all required worker R2 environment variables are present.
 */
export const ensureWorkerR2Config = (env = process.env) => {
  const config = getWorkerR2Config(env);
  const missing = [];

  if (!config.accountId) missing.push("R2_ACCOUNT_ID");
  if (!config.accessKeyId) missing.push("R2_ACCESS_KEY_ID");
  if (!config.secretAccessKey) missing.push("R2_SECRET_ACCESS_KEY");
  if (!config.bucketName) missing.push("R2_BUCKET_NAME");
  if (!config.publicUrl) missing.push("R2_PUBLIC_URL");

  if (missing.length > 0) {
    throw new Error(
      `Cloudflare R2 worker configuration is missing: ${missing.join(", ")}`
    );
  }

  return config;
};

/**
 * Creates an AWS SDK v3 S3Client configured for Cloudflare R2.
 */
export const createR2Client = (env = process.env) => {
  const config = ensureWorkerR2Config(env);
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
    requestChecksumCalculation: "WHEN_REQUIRED",
  });

  return { client, config };
};

const toNodeReadable = (body) => {
  if (!body) return null;
  if (typeof body.pipe === "function") {
    return body;
  }
  if (typeof Readable.fromWeb === "function") {
    return Readable.fromWeb(body);
  }
  return Readable.from(body);
};

/**
 * Streams a raw video object from R2_BUCKET_NAME directly to disk without buffering in memory.
 */
export const downloadRawVideo = async ({
  client,
  bucket,
  r2Key,
  destPath,
} = {}) => {
  if (!client || typeof client.send !== "function") {
    throw new Error("S3Client instance is required for downloadRawVideo");
  }
  if (!isNonEmptyString(bucket)) {
    throw new Error("Source R2 bucket is required for downloadRawVideo");
  }
  if (!isNonEmptyString(r2Key)) {
    throw new Error("r2Key is required for downloadRawVideo");
  }
  if (!isNonEmptyString(destPath)) {
    throw new Error("destPath is required for downloadRawVideo");
  }

  const response = await client.send(
    new GetObjectCommand({
      Bucket: bucket.trim(),
      Key: r2Key.trim(),
    })
  );

  const sourceStream = toNodeReadable(response?.Body);
  if (!sourceStream) {
    throw new Error(`Empty response body when downloading ${r2Key}`);
  }

  await pipeline(sourceStream, fs.createWriteStream(destPath));
  return destPath;
};

/**
 * Deletes the previous raw video object from R2_BUCKET_NAME after transcoding and HLS upload succeed.
 */
export const deleteRawVideo = async ({ client, bucket, r2Key } = {}) => {
  if (!client || typeof client.send !== "function") {
    throw new Error("S3Client instance is required for deleteRawVideo");
  }
  if (!isNonEmptyString(bucket)) {
    throw new Error("R2 bucket is required for deleteRawVideo");
  }
  if (!isNonEmptyString(r2Key)) {
    throw new Error("r2Key is required for deleteRawVideo");
  }

  await client.send(
    new DeleteObjectCommand({
      Bucket: bucket.trim(),
      Key: r2Key.trim(),
    })
  );

  return r2Key.trim();
};
