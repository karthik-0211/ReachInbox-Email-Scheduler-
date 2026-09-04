// apps/backend/src/server.ts
import app from './app.js';
import { env } from './config/env.js';
import { checkDatabaseHealth, prisma } from './config/database.js';
import { checkRedisHealth, redisClient } from './config/redis.js';
import { initElasticsearchIndex, esClient } from './config/elasticsearch.js';
import { runStartupReconciliation } from './queues/startupReconciliation.js';
import { createEmailWorker } from './workers/emailWorker.js';
import { logger } from './config/logger.js';

async function startServer() {
  logger.info('🚀 Initializing ReachInbox Email Scheduler API Server...');

  // 1. Health checks
  const [dbOk, redisOk] = await Promise.all([
    checkDatabaseHealth(),
    checkRedisHealth(),
  ]);

  if (!dbOk) {
    logger.warn('PostgreSQL is not yet reachable. Ensure database is running.');
  } else {
    logger.info('✅ PostgreSQL connection established');
  }

  if (!redisOk) {
    logger.warn('Redis is not yet reachable. Ensure Redis is running.');
  } else {
    logger.info('✅ Redis connection established');
  }

  // 2. Initialize Elasticsearch index if reachable
  await initElasticsearchIndex();

  // 3. Run startup reconciliation and start embedded worker
  let embeddedWorker: ReturnType<typeof createEmailWorker> | null = null;
  if (dbOk && redisOk) {
    await runStartupReconciliation();
    embeddedWorker = createEmailWorker();
    logger.info('⚡ Embedded BullMQ Worker initialized and listening for jobs in API process');
  }

  // 4. Start HTTP listener
  const server = app.listen(env.PORT, () => {
    logger.info(`✨ ReachInbox API Server running on port ${env.PORT} (${env.NODE_ENV})`);
    logger.info(`📊 BullMQ Dashboard: http://localhost:${env.PORT}/admin/queues`);
    logger.info(`🌐 Frontend URL: ${env.FRONTEND_URL}`);
  });

  // 5. Graceful shutdown handler
  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Received shutdown signal. Gracefully closing HTTP server...');
    if (embeddedWorker) {
      await embeddedWorker.close().catch(() => {});
    }
    server.close(async () => {
      logger.info('HTTP server closed. Disconnecting clients...');
      await prisma.$disconnect();
      redisClient.disconnect();
      await esClient.close();
      logger.info('All connections terminated. Exiting cleanly.');
      process.exit(0);
    });

    setTimeout(() => {
      logger.error('Forced shutdown timeout exceeded. Terminating.');
      process.exit(1);
    }, 10000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err) => {
  logger.fatal({ err }, 'Fatal error during server startup');
  process.exit(1);
});
