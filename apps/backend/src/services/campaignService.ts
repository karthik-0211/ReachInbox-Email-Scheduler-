// apps/backend/src/services/campaignService.ts
import { prisma } from '../config/database.js';
import { enqueueEmailJob, enqueueEmailJobsBulk } from '../queues/emailQueue.js';
import { ElasticService } from './elasticService.js';
import { calculateBullDelay } from '../utils/time.js';
import { CreateCampaignInput } from '../types/index.js';
import { logger } from '../config/logger.js';
import { env } from '../config/env.js';

export class CampaignService {
  static async createCampaign(userId: string, input: CreateCampaignInput) {
    const {
      name,
      subject,
      body,
      senderId,
      startTime: rawStartTime,
      delaySeconds,
      hourlyLimit = env.MAX_EMAILS_PER_HOUR_PER_SENDER,
      recipients,
    } = input;

    // 1. Verify sender ownership
    const sender = await prisma.sender.findFirst({
      where: {
        id: senderId,
        userId,
      },
    });

    if (!sender) {
      throw new Error('Sender account not found or unauthorized');
    }

    // 2. Validate timing
    const startTime = new Date(rawStartTime);
    if (isNaN(startTime.getTime())) {
      throw new Error('Invalid start time provided');
    }

    const minDelay = Math.max(delaySeconds, env.MIN_EMAIL_DELAY_SECONDS);
    const campaignName = name || subject.slice(0, 50) || 'Scheduled Campaign';

    logger.info(
      {
        userId,
        senderId,
        recipientCount: recipients.length,
        startTime: startTime.toISOString(),
        delaySeconds: minDelay,
      },
      'Initiating transactional campaign creation'
    );

    // 3. Execute DB Transaction with pre-generated UUIDs and bulk insert
    const now = new Date();
    const jobDataList = recipients.map((r, index) => {
      const id = crypto.randomUUID();
      const scheduledTime = new Date(startTime.getTime() + index * minDelay * 1000);
      const idempotencyKey = `${id}-${r.email.toLowerCase()}-${index}`;

      return {
        id,
        senderId,
        userId,
        recipient: r.email.toLowerCase().trim(),
        recipientName: r.name || null,
        subject,
        body: r.name ? body.replace(/{{name}}/g, r.name) : body,
        scheduledAt: scheduledTime,
        status: 'scheduled',
        idempotencyKey,
      };
    });

    const { campaign, emailJobs } = await prisma.$transaction(async (tx) => {
      const createdCampaign = await tx.campaign.create({
        data: {
          userId,
          senderId,
          name: campaignName,
          subject,
          body,
          startTime,
          delaySeconds: minDelay,
          hourlyLimit: hourlyLimit || sender.hourlyLimit,
          totalRecipients: recipients.length,
          status: 'SCHEDULED',
        },
      });

      // Attach campaignId to pre-generated job records
      const fullJobData = jobDataList.map((j) => ({
        ...j,
        campaignId: createdCampaign.id,
      }));

      // High performance batch insert for PostgreSQL
      await tx.emailJob.createMany({
        data: fullJobData,
      });

      return { campaign: createdCampaign, emailJobs: fullJobData };
    });

    // 4. Batch Enqueue into BullMQ Queue using addBulk
    const bulkJobs = emailJobs.map((job) => ({
      data: {
        emailJobId: job.id,
        campaignId: campaign.id,
        senderId,
        userId,
        scheduledAt: job.scheduledAt.toISOString(),
      },
      delayMs: calculateBullDelay(job.scheduledAt, now),
    }));

    await enqueueEmailJobsBulk(bulkJobs);

    // 5. Asynchronously index documents into Elasticsearch
    emailJobs.forEach((job) => {
      ElasticService.indexEmail({
        id: job.id,
        userId,
        campaignId: campaign.id,
        senderId,
        senderEmail: sender.email,
        recipient: job.recipient,
        recipientName: job.recipientName,
        subject: job.subject,
        body: job.body,
        status: 'scheduled',
        scheduledAt: job.scheduledAt.toISOString(),
        createdAt: now.toISOString(),
      }).catch((e) => logger.debug({ e }, 'Non-critical ES index error'));
    });

    logger.info(
      {
        campaignId: campaign.id,
        scheduledCount: emailJobs.length,
      },
      'Campaign and BullMQ delayed jobs created successfully'
    );

    return {
      campaignId: campaign.id,
      name: campaign.name,
      totalRecipients: campaign.totalRecipients,
      scheduledCount: emailJobs.length,
      startTime: campaign.startTime,
      status: campaign.status,
    };
  }

  static async getCampaigns(userId: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [total, campaigns] = await Promise.all([
      prisma.campaign.count({ where: { userId } }),
      prisma.campaign.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          sender: { select: { email: true, displayName: true } },
          _count: { select: { emailJobs: true } },
        },
      }),
    ]);

    return {
      data: campaigns,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  static async getCampaignById(userId: string, id: string) {
    const campaign = await prisma.campaign.findFirst({
      where: { id, userId },
      include: {
        sender: true,
        emailJobs: {
          orderBy: { scheduledAt: 'asc' },
          take: 100,
        },
      },
    });

    if (!campaign) {
      throw new Error('Campaign not found');
    }

    return campaign;
  }
}
