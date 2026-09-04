// apps/frontend/src/api/emailApi.ts
import { apiClient } from './client.js';
import { ApiResponse, EmailJob } from '../types/index.js';

export const emailApi = {
  getScheduledEmails: async (page = 1, limit = 25) => {
    const res = await apiClient.get<ApiResponse<EmailJob[]>>('/emails/scheduled', {
      params: { page, limit },
    });
    return res.data;
  },

  getSentEmails: async (page = 1, limit = 25) => {
    const res = await apiClient.get<ApiResponse<EmailJob[]>>('/emails/sent', {
      params: { page, limit },
    });
    return res.data;
  },

  searchEmails: async (params: { q?: string; status?: string; page?: number; limit?: number }) => {
    const res = await apiClient.get<ApiResponse<EmailJob[]>>('/emails/search', {
      params,
    });
    return res.data;
  },

  getEmailStats: async () => {
    const res = await apiClient.get<ApiResponse<{ scheduled: number; sent: number; failed: number; total: number }>>(
      '/emails/stats'
    );
    return res.data.data;
  },

  getEmailById: async (id: string) => {
    const res = await apiClient.get<ApiResponse<EmailJob>>(`/emails/${id}`);
    return res.data.data;
  },
};
