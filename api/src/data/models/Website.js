// Website model — tracks websites added by users
import mongoose from "mongoose";

const websiteSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    url: {
      type: String,
      required: true,
      trim: true,
    },
    // Normalized URL (scheme + host) for validation/comparison
    normalizedUrl: { type: String, trim: true },
    title: { type: String, default: "" },
    plan: {
      type: String,
      enum: ["free", "pro", "business"],
      default: "free",
    },
    status: {
      type: String,
      enum: ["active", "paused", "disabled"],
      default: "active",
    },
    // Last audit run reference
    lastRun: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Run",
    },
  },
  { timestamps: true }
);

// Index for querying user's websites efficiently
websiteSchema.index({ userId: 1, status: 1 });

export const Website = mongoose.model("Website", websiteSchema);
