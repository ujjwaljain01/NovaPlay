import mongoose, { Schema } from "mongoose";

const videoSchema = new Schema(
  {
    status: {
      type: String,
      enum: ["UPLOADING", "QUEUED", "PROCESSING", "READY", "FAILED"],
      index: true,
    },
    thumbnailKey: {
      type: String,
      default: null,
      trim: true,
    },
    source: {
      s3Key: { type: String, trim: true },
      mimeType: { type: String, trim: true },
      sizeBytes: { type: Number, min: 0 },
      durationSec: { type: Number, min: 0 },
      width: { type: Number, min: 0 },
      height: { type: Number, min: 0 },
      isWebPlayable: { type: Boolean, default: false },
    },
    playback: {
      hlsManifestKey: { type: String, default: null, trim: true },
      availableResolutions: { type: [Number], default: [] },
      packaging: { type: String, enum: ["CMAF"], default: "CMAF" },
    },
    processing: {
      jobId: { type: String, default: null },
      progress: { type: Number, min: 0, max: 100, default: 0 },
      error: { type: String, default: null },
      startedAt: { type: Date, default: null },
      completedAt: { type: Date, default: null },
    },
  },
  {
    timestamps: true,
    strict: false,
  }
);

export const Video =
  mongoose.models.Video || mongoose.model("Video", videoSchema, "videos");
