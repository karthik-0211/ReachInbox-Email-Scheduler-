// apps/backend/src/types/index.ts

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string | null;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  meta?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface SendEmailJobData {
  emailJobId: string;
  campaignId: string;
  senderId: string;
  userId: string;
  scheduledAt: string; // ISO String
}

export interface CreateCampaignInput {
  name?: string;
  subject: string;
  body: string;
  senderId: string;
  startTime: string; // ISO 8601
  delaySeconds: number;
  hourlyLimit?: number;
  recipients: Array<{
    email: string;
    name?: string;
    company?: string;
  }>;
}

export interface EmailSearchQuery {
  q?: string;
  status?: 'scheduled' | 'processing' | 'sent' | 'failed' | 'all';
  page?: number;
  limit?: number;
}
