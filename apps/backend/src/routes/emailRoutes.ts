// apps/backend/src/routes/emailRoutes.ts
import { Router } from 'express';
import { EmailController } from '../controllers/emailController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/scheduled', EmailController.getScheduledEmails);
router.get('/sent', EmailController.getSentEmails);
router.get('/search', EmailController.searchEmails);
router.get('/stats', EmailController.getStats);
router.get('/:id', EmailController.getEmailById);

export default router;
