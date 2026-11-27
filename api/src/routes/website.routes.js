// Website routes — add, list, get, update, delete websites
import express from "express";
import { z } from "zod";
import { Website } from "../data/models/Website.js";
import { validateWebsiteUrl } from "../services/website.service.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();

// GET /api/websites — list user's websites
router.get("/", requireAuth, async (req, res) => {
  try {
    const websites = await Website.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(200);
    res.json({ websites });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch websites" });
  }
});

// POST /api/websites — add a new website (with validation)
router.post("/", requireAuth, async (req, res) => {
  try {
    const body = z
      .object({
        url: z.string().url("Invalid URL format"),
      })
      .parse(req.body);

    const { url } = body;

    // Validate the website URL (format + DNS + live request)
    const validation = await validateWebsiteUrl(url);
    if (!validation.valid) {
      return res.status(400).json({
        error: validation.error,
      });
    }

    // Check if user already has this website
    const existing = await Website.findOne({
      userId: req.user._id,
      normalizedUrl: validation.normalizedUrl,
    });
    if (existing) {
      return res.status(409).json({
        error: "You have already added this website",
      });
    }

    // Check plan limits (Free = 1 website max)
    const planLimits = {
      free: 1,
      pro: 10,
      business: -1, // unlimited
    };
    const userPlan = req.user.plan || "free";
    const maxWebsites = planLimits[userPlan] || 1;

    if (maxWebsites !== -1) {
      const count = await Website.countDocuments({
        userId: req.user._id,
        status: { $ne: "disabled" },
      });
      if (count >= maxWebsites) {
        return res.status(403).json({
          error: `Your ${userPlan} plan allows max ${maxWebsites} website(s)`,
        });
      }
    }

    const website = await Website.create({
      userId: req.user._id,
      url: validation.url,
      normalizedUrl: validation.normalizedUrl,
      plan: userPlan,
      status: "active",
    });

    res.status(201).json({
      website,
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// GET /api/websites/:id — get website detail
router.get("/:id", requireAuth, async (req, res) => {
  try {
    const website = await Website.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });
    if (!website) {
      return res.status(404).json({ error: "Website not found" });
    }
    res.json({ website });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch website" });
  }
});

// PUT /api/websites/:id — update website (pause/resume)
router.put("/:id", requireAuth, async (req, res) => {
  try {
    const body = z
      .object({
        status: z.enum(["active", "paused"]),
      })
      .parse(req.body);

    const website = await Website.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { status: body.status },
      { new: true }
    );
    if (!website) {
      return res.status(404).json({ error: "Website not found" });
    }
    res.json({ website });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// DELETE /api/websites/:id — delete website
router.delete("/:id", requireAuth, async (req, res) => {
  try {
    const website = await Website.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });
    if (!website) {
      return res.status(404).json({ error: "Website not found" });
    }
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: "Failed to delete website" });
  }
});

export default router;