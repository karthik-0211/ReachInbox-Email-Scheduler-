// apps/backend/src/controllers/slackController.ts
import { Request, Response } from 'express';
import { SlackService } from '../services/slackService.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

export class SlackController {
  /**
   * GET /api/slack/connect
   * Initiates real Slack OAuth flow
   */
  static async connect(req: Request, res: Response) {
    const userId = req.user!.id;

    if (!env.SLACK_CLIENT_ID || !env.SLACK_CLIENT_SECRET) {
      logger.warn('SLACK_CLIENT_ID or SLACK_CLIENT_SECRET not configured');
      return res.redirect(`${env.FRONTEND_URL}/integrations/slack?error=SLACK_CREDENTIALS_MISSING`);
    }

    const state = Buffer.from(JSON.stringify({ userId, timestamp: Date.now() })).toString('base64');
    const authUrl = SlackService.getAuthorizationUrl(state);
    res.redirect(authUrl);
  }

  /**
   * GET /api/slack/callback
   */
  static async callback(req: Request, res: Response) {
    const code = req.query.code as string;
    const state = req.query.state as string;

    if (!code || !state) {
      return res.redirect(`${env.FRONTEND_URL}/integrations/slack?error=missing_params`);
    }

    try {
      const decodedState = JSON.parse(Buffer.from(state, 'base64').toString('ascii'));
      const userId = decodedState.userId;

      await SlackService.handleOAuthCallback(code, userId);
      res.redirect(`${env.FRONTEND_URL}/integrations/slack?success=connected`);
    } catch (err) {
      logger.error({ err }, 'Slack callback error');
      res.redirect(`${env.FRONTEND_URL}/integrations/slack?error=connection_failed`);
    }
  }

  /**
   * GET /api/slack/status
   */
  static async getStatus(req: Request, res: Response) {
    const userId = req.user!.id;
    const status = await SlackService.getSlackStatus(userId);
    res.json({
      success: true,
      data: status,
    });
  }

  /**
   * POST /api/slack/disconnect
   */
  static async disconnect(req: Request, res: Response) {
    const userId = req.user!.id;
    await SlackService.disconnectSlack(userId);
    res.json({
      success: true,
      data: { message: 'Slack integration disconnected' },
    });
  }
}
