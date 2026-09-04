// apps/backend/src/queues/emailQueue.ts
import { Queue, JobsOptions } from 'bullmq';
import { getRedisOptions } from '../config/redis.js';
import { SendEmailJobData } from '../types/index.js';
import { logger } from '../config/logger.js';

export const EMAIL_QUEUE_NAME = 'email-scheduler';
export const SEND_EMAIL_JOB_NAME = 'send-email';

export const defaultJobOptions: JobsOptions = {
  attempts: 5,
  backoff: {
    type: 'exponential',
    delay: 5000, // 5s, 10s, 20s, 40s...
  },
  removeOnComplete: {
    count: 2000,
    age: 24 * 3600, // 24 hours
  },
  removeOnFail: {
    count: 5000,
  },
};

export const emailQueue = new Queue<SendEmailJobData>(EMAIL_QUEUE_NAME, {
  connection: getRedisOptions(),
  defaultJobOptions,
});

emailQueue.on('error', (err) => {
  logger.error({ err }, 'BullMQ emailQueue error');
});

/**
 * Enqueue an individual email job with deterministic BullMQ job ID and calculated delay.
 */
export const enqueueEmailJob = async (
  jobData: SendEmailJobData,
  delayMs: number,
  rescheduleAttempt = 0
) => {
  // If rescheduled, append a reschedule counter so BullMQ accepts the delayed instance without deduplication conflict
  const jobId = rescheduleAttempt > 0
    ? `email-job-${jobData.emailJobId}-r${rescheduleAttempt}-${Date.now()}`
    : `email-job-${jobData.emailJobId}`;

  logger.info(
    {
      jobId,
      emailJobId: jobData.emailJobId,
      delayMs,
      scheduledAt: jobData.scheduledAt,
      rescheduleAttempt,
    },
    'Enqueueing BullMQ delayed email job'
  );

  return await emailQueue.add(SEND_EMAIL_JOB_NAME, jobData, {
    jobId,
    delay: Math.max(delayMs, 0),
  });
};

/**
 * High-performance batch enqueueing for 1000+ email campaigns
 */
export const enqueueEmailJobsBulk = async (
  jobs: Array<{ data: SendEmailJobData; delayMs: number }>
) => {
  const bulkPayload = jobs.map((item) => ({
    name: SEND_EMAIL_JOB_NAME,
    data: item.data,
    opts: {
      jobId: `email-job-${item.data.emailJobId}`,
      delay: Math.max(item.delayMs, 0),
      ...defaultJobOptions,
    },
  }));

  logger.info({ count: bulkPayload.length }, 'Batch enqueueing BullMQ delayed jobs via addBulk');
  return await emailQueue.addBulk(bulkPayload);
};
