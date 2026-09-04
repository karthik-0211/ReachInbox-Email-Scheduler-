// apps/backend/src/config/nodemailer.ts
import nodemailer from 'nodemailer';
import { env } from './env.js';
import { logger } from './logger.js';

let dynamicEtherealAccount: nodemailer.TestAccount | null = null;

export const createEmailTransporter = async (senderCredentials?: {
  host?: string | null;
  port?: number | null;
  user?: string | null;
  pass?: string | null;
}) => {
  // If specific SMTP credentials provided on sender model
  if (senderCredentials?.host && senderCredentials?.user && senderCredentials?.pass) {
    return nodemailer.createTransport({
      host: senderCredentials.host,
      port: senderCredentials.port || 587,
      secure: senderCredentials.port === 465,
      auth: {
        user: senderCredentials.user,
        pass: senderCredentials.pass,
      },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
    });
  }

  // If environment ETHEREAL credentials provided
  if (env.ETHEREAL_USER && env.ETHEREAL_PASSWORD) {
    return nodemailer.createTransport({
      host: env.ETHEREAL_HOST,
      port: env.ETHEREAL_PORT,
      secure: env.ETHEREAL_PORT === 465,
      auth: {
        user: env.ETHEREAL_USER,
        pass: env.ETHEREAL_PASSWORD,
      },
    });
  }

  // Auto-generate test account if none configured
  if (!dynamicEtherealAccount) {
    logger.info('No SMTP credentials configured. Generating automatic test Ethereal account...');
    dynamicEtherealAccount = await nodemailer.createTestAccount();
    logger.info(
      {
        user: dynamicEtherealAccount.user,
        pass: '********',
        smtp: dynamicEtherealAccount.smtp,
      },
      'Dynamic Ethereal account generated'
    );
  }

  return nodemailer.createTransport({
    host: dynamicEtherealAccount.smtp.host,
    port: dynamicEtherealAccount.smtp.port,
    secure: dynamicEtherealAccount.smtp.secure,
    auth: {
      user: dynamicEtherealAccount.user,
      pass: dynamicEtherealAccount.pass,
    },
  });
};

export const getEtherealPreviewUrl = (info: nodemailer.SentMessageInfo): string | false => {
  return nodemailer.getTestMessageUrl(info);
};
