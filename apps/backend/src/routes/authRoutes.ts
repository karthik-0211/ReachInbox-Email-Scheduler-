// apps/backend/src/routes/authRoutes.ts
import { Router } from 'express';
import { AuthController } from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// Real Google OAuth 2.0 endpoints
router.get('/google', AuthController.getGoogleAuthUrl);
router.get('/google/callback', AuthController.handleGoogleCallback);

// Quick developer demo login for interview testing without GCP credentials
router.post('/demo', AuthController.handleDemoLogin);

// Current user profile
router.get('/me', requireAuth, AuthController.getMe);

// Logout
router.post('/logout', requireAuth, AuthController.logout);

export default router;
