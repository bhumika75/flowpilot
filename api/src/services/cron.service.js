// Background job worker — runs website audits on schedule using node-cron
import cron from "node-cron";
import { Run } from "../data/models/Run.js";
import { Website } from "../data/models/Website.js";
import { Audit } from "../data/models/Audit.js";
import { crawlWebsite } from "../services/crawler.service.js";

// Plan schedule intervals (cron expressions)
const PLAN_SCHEDULES = {
  free: "0 2 * * *",      // Daily at 2:00 AM
  pro: "0 * * * *",       // Hourly at :00
  business: "*/15 * * * *", // Every 15 minutes
};

let cronTask = null;

/**
 * Start the cron worker
 * Registers all due websites based on their plan schedule
 */
export function startCronWorker() {
  if (cronTask) {
    console.log("[cron] Worker already running");
    return;
  }

  console.log("[cron] Starting background job worker");

  // Run every minute to check for due audits
  cronTask = cron.schedule("*/1 * * * *", async () => {
    await processDueAudits();
  });

  console.log("[cron] Worker started - checking every minute");
}

/**
 * Stop the cron worker
 */
export function stopCronWorker() {
  if (cronTask) {
    cronTask.stop();
    cronTask = null;
    console.log("[cron] Worker stopped");
  }
}

/**
 * Get the cron expression for a plan
 */
function getPlanSchedule(plan) {
  return PLAN_SCHEDULES[plan] || PLAN_SCHEDULES.free;
}

/**
 * Get the next scheduled time for a plan
 */
function getNextScheduledTime(plan) {
  const now = new Date();
  const schedule = getPlanSchedule(plan);

  if (plan === "free") {
    // Daily at 2 AM
    const next = new Date(now);
    next.setHours(2, 0, 0, 0);
    if (next <= now) next.setDate(next.getDate() + 1);
    return next;
  }

  if (plan === "pro") {
    // Hourly at :00
    const next = new Date(now);
    next.setMinutes(next.getMinutes() + (60 - next.getMinutes()), 0, 0);
    if (next <= now) next.setHours(next.getHours() + 1);
    return next;
  }

  if (plan === "business") {
    // Every 15 minutes
    const next = new Date(now);
    const minutes = Math.ceil((next.getMinutes() + 1) / 15) * 15;
    next.setMinutes(minutes, 0, 0);
    if (next <= now) next.setMinutes(next.getMinutes() + 15);
    return next;
  }

  return new Date(now.getTime() + 24 * 60 * 60 * 1000);
}

/**
 * Process all due audits
 */
async function processDueAudits() {
  const now = new Date();

  // Find websites that are active and have audits due
  const websites = await Website.find({
    status: "active",
  }).populate("userId");

  for (const website of websites) {
    try {
      await processWebsiteAudit(website, now);
    } catch (err) {
      console.error(`[cron] Error processing website ${website._id}:`, err.message);
    }
  }
}

/**
 * Process audit for a single website
 */
async function processWebsiteAudit(website, now) {
  const plan = website.plan || "free";
  const nextScheduled = getNextScheduledTime(plan);

  // Check if it's time to run (within 1 minute window)
  const timeDiff = Math.abs(nextScheduled.getTime() - now.getTime());
  if (timeDiff > 60 * 1000) {
    return; // Not due yet
  }

  // Check idempotency: has a run already been created for this scheduled time?
  const existingRun = await Run.findOne({
    websiteId: website._id,
    scheduledFor: nextScheduled,
  });
  if (existingRun) {
    return; // Already processed this schedule
  }

  // Create a pending run record
  const run = await Run.create({
    websiteId: website._id,
    userId: website.userId,
    url: website.url,
    status: "pending",
    scheduledFor: nextScheduled,
    retryCount: 0,
    maxRetries: 3,
  });

  console.log(`[cron] Starting audit for ${website.url} (scheduled: ${nextScheduled})`);

  try {
    // Run the crawler
    const result = await crawlWebsite(website.url);

    if (!result.success) {
      // Mark run as failed
      run.status = "failed";
      run.error = result.error || "Crawl failed";
      run.completedAt = new Date();
      await run.save();

      // Retry logic
      if (run.retryCount < run.maxRetries) {
        run.retryCount += 1;
        run.status = "pending";
        run.completedAt = undefined;
        await run.save();
        console.log(`[cron] Retry ${run.retryCount}/3 for ${website.url}`);
      } else {
        console.log(`[cron] Failed after 3 retries: ${website.url}`);
      }
      return;
    }

    // Save successful audit
    const audit = await Audit.create({
      websiteId: website._id,
      userId: website.userId,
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

    // Update run record
    run.status = "completed";
    run.overallScore = result.overallScore;
    run.categoryScores = result.categoryScores;
    run.checks = result.checks;
    run.issues = result.issues;
    run.aiSuggestions = result.aiSuggestions;
    run.aiSource = result.aiSource;
    run.aiModel = result.aiModel;
    run.startedAt = new Date(run.createdAt);
    run.completedAt = new Date();
    await run.save();

    // Update website's lastRun reference
    website.lastRun = audit._id;
    await website.save();

    console.log(`[cron] Audit completed for ${website.url} - Score: ${result.overallScore}`);
  } catch (err) {
    console.error(`[cron] Unexpected error for ${website.url}:`, err.message);
    run.status = "failed";
    run.error = err.message;
    run.completedAt = new Date();
    await run.save();
  }
}

/**
 * Get run history for a website
 */
export async function getRunHistory(websiteId, limit = 50) {
  return Run.find({ websiteId })
    .sort({ createdAt: -1 })
    .limit(limit);
}

/**
 * Get run history for a user
 */
export async function getUserRunHistory(userId, limit = 50) {
  return Run.find({ userId })
    .populate("websiteId", "url")
    .sort({ createdAt: -1 })
    .limit(limit);
}

export { PLAN_SCHEDULES };
