// Admin routes — only accessible by admin role
import express from "express";
import { z } from "zod";
import { User } from "../data/models/User.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = express.Router();

// GET /api/admin/users — list all users (admin only)
router.get("/users", requireAuth, requireRole("admin"), async (_req, res) => {
  try {
    const users = await User.find()
      .select("email name role plan isActive createdAt")
      .sort({ createdAt: -1 })
      .limit(200);
    res.json({ users });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch users" });
  }
});

// PATCH /api/admin/users/:id/disable — disable an account (admin only)
router.patch("/users/:id/disable", requireAuth, requireRole("admin"), async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isActive: false, refreshTokens: [] },
      { new: true }
    ).select("email name role plan isActive");
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    res.json({ user });
  } catch (error) {
    res.status(500).json({ error: "Failed to disable user" });
  }
});

export default router;