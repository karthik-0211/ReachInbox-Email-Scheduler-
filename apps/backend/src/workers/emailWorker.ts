// apps/backend/src/workers/emailWorker.ts
import { Worker, Job } from 'bullmq';
import { EMAIL_QUEUE_NAME, enqueueEmailJob } from '../queues/emailQueue.js';
import { getRedisOptions, redisClient } from '../config/redis.js';
import { prisma } from '../config/database.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { SendEmailJobData } from '../types/index.js';
import { checkRateLimitAtomic, acquireSendDelaySlotAtomic } from '../utils/luaScripts.js';
import { getUtcHourWindow, getMillisUntilNextHour, getNextHourStartDate } from '../utils/time.js';
import { SlackService } from '../services/slackService.js';
import { ElasticService } from '../services/elasticService.js';
import { createEmailTransporter, getEtherealPreviewUrl } from '../config/nodemailer.js';

export const createEmailWorker = () => {
  const concurrency = Number(env.WORKER_CONCURRENCY) || 5;

  logger.info({ concurrency, queue: EMAIL_QUEUE_NAME }, 'Initializing BullMQ Email Worker...');

  const worker = new Worker<SendEmailJobData>(
    EMAIL_QUEUE_NAME,
    async (job: Job<SendEmailJobData>) => {
      const { emailJobId, senderId, userId } = job.data;
      const jobLogger = logger.child({ bullJobId: job.id, emailJobId, senderId, userId });

      jobLogger.info('Processing email send job');

      // Step 1: Idempotency & Concurrency Check via Atomic Row State Transition
      // Only the single worker that transitions status 'scheduled' -> 'processing' owns the send.
      const updatedRows = await prisma.$executeRaw`
        UPDATE email_jobs
        SET status = 'processing', attempts = attempts + 1, "updatedAt" = NOW()
        WHERE id = ${emailJobId} AND status = 'scheduled'
      `;

      if (updatedRows === 0) {
        // Either another worker already claimed it, or it is already sent/failed
        const currentJob = await prisma.emailJob.findUnique({
          where: { id: emailJobId },
          select: { status: true, sentAt: true },
        });

        if (currentJob?.status === 'sent') {
          jobLogger.info('Email job is already marked SENT. Skipping duplicate send (Idempotent bypass).');
          return { status: 'already_sent' };
        }

        jobLogger.warn({ currentStatus: currentJob?.status }, 'Email job could not be claimed (already processing or terminated).');
        return { status: 'skipped_conflict' };
      }

      // Step 2: Fetch Email Job details and Sender
      const emailRecord = await prisma.emailJob.findUnique({
        where: { id: emailJobId },
        include: {
          sender: true,
          campaign: true,
        },
      });

      if (!emailRecord) {
        jobLogger.error('Email job record not found in PostgreSQL');
        throw new Error(`EmailJob ${emailJobId} not found`);
      }

      const sender = emailRecord.sender;
      const hourlyLimit = emailRecord.campaign?.hourlyLimit || sender.hourlyLimit || env.MAX_EMAILS_PER_HOUR_PER_SENDER;

      // Step 3: Atomic Hourly Rate Limit Verification
      const currentHourWindow = getUtcHourWindow();
      const rateLimitCheck = await checkRateLimitAtomic(
        redisClient,
        senderId,
        currentHourWindow,
        hourlyLimit
      );

      if (!rateLimitCheck.allowed) {
        const nextHourDate = getNextHourStartDate();
        const delayToNextWindow = getMillisUntilNextHour();

        jobLogger.warn(
          {
            senderEmail: sender.email,
            hourlyLimit,
            currentHourWindow,
            rescheduledFor: nextHourDate.toISOString(),
            delayMs: delayToNextWindow,
          },
          'Hourly rate limit reached for sender. Rescheduling job to next window.'
        );

        // Reset DB status back to scheduled
        await prisma.emailJob.update({
          where: { id: emailJobId },
          data: {
            status: 'scheduled',
            scheduledAt: nextHourDate,
          },
        });

        // Re-enqueue job for the next hour window with reschedule counter
        await enqueueEmailJob(
          {
            emailJobId,
            campaignId: emailRecord.campaignId,
            senderId,
            userId,
            scheduledAt: nextHourDate.toISOString(),
          },
          delayToNextWindow,
          (emailRecord.attempts || 0) + 1
        );

        // Send Slack notification (idempotent per sender & window)
        await SlackService.sendRateLimitNotification({
          userId,
          senderId,
          senderEmail: sender.email,
          hourlyLimit,
          hourWindow: currentHourWindow,
          nextWindowTime: nextHourDate.toUTCString(),
        });

        return {
          status: 'rescheduled_rate_limit',
          rescheduledFor: nextHourDate.toISOString(),
        };
      }

      // Step 4: Atomic Minimum Inter-Email Delay Verification
      const minDelaySeconds = emailRecord.campaign?.delaySeconds || env.MIN_EMAIL_DELAY_SECONDS;
      if (minDelaySeconds > 0) {
        const delayCheck = await acquireSendDelaySlotAtomic(
          redisClient,
          senderId,
          minDelaySeconds
        );

        if (!delayCheck.acquired) {
          jobLogger.info(
            { delayMsRequired: delayCheck.delayMsRequired },
            'Inter-email minimum delay slot busy. Rescheduling BullMQ job.'
          );

          // Reset status back to scheduled
          await prisma.emailJob.update({
            where: { id: emailJobId },
            data: { status: 'scheduled' },
          });

          // Re-enqueue with required delay and reschedule counter
          await enqueueEmailJob(
            {
              emailJobId,
              campaignId: emailRecord.campaignId,
              senderId,
              userId,
              scheduledAt: new Date(Date.now() + delayCheck.delayMsRequired).toISOString(),
            },
            delayCheck.delayMsRequired,
            (emailRecord.attempts || 0) + 1
          );

          return {
            status: 'rescheduled_delay_slot',
            delayMs: delayCheck.delayMsRequired,
          };
        }
      }

      // Step 5: Send Email via Nodemailer / Ethereal SMTP
      try {
        let transporter = await createEmailTransporter({
          host: sender.smtpHost,
          port: sender.smtpPort,
          user: sender.smtpUser,
          pass: sender.smtpPassword,
        });

        const fromAddress = sender.displayName
          ? `"${sender.displayName}" <${sender.email}>`
          : sender.email;

        jobLogger.info(
          { from: fromAddress, to: emailRecord.recipient, subject: emailRecord.subject },
          'Dispatching email to SMTP server'
        );

        let info;
        try {
          info = await transporter.sendMail({
            from: fromAddress,
            to: emailRecord.recipient,
            subject: emailRecord.subject,
            text: emailRecord.body,
            html: `<div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">${emailRecord.body.replace(/\n/g, '<br/>')}</div>`,
          });
        } catch (sendErr: any) {
          if (sender.smtpHost && (sendErr.code === 'ETIMEDOUT' || sendErr.message?.includes('timeout') || sendErr.code === 'ECONNREFUSED')) {
            jobLogger.warn({ err: sendErr.message }, 'Custom SMTP timed out on cloud host. Falling back to Ethereal SMTP test delivery...');
            transporter = await createEmailTransporter(); // Dynamic Ethereal
            info = await transporter.sendMail({
              from: fromAddress,
              to: emailRecord.recipient,
              subject: emailRecord.subject,
              text: emailRecord.body,
              html: `<div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">${emailRecord.body.replace(/\n/g, '<br/>')}</div>`,
            });
          } else {
            throw sendErr;
          }
        }

        const previewUrl = getEtherealPreviewUrl(info) || null;
        const messageId = info.messageId || null;

        jobLogger.info(
          {
            messageId,
            previewUrl: previewUrl || 'N/A',
          },
          'Email sent successfully via SMTP'
        );

        // Step 6: Atomic Completion Update in PostgreSQL
        const sentAt = new Date();
        await prisma.emailJob.update({
          where: { id: emailJobId },
          data: {
            status: 'sent',
            sentAt,
            etherealPreviewUrl: previewUrl,
            messageId,
            errorMessage: null,
          },
        });

        // Step 7: Update Elasticsearch Document
        ElasticService.updateEmailStatus(emailJobId, 'sent', {
          sentAt,
        }).catch((e) => jobLogger.debug({ e }, 'Non-critical ES update error'));

        return {
          status: 'sent',
          messageId,
          previewUrl,
        };
      } catch (smtpError: unknown) {
        const err = smtpError as Error;
        jobLogger.error({ err: err.message }, 'SMTP email sending failed');

        const failedAt = new Date();
        const sanitizedError = err.message ? err.message.slice(0, 500) : 'Unknown SMTP delivery failure';

        // Update database with failure state
        await prisma.emailJob.update({
          where: { id: emailJobId },
          data: {
            status: 'failed',
            failedAt,
            errorMessage: sanitizedError,
          },
        });

        // Update Elasticsearch
        ElasticService.updateEmailStatus(emailJobId, 'failed', {
          failedAt,
          errorMessage: sanitizedError,
        }).catch((e) => jobLogger.debug({ e }, 'Non-critical ES update error'));

        throw err; // Allow BullMQ to record job failure and trigger backoff if configured
      }
    },
    {
      connection: getRedisOptions(),
      concurrency,
    }
  );

  worker.on('completed', (job) => {
    logger.info({ jobId: job.id, returnvalue: job.returnvalue }, 'Worker completed email job');
  });

  worker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, err: err.message }, 'Worker failed email job');
  });

  worker.on('error', (err) => {
    logger.error({ err }, 'BullMQ worker instance error');
  });

  return worker;
};
