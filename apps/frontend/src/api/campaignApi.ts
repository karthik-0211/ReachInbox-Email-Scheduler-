// apps/frontend/src/api/campaignApi.ts
import { apiClient } from './client.js';
import { ApiResponse, Campaign, LeadParseResult } from '../types/index.js';

export interface CreateCampaignPayload {
  name?: string;
  subject: string;
  body: string;
  senderId: string;
  startTime: string;
  delaySeconds: number;
  hourlyLimit?: number;
  recipients: Array<{ email: string; name?: string; company?: string }>;
}

export const campaignApi = {
  createCampaign: async (payload: CreateCampaignPayload) => {
    const res = await apiClient.post<ApiResponse<any>>('/campaigns', payload);
    return res.data.data;
  },

  getCampaigns: async (page = 1, limit = 20) => {
    const res = await apiClient.get<ApiResponse<Campaign[]>>('/campaigns', {
      params: { page, limit },
    });
    return res.data;
  },

  getCampaignById: async (id: string) => {
    const res = await apiClient.get<ApiResponse<Campaign>>(`/campaigns/${id}`);
    return res.data.data;
  },

  parseLeads: async (content: string): Promise<LeadParseResult> => {
    const res = await apiClient.post<ApiResponse<LeadParseResult>>('/campaigns/parse-leads', { content });
    return res.data.data;
  },
};
