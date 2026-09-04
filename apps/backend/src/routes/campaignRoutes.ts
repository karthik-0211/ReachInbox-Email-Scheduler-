// apps/backend/src/routes/campaignRoutes.ts
import { Router } from 'express';
import { z } from 'zod';
import { CampaignController } from '../controllers/campaignController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validation.js';

const router = Router();

const createCampaignSchema = z.object({
  name: z.string().optional(),
  subject: z.string().min(1, 'Subject is required'),
  body: z.string().min(1, 'Message body is required'),
  senderId: z.string().min(1, 'Sender account is required'),
  startTime: z.string().datetime('Valid ISO-8601 start time required'),
  delaySeconds: z.coerce.number().min(0, 'Delay must be 0 or greater').default(2),
  hourlyLimit: z.coerce.number().min(1, 'Hourly limit must be at least 1').optional(),
  recipients: z
    .array(
      z.object({
        email: z.string().email('Valid recipient email required'),
        name: z.string().optional(),
        company: z.string().optional(),
      })
    )
    .min(1, 'At least one valid recipient is required'),
});

router.use(requireAuth);

router.post('/', validate({ body: createCampaignSchema }), CampaignController.createCampaign);
router.get('/', CampaignController.getCampaigns);
router.get('/:id', CampaignController.getCampaignById);
router.post('/parse-leads', CampaignController.parseLeads);

export default router;
