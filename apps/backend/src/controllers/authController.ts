// apps/backend/src/controllers/authController.ts
import { Request, Response } from 'express';
import { OAuth2Client } from 'google-auth-library';
import { prisma } from '../config/database.js';
import { env } from '../config/env.js';
import { generateToken } from '../middleware/auth.js';
import { logger } from '../config/logger.js';

const getGoogleClient = () => {
  return new OAuth2Client(
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET,
    env.GOOGLE_CALLBACK_URL
  );
};

export class AuthController {
  /**
   * GET /api/auth/google
   * Redirects user to real Google OAuth consent screen
   */
  static async getGoogleAuthUrl(req: Request, res: Response) {
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
      // In local dev without live GCP credentials, redirect with demo token or error message
      logger.warn('GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET not configured.');
      return res.redirect(`${env.FRONTEND_URL}/login?error=GOOGLE_OAUTH_NOT_CONFIGURED`);
    }

    const client = getGoogleClient();
    const authorizeUrl = client.generateAuthUrl({
      access_type: 'offline',
      scope: [
        'https://www.googleapis.com/auth/userinfo.profile',
        'https://www.googleapis.com/auth/userinfo.email',
      ],
      prompt: 'consent',
    });

    res.redirect(authorizeUrl);
  }

  /**
   * GET /api/auth/google/callback
   * Handles Google OAuth callback and sets authentication cookie / redirects with token
   */
  static async handleGoogleCallback(req: Request, res: Response) {
    const code = req.query.code as string;
    if (!code) {
      return res.redirect(`${env.FRONTEND_URL}/login?error=missing_code`);
    }

    try {
      const client = getGoogleClient();
      const { tokens } = await client.getToken(code);
      client.setCredentials(tokens);

      const ticket = await client.verifyIdToken({
        idToken: tokens.id_token!,
        audience: env.GOOGLE_CLIENT_ID,
      });

      const payload = ticket.getPayload();
      if (!payload || !payload.email) {
        return res.redirect(`${env.FRONTEND_URL}/login?error=invalid_google_profile`);
      }

      // Upsert user in PostgreSQL
      const user = await prisma.user.upsert({
        where: { email: payload.email.toLowerCase() },
        update: {
          name: payload.name || payload.email,
          avatarUrl: payload.picture || null,
          googleId: payload.sub,
        },
        create: {
          email: payload.email.toLowerCase(),
          name: payload.name || payload.email,
          avatarUrl: payload.picture || null,
          googleId: payload.sub,
        },
      });

      // Ensure default sender exists for user
      await prisma.sender.upsert({
        where: {
          userId_email: {
            userId: user.id,
            email: user.email,
          },
        },
        update: {},
        create: {
          userId: user.id,
          email: user.email,
          displayName: user.name,
          hourlyLimit: env.MAX_EMAILS_PER_HOUR_PER_SENDER,
          provider: 'ethereal',
        },
      });

      const token = generateToken(user);

      // Set secure HTTP cookie and redirect to dashboard
      res.cookie('token', token, {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      res.redirect(`${env.FRONTEND_URL}/dashboard?token=${token}`);
    } catch (err) {
      logger.error({ err }, 'Google OAuth callback handling error');
      res.redirect(`${env.FRONTEND_URL}/login?error=oauth_exchange_failed`);
    }
  }

  /**
   * POST /api/auth/demo
   * Quick development sign-in for seamless interview evaluation without cloud GCP setup
   */
  static async handleDemoLogin(req: Request, res: Response) {
    try {
      const user = await prisma.user.upsert({
        where: { email: 'oliver.brown@reachinbox.ai' },
        update: {},
        create: {
          email: 'oliver.brown@reachinbox.ai',
          name: 'Oliver Brown',
          googleId: 'demo-google-id',
          avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
        },
      });

      await prisma.sender.upsert({
        where: {
          userId_email: {
            userId: user.id,
            email: user.email,
          },
        },
        update: {},
        create: {
          userId: user.id,
          email: user.email,
          displayName: 'Oliver Brown (ReachInbox AI)',
          hourlyLimit: env.MAX_EMAILS_PER_HOUR_PER_SENDER,
          provider: 'ethereal',
        },
      });

      const token = generateToken(user);

      res.cookie('token', token, {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      res.json({
        success: true,
        data: {
          user,
          token,
        },
      });
    } catch (err) {
      logger.error({ err }, 'Demo login error');
      res.status(500).json({ success: false, error: { code: 'DEMO_LOGIN_FAILED', message: 'Could not log in' } });
    }
  }

  /**
   * GET /api/auth/me
   */
  static async getMe(req: Request, res: Response) {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Not authenticated' },
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        email: true,
        name: true,
        avatarUrl: true,
        createdAt: true,
      },
    });

    res.json({
      success: true,
      data: user,
    });
  }

  /**
   * POST /api/auth/logout
   */
  static async logout(req: Request, res: Response) {
    res.clearCookie('token');
    res.json({
      success: true,
      data: { message: 'Logged out successfully' },
    });
  }
}
