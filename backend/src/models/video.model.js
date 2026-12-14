import mongoose, { Schema } from "mongoose";
import mongooseAggregatePaginate from "mongoose-aggregate-paginate-v2";
import { extractHashtags } from "../utils/hashtags.js";

const isRelativeKey = (value) =>
  !value || (typeof value === "string" && !/^https?:\/\//i.test(value.trim()));

const relativeKeyValidator = {
  validator: isRelativeKey,
  message: "Storage key must be a relative R2 key, not a full URL",
};

const isRequiredForLegacyOrReady = function () {
  return !this.status || this.status === "READY";
};

const isVideoFileRequired = function () {
  if (!this.status) return true;
  if (this.status !== "READY") return false;
  return !this.playback?.hlsManifestKey && !this.source?.s3Key;
};

const isThumbnailRequired = function () {
  if (!this.status) return true;
  if (this.status !== "READY") return false;
  return !this.playback?.thumbnailKey;
};

const isDurationRequired = function () {
  if (!this.status) return true;
  if (this.status !== "READY") return false;
  return !Number.isFinite(this.source?.durationSec);
};

const videoSchema = new Schema(
  {
    videoFile: {
      type: String,
      required: isVideoFileRequired,
      index: true,
    },
    videoPublicId: {
      type: String,
    },
    thumbnail: {
      type: String,
      required: isThumbnailRequired,
    },
    thumbnailPublicId: {
      type: String,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    title: {
      type: String,
      required: isRequiredForLegacyOrReady,
    },

    description: {
      type: String,
      required: isRequiredForLegacyOrReady,
    },
    duration: {
      type: Number,
      required: isDurationRequired,
    },
    views: {
      type: Number,
      default: 0,
    },
    isPublished: {
      type: Boolean,
      default: true,
    },
    status: {
      type: String,
      enum: ["UPLOADING", "PROCESSING", "READY", "FAILED"],
      index: true,
    },
    source: {
      s3Key: {
        type: String,
        trim: true,
        validate: relativeKeyValidator,
      },
      mimeType: {
        type: String,
        trim: true,
      },
      sizeBytes: {
        type: Number,
        min: 0,
      },
      durationSec: {
        type: Number,
        min: 0,
      },
      width: {
        type: Number,
        min: 0,
      },
      height: {
        type: Number,
        min: 0,
      },
      isWebPlayable: {
        type: Boolean,
        default: false,
      },
    },
    playback: {
      hlsManifestKey: {
        type: String,
        default: null,
        trim: true,
        validate: relativeKeyValidator,
      },
      thumbnailKey: {
        type: String,
        trim: true,
        validate: relativeKeyValidator,
      },
      availableResolutions: {
        type: [Number],
        default: [],
      },
      packaging: {
        type: String,
        enum: ["CMAF"],
        default: "CMAF",
      },
    },
    processing: {
      jobId: {
        type: String,
        default: null,
      },
      progress: {
        type: Number,
        min: 0,
        max: 100,
        default: 0,
      },
      error: {
        type: String,
        default: null,
      },
      startedAt: {
        type: Date,
        default: null,
      },
      completedAt: {
        type: Date,
        default: null,
      },
    },
    hashtags: [
      {
        type: String,
        lowercase: true,
        trim: true,
      },
    ],
  },
  { timestamps: true }
);

videoSchema.pre("save", async function () {
  if (
    this.isNew ||
    this.isModified("title") ||
    this.isModified("description")
  ) {
    this.hashtags = extractHashtags(this.title, this.description);
  }
});

videoSchema.index({ title: "text", description: "text" });
videoSchema.index({ isPublished: 1, createdAt: -1 });
videoSchema.index({ hashtags: 1, isPublished: 1, createdAt: -1 });

videoSchema.plugin(mongooseAggregatePaginate);

export const Video =
  mongoose.models.Video || mongoose.model("Video", videoSchema);
