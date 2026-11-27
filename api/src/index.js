import { env } from './config/env.js';
import { connectDb, disconnectDb } from './config/db.js';
import { createApp } from './app.js';
import { startCronWorker, stopCronWorker } from './services/cron.service.js';

async function main() {
  await connectDb();
  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`[api] listening on http://localhost:${env.port}`);
    // Start background job worker after server is ready
    startCronWorker();
  });

  const shutdown = async (signal) => {
    console.log(`[api] ${signal} received, shutting down`);
    stopCronWorker();
    server.close(async () => {
      await disconnectDb();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  console.error('[api] fatal startup error', err);
  process.exit(1);
});
