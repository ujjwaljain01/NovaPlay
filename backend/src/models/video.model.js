import mongoose, { Schema } from "mongoose";
import mongooseAggregatePaginate from "mongoose-aggregate-paginate-v2";
import { extractHashtags } from "../utils/hashtags.js";
import {
  isValidHlsManifestKey,
  isValidRawVideoKey,
  isValidThumbnailKey,
} from "../utils/r2Keys.js";

const getDocumentVideoId = (ctx) => {
  if (ctx instanceof mongoose.Query) {
    return ctx.getQuery?.()?._id || null;
  }
  return ctx?._id || null;
};

const thumbnailKeyValidator = {
  validator: (value) => value === null || value === undefined || value === "" || isValidThumbnailKey(value),
  message:
    "thumbnailKey must be null or a relative R2 key under videos/thumbnails/ without URLs, duplicate slashes, or traversal",
};

const rawVideoKeyValidator = {
  validator: function (value) {
    if (typeof value !== "string" || !value.trim()) return false;
    return isValidRawVideoKey(value, getDocumentVideoId(this));
  },
  message:
    "source.s3Key must be a relative R2 key under videos/{videoId}/raw/ without URLs, duplicate slashes, or traversal",
};

const hlsManifestKeyValidator = {
  validator: function (value) {
    if (value === null || value === undefined || value === "") return true;
    return isValidHlsManifestKey(value, getDocumentVideoId(this));
  },
  message:
    "playback.hlsManifestKey must be null or videos/{videoId}/hls/master.m3u8 without URLs, duplicate slashes, or traversal",
};

const isReady = function () {
  const doc =
    this instanceof mongoose.Query
      ? this.getUpdate()?.$set || this.getUpdate()
      : this;
  return doc?.status === "READY";
};

const videoSchema = new Schema(
  {
    owner: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: isReady,
      trim: true,
    },
    description: {
      type: String,
      required: isReady,
      trim: true,
    },
    thumbnailKey: {
      type: String,
      default: null,
      trim: true,
      validate: thumbnailKeyValidator,
    },
    views: {
      type: Number,
      default: 0,
      min: 0,
    },
    isPublished: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ["UPLOADING", "QUEUED", "PROCESSING", "READY", "FAILED"],
      default: "UPLOADING",
      index: true,
    },
    source: {
      s3Key: {
        type: String,
        required: true,
        trim: true,
        validate: rawVideoKeyValidator,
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
        required: isReady,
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
        required: isReady,
        validate: hlsManifestKeyValidator,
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

videoSchema.pre("save", function () {
  if (
    this.isNew ||
    this.isModified("title") ||
    this.isModified("description")
  ) {
    this.hashtags = extractHashtags(this.title || "", this.description || "");
  }
});

videoSchema.index({ title: "text", description: "text" });
videoSchema.index({ status: 1, isPublished: 1, createdAt: -1 });
videoSchema.index({ hashtags: 1, status: 1, isPublished: 1, createdAt: -1 });

videoSchema.plugin(mongooseAggregatePaginate);

export const Video =
  mongoose.models.Video || mongoose.model("Video", videoSchema);
