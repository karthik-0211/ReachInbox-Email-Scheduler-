// apps/backend/prisma/seed.ts
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding initial development database...');

  // Create or upsert a default demo user
  const user = await prisma.user.upsert({
    where: { email: 'oliver.brown@reachinbox.ai' },
    update: {},
    create: {
      email: 'oliver.brown@reachinbox.ai',
      name: 'Oliver Brown',
      googleId: 'demo-google-id-123456',
      avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    },
  });

  console.log(`Demo user created/verified: ${user.email} (${user.id})`);

  // Create default sender accounts
  const sender1 = await prisma.sender.upsert({
    where: {
      userId_email: {
        userId: user.id,
        email: 'oliver.brown@reachinbox.ai',
      },
    },
    update: {},
    create: {
      userId: user.id,
      email: 'oliver.brown@reachinbox.ai',
      displayName: 'Oliver Brown (ReachInbox AI)',
      hourlyLimit: 200,
      provider: 'ethereal',
    },
  });

  const sender2 = await prisma.sender.upsert({
    where: {
      userId_email: {
        userId: user.id,
        email: 'marketing@reachinbox.ai',
      },
    },
    update: {},
    create: {
      userId: user.id,
      email: 'marketing@reachinbox.ai',
      displayName: 'ReachInbox Growth & Marketing',
      hourlyLimit: 100,
      provider: 'ethereal',
    },
  });

  console.log(`Demo senders created: ${sender1.email}, ${sender2.email}`);

  // Create a sample campaign
  const campaign = await prisma.campaign.create({
    data: {
      userId: user.id,
      senderId: sender1.id,
      name: 'Q3 Product Updates & Beta Invitation',
      subject: 'Special Early Access: AI Automated Outbox Scheduler',
      body: 'Hi {{name}},\n\nWe are excited to share our latest breakthroughs in automated multi-worker email job delivery with sub-second delay coordination.\n\nBest,\nOliver',
      startTime: new Date(Date.now() + 60 * 1000),
      delaySeconds: 2,
      hourlyLimit: 200,
      totalRecipients: 2,
      status: 'SCHEDULED',
      emailJobs: {
        create: [
          {
            userId: user.id,
            senderId: sender1.id,
            recipient: 'alex.taylor@enterprise.org',
            recipientName: 'Alex Taylor',
            subject: 'Special Early Access: AI Automated Outbox Scheduler',
            body: 'Hi Alex Taylor,\n\nWe are excited to share our latest breakthroughs...',
            scheduledAt: new Date(Date.now() + 60 * 1000),
            status: 'scheduled',
            idempotencyKey: `seed-job-1-${Date.now()}`,
          },
          {
            userId: user.id,
            senderId: sender1.id,
            recipient: 'sarah.connor@cyberdyne.io',
            recipientName: 'Sarah Connor',
            subject: 'Special Early Access: AI Automated Outbox Scheduler',
            body: 'Hi Sarah Connor,\n\nWe are excited to share our latest breakthroughs...',
            scheduledAt: new Date(Date.now() + 62 * 1000),
            status: 'scheduled',
            idempotencyKey: `seed-job-2-${Date.now()}`,
          },
        ],
      },
    },
  });

  console.log(`Demo campaign created: ${campaign.name} (${campaign.id})`);
}

main()
  .catch((e) => {
    console.error('Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
