// One-time data migration: normalize invalid plan values in existing users
// Run with: node scripts/fix-plans.mjs
import mongoose from 'mongoose';

const MONGO_URL = process.env.MONGO_URL || 'mongodb://127.0.0.1:27017/flowpilot';

async function main() {
  await mongoose.connect(MONGO_URL);

  const collection = mongoose.connection.db.collection('users');

  // Normalize any non-lowercase plan values to lowercase
  const users = await collection.find({}).toArray();
  let fixed = 0;

  for (const user of users) {
    if (user.plan && typeof user.plan === 'string') {
      const normalized = user.plan.toLowerCase();
      const valid = ['free', 'pro', 'business'];
      const finalPlan = valid.includes(normalized) ? normalized : 'free';

      if (user.plan !== finalPlan) {
        await collection.updateOne(
          { _id: user._id },
          { $set: { plan: finalPlan } }
        );
        console.log(`Fixed user ${user.email}: "${user.plan}" → "${finalPlan}"`);
        fixed++;
      }
    }
  }

  console.log(`\nTotal users: ${users.length}, fixed: ${fixed}`);
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
