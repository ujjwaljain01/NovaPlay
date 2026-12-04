import mongoose, { Schema } from "mongoose";

const channelDailyMetricSchema = new Schema(
  {
    owner: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    date: {
      type: Date,
      required: true,
    },
    views: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

channelDailyMetricSchema.index({ owner: 1, date: 1 }, { unique: true });

export const ChannelDailyMetric =
  mongoose.models.ChannelDailyMetric ||
  mongoose.model("ChannelDailyMetric", channelDailyMetricSchema);
