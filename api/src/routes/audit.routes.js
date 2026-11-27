// Audit routes — start crawls and retrieve audit reports
import express from "express";
import { z } from "zod";
import { crawlWebsite } from "../services/crawler.service.js";
import { Website } from "../data/models/Website.js";
import { Audit } from "../data/models/Audit.js";
import { Run } from "../data/models/Run.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();

// POST /api/audits — start a new audit crawl for a website (manual trigger)
router.post("/", requireAuth, async (req, res) => {
  try {
    const body = z.object({ websiteId: z.string() }).parse(req.body);

    const website = await Website.findOne({
      _id: body.websiteId,
      userId: req.user._id,
    });
    if (!website) {
      return res.status(404).json({ error: "Website not found" });
    }

    // Run the crawler immediately (manual trigger)
    const result = await crawlWebsite(website.url);

    if (!result.success) {
      // Record failed run
      const failedRun = await Run.create({
        websiteId: website._id,
        userId: req.user._id,
        url: website.url,
        status: "failed",
        scheduledFor: new Date(),
        startedAt: new Date(),
        completedAt: new Date(),
        retryCount: 0,
        maxRetries: 3,
        error: result.error || "Crawl failed",
      });

      return res.status(500).json({
        success: false,
        error: result.error,
        run: failedRun,
      });
    }

    // Save successful audit to DB
    const audit = await Audit.create({
      websiteId: website._id,
      userId: req.user._id,
      url: result.url,
      overallScore: result.overallScore,
      categoryScores: result.categoryScores,
      checks: result.checks,
      issues: result.issues,
      status: "completed",
      aiSuggestions: result.aiSuggestions,
      aiSource: result.aiSource,
      aiModel: result.aiModel,
    });

    // Save run record
    await Run.create({
      websiteId: website._id,
      userId: req.user._id,
      url: result.url,
      status: "completed",
      overallScore: result.overallScore,
      categoryScores: result.categoryScores,
      checks: result.checks,
      issues: result.issues,
      scheduledFor: new Date(),
      startedAt: new Date(),
      completedAt: new Date(),
      retryCount: 0,
      maxRetries: 3,
    });

    // Update website's lastRun reference
    website.lastRun = audit._id;
    await website.save();

    res.json({
      success: true,
      audit,
      message: "Audit completed",
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/audits — list audit runs for a website or user
router.get("/", requireAuth, async (req, res) => {
  try {
    const { websiteId } = req.query;

    const query = { userId: req.user._id };
    if (websiteId) {
      query.websiteId = websiteId;
    }

    const runs = await Run.find(query)
      .populate("websiteId", "url")
      .sort({ createdAt: -1 })
      .limit(100);

    res.json({ runs });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch audit runs" });
  }
});

// GET /api/audits/:id — get specific audit report
router.get("/:id", requireAuth, async (req, res) => {
  try {
    const audit = await Audit.findOne({
      _id: req.params.id,
      userId: req.user._id,
    }).populate("websiteId", "url");

    if (!audit) {
      return res.status(404).json({ error: "Audit not found" });
    }

    res.json({ audit });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch audit" });
  }
});

// GET /api/audits/run/:id — get specific run record
router.get("/run/:id", requireAuth, async (req, res) => {
  try {
    const run = await Run.findOne({
      _id: req.params.id,
      userId: req.user._id,
    }).populate("websiteId", "url");

    if (!run) {
      return res.status(404).json({ error: "Run not found" });
    }

    res.json({ run });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch run" });
  }
});

export default router;