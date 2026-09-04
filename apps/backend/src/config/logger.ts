// apps/backend/src/config/logger.ts
import pino from 'pino';
import { env } from './env.js';

export const logger = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : 'info',
  redact: [
    'req.headers.authorization',
    'req.headers.cookie',
    'password',
    'smtpPassword',
    'accessToken',
    'clientSecret',
    'GOOGLE_CLIENT_SECRET',
    'SLACK_CLIENT_SECRET',
    'JWT_SECRET',
  ],
  transport:
    env.NODE_ENV !== 'production'
      ? {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'HH:MM:ss Z',
            ignore: 'pid,hostname',
          },
        }
      : undefined,
});
