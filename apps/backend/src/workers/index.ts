// apps/backend/src/workers/index.ts
import { createEmailWorker } from './emailWorker.js';
import { runStartupReconciliation } from '../queues/startupReconciliation.js';
import { checkRedisHealth } from '../config/redis.js';
import { checkDatabaseHealth, prisma } from '../config/database.js';
import { logger } from '../config/logger.js';

async function bootstrapWorker() {
  logger.info('🚀 Starting Standalone ReachInbox Worker Service...');

  const dbOk = await checkDatabaseHealth();
  const redisOk = await checkRedisHealth();

  if (!dbOk || !redisOk) {
    logger.error('Worker dependency check failed. Aborting startup.');
    process.exit(1);
  }

  // Run startup reconciliation once upon startup
  await runStartupReconciliation();

  const worker = createEmailWorker();
  logger.info('✅ Worker process is running and listening for BullMQ delayed jobs.');

  // Graceful shutdown handling
  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Received shutdown signal. Gracefully closing worker...');
    try {
      await worker.close();
      await prisma.$disconnect();
      logger.info('Worker closed cleanly.');
      process.exit(0);
    } catch (err) {
      logger.error({ err }, 'Error during worker shutdown');
      process.exit(1);
    }
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

bootstrapWorker().catch((err) => {
  logger.fatal({ err }, 'Fatal error during worker bootstrap');
  process.exit(1);
});
