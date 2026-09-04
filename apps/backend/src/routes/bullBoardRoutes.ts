// apps/backend/src/routes/bullBoardRoutes.ts
import { Router } from 'express';
import { createBullBoard } from '@bull-board/api';
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter.js';
import { ExpressAdapter } from '@bull-board/express';
import { emailQueue } from '../queues/emailQueue.js';
import { bullBoardAuth } from '../middleware/bullBoardAuth.js';

const serverAdapter = new ExpressAdapter();
serverAdapter.setBasePath('/admin/queues');

createBullBoard({
  queues: [new BullMQAdapter(emailQueue) as any],
  serverAdapter,
});

const router = Router();
router.use('/admin/queues', bullBoardAuth, serverAdapter.getRouter());

export default router;
