// apps/backend/src/controllers/senderController.ts
import { Request, Response } from 'express';
import { prisma } from '../config/database.js';

export class SenderController {
  /**
   * GET /api/senders
   */
  static async getSenders(req: Request, res: Response) {
    const userId = req.user!.id;
    const senders = await prisma.sender.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });

    res.json({
      success: true,
      data: senders,
    });
  }

  /**
   * POST /api/senders
   */
  static async createSender(req: Request, res: Response) {
    const userId = req.user!.id;
    const { email, displayName, hourlyLimit, smtpHost, smtpPort, smtpUser, smtpPassword } = req.body;

    const sender = await prisma.sender.create({
      data: {
        userId,
        email: email.toLowerCase().trim(),
        displayName: displayName || email,
        hourlyLimit: Number(hourlyLimit) || 200,
        smtpHost: smtpHost || null,
        smtpPort: smtpPort ? Number(smtpPort) : null,
        smtpUser: smtpUser || null,
        smtpPassword: smtpPassword || null,
        provider: smtpHost ? 'custom' : 'ethereal',
      },
    });

    res.status(201).json({
      success: true,
      data: sender,
    });
  }

  /**
   * PUT /api/senders/:id
   */
  static async updateSender(req: Request, res: Response) {
    const userId = req.user!.id;
    const id = req.params.id;
    const { displayName, hourlyLimit, smtpHost, smtpPort, smtpUser, smtpPassword } = req.body;

    const sender = await prisma.sender.update({
      where: { id, userId },
      data: {
        displayName,
        hourlyLimit: hourlyLimit ? Number(hourlyLimit) : undefined,
        smtpHost,
        smtpPort: smtpPort ? Number(smtpPort) : undefined,
        smtpUser,
        smtpPassword,
      },
    });

    res.json({
      success: true,
      data: sender,
    });
  }
}
