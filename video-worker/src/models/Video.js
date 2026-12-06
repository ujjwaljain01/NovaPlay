import mongoose, { Schema } from "mongoose";

const videoSchema = new Schema(
  {
    status: {
      type: String,
      enum: ["uploading", "queued", "processing", "ready", "failed"],
      index: true,
    },
    hlsUrl: {
      type: String,
    },
    rawR2Key: {
      type: String,
    },
    errorMessage: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
    strict: false,
  }
);

export const Video =
  mongoose.models.Video || mongoose.model("Video", videoSchema, "videos");
