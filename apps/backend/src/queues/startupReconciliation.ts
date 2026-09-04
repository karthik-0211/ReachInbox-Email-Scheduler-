// apps/backend/src/queues/startupReconciliation.ts
import { prisma } from '../config/database.js';
import { emailQueue, enqueueEmailJob } from './emailQueue.js';
import { calculateBullDelay } from '../utils/time.js';
import { logger } from '../config/logger.js';

/**
 * Startup Reconciliation:
 * Runs ONCE upon server/worker startup (NOT a cron job).
 * Recovers scheduled jobs from PostgreSQL that might have been interrupted by a crash or restart.
 */
export const runStartupReconciliation = async (): Promise<void> => {
  try {
    logger.info('Starting startup job reconciliation...');

    // Find all unfulfilled scheduled email jobs OR stale processing jobs (> 5 mins old) in PostgreSQL
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);

    // Reset any stale processing jobs back to scheduled
    const staleResetCount = await prisma.emailJob.updateMany({
      where: {
        status: 'processing',
        updatedAt: { lt: fiveMinutesAgo },
      },
      data: {
        status: 'scheduled',
      },
    });

    if (staleResetCount.count > 0) {
      logger.info({ staleResetCount: staleResetCount.count }, 'Recovered stale processing jobs back to scheduled status.');
    }

    const pendingJobs = await prisma.emailJob.findMany({
      where: {
        status: 'scheduled',
      },
      select: {
        id: true,
        campaignId: true,
        senderId: true,
        userId: true,
        scheduledAt: true,
        bullJobId: true,
      },
    });

    if (pendingJobs.length === 0) {
      logger.info('Reconciliation complete: No pending scheduled jobs found.');
      return;
    }

    logger.info({ pendingCount: pendingJobs.length }, 'Reconciliation found scheduled database jobs. Checking BullMQ queue...');

    let recreatedCount = 0;
    const now = new Date();

    for (const job of pendingJobs) {
      const expectedJobId = `email-job-${job.id}`;
      const existingJob = await emailQueue.getJob(expectedJobId);

      if (!existingJob) {
        // Job is missing from BullMQ (e.g. queue was flushed or crash occurred before enqueuing)
        const delayMs = calculateBullDelay(new Date(job.scheduledAt), now);
        await enqueueEmailJob(
          {
            emailJobId: job.id,
            campaignId: job.campaignId,
            senderId: job.senderId,
            userId: job.userId,
            scheduledAt: job.scheduledAt.toISOString(),
          },
          delayMs
        );
        recreatedCount++;
      }
    }

    logger.info(
      { pendingCount: pendingJobs.length, recreatedCount },
      'Startup job reconciliation finished successfully'
    );
  } catch (err) {
    logger.error({ err }, 'Error during startup job reconciliation');
  }
};
