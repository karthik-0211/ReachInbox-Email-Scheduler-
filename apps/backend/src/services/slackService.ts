// apps/backend/src/services/slackService.ts
import { WebClient } from '@slack/web-api';
import { prisma } from '../config/database.js';
import { redisClient } from '../config/redis.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

export class SlackService {
  /**
   * Generates the Slack OAuth 2.0 authorization URL
   */
  static getAuthorizationUrl(state: string): string {
    const scopes = ['chat:write', 'channels:read', 'groups:read', 'incoming-webhook'];
    const params = new URLSearchParams({
      client_id: env.SLACK_CLIENT_ID,
      scope: scopes.join(','),
      redirect_uri: env.SLACK_REDIRECT_URI,
      state,
    });
    return `https://slack.com/oauth/v2/authorize?${params.toString()}`;
  }

  /**
   * Exchanges authorization code for OAuth access token and saves connection in PostgreSQL
   */
  static async handleOAuthCallback(code: string, userId: string): Promise<void> {
    const client = new WebClient();
    const response = await client.oauth.v2.access({
      client_id: env.SLACK_CLIENT_ID,
      client_secret: env.SLACK_CLIENT_SECRET,
      code,
      redirect_uri: env.SLACK_REDIRECT_URI,
    });

    if (!response.ok || !response.access_token) {
      logger.error({ response }, 'Slack OAuth access token exchange failed');
      throw new Error(response.error || 'Slack OAuth token exchange failed');
    }

    const teamId = response.team?.id || 'unknown';
    const teamName = response.team?.name || 'Slack Workspace';
    const accessToken = response.access_token;
    const botUserId = response.bot_user_id || undefined;
    const incomingWebhook = response.incoming_webhook;

    await prisma.slackConnection.upsert({
      where: { userId },
      update: {
        teamId,
        teamName,
        accessToken,
        botUserId,
        channelId: incomingWebhook?.channel_id || undefined,
        channelName: incomingWebhook?.channel || undefined,
        connected: true,
      },
      create: {
        userId,
        teamId,
        teamName,
        accessToken,
        botUserId,
        channelId: incomingWebhook?.channel_id || undefined,
        channelName: incomingWebhook?.channel || undefined,
        connected: true,
      },
    });

    logger.info({ userId, teamId, teamName }, 'Slack connection saved successfully');
  }

  /**
   * Disconnects Slack integration for user
   */
  static async disconnectSlack(userId: string): Promise<void> {
    await prisma.slackConnection.updateMany({
      where: { userId },
      data: { connected: false },
    });
    logger.info({ userId }, 'Slack integration disconnected');
  }

  /**
   * Retrieves Slack connection status for user
   */
  static async getSlackStatus(userId: string) {
    const conn = await prisma.slackConnection.findUnique({
      where: { userId },
    });

    return {
      connected: !!(conn && conn.connected),
      teamName: conn?.teamName || null,
      channelName: conn?.channelName || null,
      createdAt: conn?.createdAt || null,
    };
  }

  /**
   * Sends Rate Limit Alert to Slack with atomic deduplication per sender & hour window
   */
  static async sendRateLimitNotification(params: {
    userId: string;
    senderId: string;
    senderEmail: string;
    hourlyLimit: number;
    hourWindow: string;
    nextWindowTime: string;
  }): Promise<void> {
    const { userId, senderId, senderEmail, hourlyLimit, hourWindow, nextWindowTime } = params;

    // 1. Redis atomic deduplication check
    const dedupKey = `slack-alert:${senderId}:${hourWindow}`;
    const acquired = await redisClient.set(dedupKey, 'sent', 'EX', 7200, 'NX');

    if (!acquired) {
      // Alert was already sent in this hour window for this sender
      return;
    }

    // 2. Fetch active Slack connection for user
    const slackConn = await prisma.slackConnection.findUnique({
      where: { userId },
    });

    if (!slackConn || !slackConn.connected || !slackConn.accessToken) {
      logger.info(
        { userId, senderEmail, hourWindow },
        'Slack not connected for user. Skipping rate limit alert.'
      );
      return;
    }

    try {
      const client = new WebClient(slackConn.accessToken);

      // Record in PostgreSQL for auditing
      await prisma.slackNotificationEvent.create({
        data: {
          userId,
          senderId,
          hourWindow,
          notificationType: 'RATE_LIMIT_EXCEEDED',
        },
      }).catch((e) => {
        // Ignore unique constraint race
        logger.debug({ e }, 'Slack notification event already recorded in DB');
      });

      const messageText = `⚠️ *Email Rate Limit Reached*\n\n` +
        `• *Sender:* \`${senderEmail}\`\n` +
        `• *Hourly Limit:* ${hourlyLimit} emails\n` +
        `• *Current Window:* ${hourWindow}:00 UTC\n` +
        `• *Action:* Additional jobs have been automatically rescheduled to *${nextWindowTime}*.\n` +
        `• *Status:* No emails were dropped. Queue is safely paused until the next window.`;

      const targetChannel = slackConn.channelId || 'general';

      await client.chat.postMessage({
        channel: targetChannel,
        text: `Email rate limit reached for sender ${senderEmail}`,
        blocks: [
          {
            type: 'header',
            text: {
              type: 'plain_text',
              text: '🚨 ReachInbox Rate Limit Notification',
              emoji: true,
            },
          },
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: messageText,
            },
          },
          {
            type: 'context',
            elements: [
              {
                type: 'mrkdwn',
                text: `ReachInbox Distributed Scheduler • ${new Date().toUTCString()}`,
              },
            ],
          },
        ],
      });

      logger.info(
        { userId, senderEmail, hourWindow, teamName: slackConn.teamName },
        'Real Slack rate limit alert sent successfully'
      );
    } catch (err) {
      logger.error({ err, userId, senderEmail }, 'Failed to deliver Slack message');
    }
  }
}
