// apps/backend/src/routes/slackRoutes.ts
import { Router } from 'express';
import { SlackController } from '../controllers/slackController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// OAuth callback is public because Slack redirects here
router.get('/callback', SlackController.callback);

// Protected routes
router.use(requireAuth);
router.get('/connect', SlackController.connect);
router.get('/status', SlackController.getStatus);
router.post('/disconnect', SlackController.disconnect);

export default router;
