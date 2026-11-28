// One-time fix: drop the stale 'username_1' unique index from users collection.
// Run with: MONGO_URL="<atlas-url>" node scripts/drop-username-index.mjs
import mongoose from 'mongoose';

const url = process.env.MONGO_URL;
if (!url) throw new Error('Set MONGO_URL environment variable');

await mongoose.connect(url);
const db = mongoose.connection.db;
const dbName = db.databaseName;
console.log(`Connected to database: ${dbName}`);

const indexes = await db.collection('users').indexes();
console.log('Current indexes:', indexes.map((i) => ({ name: i.name, unique: i.unique, key: i.key })));

const stale = indexes.find((i) => i.name === 'username_1');
if (stale) {
  await db.collection('users').dropIndex('username_1');
  console.log('Dropped stale index: username_1');
} else {
  console.log('No stale username_1 index found');
}

console.log('Remaining indexes:', (await db.collection('users').indexes()).map((i) => i.name));
await mongoose.disconnect();