// Mock billing service — simulates Stripe-like payment processing
// No real Stripe account needed — PDF explicitly permits mock billing

const PLANS = {
  free: {
    name: "Free",
    websites: 1,
    schedule: "daily",
    ai: false,
    price: "Free",
  },
  pro: {
    name: "Pro",
    websites: 10,
    schedule: "hourly",
    ai: true,
    price: "$19/mo",
  },
  business: {
    name: "Business",
    websites: -1, // unlimited
    schedule: "every 15 min",
    ai: true,
    price: "$99/mo",
  },
};

const scheduleRank = {
  daily: 1,
  hourly: 2,
  "every 15 min": 3,
};

/**
 * Get plan configuration by plan name (case-insensitive)
 */
export function getUserPlan(userPlan) {
  return PLANS[userPlan.toLowerCase()] || PLANS.free;
}

/**
 * Validate if user can set a given schedule based on their plan
 */
export function canSetSchedule(userPlan, schedule) {
  const plan = getUserPlan(userPlan);
  if (plan.websites === -1) return true; // unlimited/business

  return (scheduleRank[schedule] || 0) <= scheduleRank[plan.schedule];
}

/**
 * Simulate setting a plan for a user
 * In real app: update user.document.plan = planName
 */
export function setPlan(userId, planName) {
  const plan = PLANS[planName.toLowerCase()];
  if (!plan) throw new Error(`Invalid plan: ${planName}`);

  return {
    success: true,
    plan,
    message: `Plan set to ${plan.name}`,
  };
}

/**
 * Simulate webhook event handling
 * In real app: Stripe webhook verifies signature, then update DB
 */
export function simulateWebhookEvent(eventType, data) {
  const { planName } = data || {};

  switch (eventType) {
    case "payment_successful":
    case "payment_completed":
      return {
        success: true,
        event: eventType,
        message: `Payment successful for plan: ${planName}`,
        plan: getUserPlan(planName),
      };

    case "payment_failed":
      return {
        success: true,
        event: eventType,
        message: `Payment failed — no action taken`,
        plan: PLANS.free,
      };

    case "plan_changed":
    case "subscription_updated":
      return {
        success: true,
        event: eventType,
        message: `Plan changed to: ${planName}`,
        plan: getUserPlan(planName),
      };

    case "subscription_cancelled":
      return {
        success: true,
        event: eventType,
        message: `Subscription cancelled`,
        plan: { ...PLANS.free, websites: 0 },
      };

    default:
      return {
        success: false,
        event: eventType,
        message: `Unknown webhook event: ${eventType}`,
      };
  }
}

export { PLANS };