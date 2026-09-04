// apps/backend/prisma/setup-real.ts
// One-time script to wire up real credentials (Gmail sender + Slack connection)
import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const prisma = new PrismaClient();

const GMAIL_EMAIL     = process.env.REAL_GMAIL_EMAIL || 'user@example.com';
const GMAIL_PASSWORD  = process.env.REAL_GMAIL_APP_PASSWORD || '';
const SLACK_TOKEN     = process.env.REAL_SLACK_TOKEN || '';
const SLACK_TEAM_ID   = process.env.REAL_SLACK_TEAM_ID || 'T0000000000';
const SLACK_CHANNEL_ID = process.env.REAL_SLACK_CHANNEL_ID || 'C0000000000';

async function main() {
  console.log('🔧 Setting up real credentials in database...\n');

  // 1. Create / upsert the real user
  const user = await prisma.user.upsert({
    where: { email: GMAIL_EMAIL },
    update: { name: 'Karthik Reddy' },
    create: {
      email: GMAIL_EMAIL,
      name:  'Karthik Reddy',
    },
  });
  console.log(`✅ User: ${user.email} (${user.id})`);

  // 2. Create Gmail sender with real SMTP credentials
  const sender = await prisma.sender.upsert({
    where: { userId_email: { userId: user.id, email: GMAIL_EMAIL } },
    update: {
      smtpHost:    'smtp.gmail.com',
      smtpPort:    587,
      smtpUser:    GMAIL_EMAIL,
      smtpPassword: GMAIL_PASSWORD,
      provider:    'gmail',
      displayName: process.env.REAL_GMAIL_NAME || 'Sender',
      hourlyLimit: 200,
    },
    create: {
      userId:      user.id,
      email:       GMAIL_EMAIL,
      displayName: process.env.REAL_GMAIL_NAME || 'Sender',
      smtpHost:    'smtp.gmail.com',
      smtpPort:    587,
      smtpUser:    GMAIL_EMAIL,
      smtpPassword: GMAIL_PASSWORD,
      provider:    'gmail',
      hourlyLimit: 200,
    },
  });
  console.log(`✅ Sender: ${sender.email} via Gmail SMTP (${sender.id})`);

  // 3. Insert Slack connection directly (bypasses OAuth)
  const slack = await prisma.slackConnection.upsert({
    where: { userId: user.id },
    update: {
      teamId:      SLACK_TEAM_ID,
      teamName:    'ReachInbox Workspace',
      accessToken: SLACK_TOKEN,
      channelId:   SLACK_CHANNEL_ID,
      channelName: 'general',
      connected:   true,
    },
    create: {
      userId:      user.id,
      teamId:      SLACK_TEAM_ID,
      teamName:    'ReachInbox Workspace',
      accessToken: SLACK_TOKEN,
      channelId:   SLACK_CHANNEL_ID,
      channelName: 'general',
      connected:   true,
    },
  });
  console.log(`✅ Slack: connected to channel ${slack.channelId} in team ${slack.teamId}`);

  console.log('\n🎉 Setup complete! Summary:');
  console.log(`   User ID    : ${user.id}`);
  console.log(`   Sender ID  : ${sender.id}`);
  console.log(`   Slack ID   : ${slack.id}`);
  console.log(`\n   Use User ID "${user.id}" when calling API endpoints that require auth.`);
}

main()
  .catch((e) => {
    console.error('❌ Setup failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
