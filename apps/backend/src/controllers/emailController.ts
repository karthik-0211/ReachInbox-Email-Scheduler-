// apps/backend/src/controllers/emailController.ts
import { Request, Response } from 'express';
import { EmailService } from '../services/emailService.js';
import { ElasticService } from '../services/elasticService.js';

export class EmailController {
  /**
   * GET /api/emails/scheduled
   */
  static async getScheduledEmails(req: Request, res: Response) {
    const userId = req.user!.id;
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 25;

    const result = await EmailService.getScheduledEmails(userId, page, limit);
    res.json({
      success: true,
      data: result.data,
      meta: result.meta,
    });
  }

  /**
   * GET /api/emails/sent
   */
  static async getSentEmails(req: Request, res: Response) {
    const userId = req.user!.id;
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 25;

    const result = await EmailService.getSentEmails(userId, page, limit);
    res.json({
      success: true,
      data: result.data,
      meta: result.meta,
    });
  }

  /**
   * GET /api/emails/search
   * Uses Elasticsearch full text search with Postgres fallback
   */
  static async searchEmails(req: Request, res: Response) {
    const userId = req.user!.id;
    const q = req.query.q as string | undefined;
    const status = req.query.status as 'scheduled' | 'processing' | 'sent' | 'failed' | 'all' | undefined;
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 25;

    const result = await ElasticService.searchEmails(userId, { q, status, page, limit });
    res.json({
      success: true,
      data: result.data,
      meta: result.meta,
    });
  }

  /**
   * GET /api/emails/stats
   */
  static async getStats(req: Request, res: Response) {
    const userId = req.user!.id;
    const stats = await EmailService.getEmailStats(userId);
    res.json({
      success: true,
      data: stats,
    });
  }

  /**
   * GET /api/emails/:id
   */
  static async getEmailById(req: Request, res: Response) {
    const userId = req.user!.id;
    const id = req.params.id;

    const email = await EmailService.getEmailById(userId, id);
    res.json({
      success: true,
      data: email,
    });
  }
}
