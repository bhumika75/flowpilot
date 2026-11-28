import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDb() {
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.mongoUrl);
  console.log(`[db] connected → ${env.mongoUrl}`);

  // One-time migration: remove stale 'username_1' unique index left over from
  // an older schema. Our User model has no username field, so every user has
  // username: null and the unique index blocks all new signups.
  try {
    const indexes = await mongoose.connection.db.collection('users').indexes();
    if (indexes.some((i) => i.name === 'username_1')) {
      await mongoose.connection.db.collection('users').dropIndex('username_1');
      console.log('[db] dropped stale index: username_1');
    }
  } catch (err) {
    console.warn('[db] index cleanup skipped:', err.message);
  }

  // Make a designated account admin on boot (for production admin access).
  if (env.adminEmail) {
    try {
      const result = await mongoose.connection.db.collection('users').updateOne(
        { email: env.adminEmail },
        { $set: { role: 'admin' } }
      );
      console.log(`[db] admin role set for ${env.adminEmail}: matched=${result.matchedCount}`);
    } catch (err) {
      console.warn('[db] admin setup skipped:', err.message);
    }
  }
}

export async function disconnectDb() {
  await mongoose.disconnect();
}
