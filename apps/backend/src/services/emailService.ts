// apps/backend/src/services/emailService.ts
import { prisma } from '../config/database.js';

export class EmailService {
  /**
   * Retrieves scheduled emails for user with pagination
   */
  static async getScheduledEmails(userId: string, page = 1, limit = 25) {
    const skip = (page - 1) * limit;
    const where = {
      userId,
      status: { in: ['scheduled', 'processing'] },
    };

    const [total, items] = await Promise.all([
      prisma.emailJob.count({ where }),
      prisma.emailJob.findMany({
        where,
        orderBy: { scheduledAt: 'asc' },
        skip,
        take: limit,
        include: {
          sender: { select: { email: true, displayName: true } },
          campaign: { select: { name: true, subject: true } },
        },
      }),
    ]);

    return {
      data: items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Retrieves sent and failed emails for user with pagination
   */
  static async getSentEmails(userId: string, page = 1, limit = 25) {
    const skip = (page - 1) * limit;
    const where = {
      userId,
      status: { in: ['sent', 'failed'] },
    };

    const [total, items] = await Promise.all([
      prisma.emailJob.count({ where }),
      prisma.emailJob.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip,
        take: limit,
        include: {
          sender: { select: { email: true, displayName: true } },
          campaign: { select: { name: true, subject: true } },
        },
      }),
    ]);

    return {
      data: items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Retrieves detailed information for a single email
   */
  static async getEmailById(userId: string, id: string) {
    const email = await prisma.emailJob.findFirst({
      where: { id, userId },
      include: {
        sender: true,
        campaign: true,
      },
    });

    if (!email) {
      throw new Error('Email job not found');
    }

    return email;
  }

  /**
   * Gets quick stats for dashboard (scheduled count, sent count, failed count)
   */
  static async getEmailStats(userId: string) {
    const [scheduled, sent, failed] = await Promise.all([
      prisma.emailJob.count({ where: { userId, status: { in: ['scheduled', 'processing'] } } }),
      prisma.emailJob.count({ where: { userId, status: 'sent' } }),
      prisma.emailJob.count({ where: { userId, status: 'failed' } }),
    ]);

    return {
      scheduled,
      sent,
      failed,
      total: scheduled + sent + failed,
    };
  }
}
