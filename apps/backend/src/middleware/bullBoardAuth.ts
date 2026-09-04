// apps/backend/src/middleware/bullBoardAuth.ts
import { Request, Response, NextFunction } from 'express';
import { env } from '../config/env.js';

export const bullBoardAuth = (req: Request, res: Response, next: NextFunction): void => {
  // In development, if no credentials requested, allow access
  if (env.NODE_ENV === 'development' && !env.BULL_BOARD_USER) {
    return next();
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Basic ')) {
    res.setHeader('WWW-Authenticate', 'Basic realm="BullMQ Queue Dashboard"');
    res.status(401).send('Authentication required for BullMQ Dashboard');
    return;
  }

  const base64Credentials = authHeader.split(' ')[1];
  const credentials = Buffer.from(base64Credentials, 'base64').toString('ascii');
  const [username, password] = credentials.split(':');

  if (username === env.BULL_BOARD_USER && password === env.BULL_BOARD_PASSWORD) {
    return next();
  }

  res.setHeader('WWW-Authenticate', 'Basic realm="BullMQ Queue Dashboard"');
  res.status(401).send('Invalid credentials');
};
