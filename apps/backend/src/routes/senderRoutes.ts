// apps/backend/src/routes/senderRoutes.ts
import { Router } from 'express';
import { z } from 'zod';
import { SenderController } from '../controllers/senderController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validation.js';

const router = Router();

const createSenderSchema = z.object({
  email: z.string().email('Valid email address required'),
  displayName: z.string().optional(),
  hourlyLimit: z.coerce.number().min(1).default(200),
  smtpHost: z.string().optional(),
  smtpPort: z.coerce.number().optional(),
  smtpUser: z.string().optional(),
  smtpPassword: z.string().optional(),
});

const updateSenderSchema = z.object({
  displayName: z.string().optional(),
  hourlyLimit: z.coerce.number().min(1).optional(),
  smtpHost: z.string().optional(),
  smtpPort: z.coerce.number().optional(),
  smtpUser: z.string().optional(),
  smtpPassword: z.string().optional(),
});

router.use(requireAuth);

router.get('/', SenderController.getSenders);
router.post('/', validate({ body: createSenderSchema }), SenderController.createSender);
router.put('/:id', validate({ body: updateSenderSchema }), SenderController.updateSender);

export default router;
