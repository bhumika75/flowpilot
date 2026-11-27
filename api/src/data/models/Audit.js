// Audit model — stores crawl results for each website run
import mongoose from "mongoose";

const auditSchema = new mongoose.Schema(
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
    overallScore: { type: Number, min: 0, max: 100, required: true },
    categoryScores: {
      type: Map,
      of: Number,
    },
    checks: {
      https: Boolean,
      statusCode: Number,
      responseTimeMs: Number,
      pageSizeBytes: Number,
      title: String,
      metaDescription: String,
      h1Count: Number,
      imageAltRatio: Number,
      internalLinksCount: Number,
      robotsTxt: Boolean,
      sitemapXml: Boolean,
      structuredData: Boolean,
    },
    issues: [{ type: String }],
    status: {
      type: String,
      enum: ["completed", "failed"],
      default: "completed",
    },
    error: { type: String }, // if failed, store reason
    aiSuggestions: { type: String },
    aiSource: { type: String },
    aiModel: { type: String },
  },
  { timestamps: true }
);

// Index for querying user's audit history efficiently
auditSchema.index({ userId: 1, createdAt: -1 });
auditSchema.index({ websiteId: 1, createdAt: -1 });

export const Audit = mongoose.model("Audit", auditSchema);
