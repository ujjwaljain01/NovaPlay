import mongoose, { Schema } from "mongoose";

const playlistSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      maxLength: 100,
    },
    description: {
      type: String,
      required: true,
      maxLength: 500,
    },
    videos: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Video" }],
      default: [],
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    visibility: {
      type: String,
      enum: ["public", "private"],
      default: "private",
    },
    isSystem: {
      type: Boolean,
      default: false,
    },
    systemType: {
      type: String,
      enum: ["watch_later", null],
      default: null,
    },
  },
  { timestamps: true }
);

playlistSchema.index({ name: 1, owner: 1 }, { unique: true });
playlistSchema.index(
  { owner: 1, systemType: 1 },
  {
    unique: true,
    partialFilterExpression: { systemType: { $type: "string" } },
  }
);

playlistSchema.index({ name: "text", description: "text" });
playlistSchema.index({ createdAt: -1 });
playlistSchema.index({ owner: 1, visibility: 1, isSystem: 1, updatedAt: -1 });

export const Playlist = new mongoose.model("Playlist", playlistSchema);
