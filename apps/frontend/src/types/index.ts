// apps/frontend/src/types/index.ts

export interface User {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string | null;
  createdAt: string;
}

export interface Sender {
  id: string;
  userId: string;
  email: string;
  displayName: string;
  hourlyLimit: number;
  provider: string;
  smtpHost?: string | null;
  smtpPort?: number | null;
  smtpUser?: string | null;
  smtpPassword?: string | null;
  createdAt: string;
}

export interface Campaign {
  id: string;
  name: string;
  subject: string;
  body: string;
  startTime: string;
  delaySeconds: number;
  hourlyLimit: number;
  totalRecipients: number;
  status: string;
  createdAt: string;
  sender?: {
    email: string;
    displayName: string;
  };
  _count?: {
    emailJobs: number;
  };
}

export interface EmailJob {
  id: string;
  campaignId: string;
  senderId: string;
  userId: string;
  recipient: string;
  recipientName?: string | null;
  subject: string;
  body: string;
  scheduledAt: string;
  status: 'scheduled' | 'processing' | 'sent' | 'failed';
  attempts: number;
  sentAt?: string | null;
  failedAt?: string | null;
  errorMessage?: string | null;
  etherealPreviewUrl?: string | null;
  messageId?: string | null;
  createdAt: string;
  sender?: {
    email: string;
    displayName: string;
  };
  campaign?: {
    name: string;
    subject: string;
  };
}

export interface LeadParseResult {
  validLeads: Array<{ email: string; name?: string; company?: string }>;
  totalCount: number;
  validCount: number;
  invalidCount: number;
  duplicateCount: number;
  invalidEmails: string[];
}

export interface SlackStatus {
  connected: boolean;
  teamName: string | null;
  channelName: string | null;
  createdAt: string | null;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  source?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  meta?: PaginationMeta;
  error?: {
    code: string;
    message: string;
  };
}
