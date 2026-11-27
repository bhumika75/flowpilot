// Run model — tracks each audit execution (run history)
import mongoose from "mongoose";

const runSchema = new mongoose.Schema(
  {
    websiteId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Website",
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    url: { type: String, required: true },
    status: {
      type: String,
      enum: ["pending", "completed", "failed"],
      default: "pending",
      index: true,
    },
    overallScore: { type: Number, min: 0, max: 100 },
    categoryScores: { type: Map, of: Number },
    checks: { type: Object },
    issues: [{ type: String }],
    error: { type: String }, // if failed, store reason
    scheduledFor: { type: Date, required: true }, // when this run was scheduled
    startedAt: { type: Date },
    completedAt: { type: Date },
    retryCount: { type: Number, default: 0 },
    maxRetries: { type: Number, default: 3 },
    aiSuggestions: { type: String },
    aiSource: { type: String },
    aiModel: { type: String },
  },
  { timestamps: true }
);

// Unique index: one run per website per scheduled time (idempotency)
runSchema.index(
  { websiteId: 1, scheduledFor: 1 },
  { unique: true }
);

// Index for querying pending runs (cron worker queries this)
runSchema.index({ status: 1, scheduledFor: 1 });

// Index for run history queries
runSchema.index({ userId: 1, createdAt: -1 });

export const Run = mongoose.model("Run", runSchema);
