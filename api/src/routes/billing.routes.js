// Billing routes — mock payment simulation
// All endpoints simulate Stripe-like behavior without requiring Stripe account

import express from "express";
import { z } from "zod";
import {
  setPlan,
  simulateWebhookEvent,
  getUserPlan,
  PLANS,
} from "../services/billing.service.js";
import { requireAuth } from "../middleware/auth.js";
import { User } from "../data/models/User.js";
import { Website } from "../data/models/Website.js";

const router = express.Router();

// GET /api/billing/pricing — returns 3 plan options (no auth required)
router.get("/pricing", (req, res) => {
  res.json({
    success: true,
    plans: PLANS,
    currentPlan: req.user ? getUserPlan(req.user.role) : getUserPlan("free"),
  });
});

// POST /api/billing/checkout — simulate payment (requires auth)
router.post("/checkout", requireAuth, async (req, res) => {
  const body = z.object({ planName: z.string() }).parse(req.body);
  try {
    // Normalize to lowercase (frontend sends "Free", "Pro", "Business")
    const planName = body.planName.toLowerCase();
    const result = setPlan(req.user._id, planName);

    // Save plan to user document in DB
    await User.findByIdAndUpdate(req.user._id, { plan: planName });

    // Handle downgrade: if downgrading to Free, pause all but 1 website
    if (planName === "free") {
      const websites = await Website.find({
        userId: req.user._id,
        status: "active",
      }).sort({ createdAt: 1 }); // Keep oldest website active

      if (websites.length > 1) {
        // Pause all but the first website
        const websitesToPause = websites.slice(1);
        await Website.updateMany(
          { _id: { $in: websitesToPause.map((w) => w._id) } },
          { status: "paused" }
        );
      }
    }

    res.json({
      success: result.success,
      plan: result.plan,
      message: result.message,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
});

// POST /api/billing/webhook — simulate Stripe webhook
router.post("/webhook", (req, res) => {
  const eventType = req.body.type || req.body.event;
  const data = req.body.data || {};

  try {
    const result = simulateWebhookEvent(eventType, data);
    res.json({
      success: result.success,
      event: result.event,
      message: result.message,
      plan: result.plan,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
});

export default router;