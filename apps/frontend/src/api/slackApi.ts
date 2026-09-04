// apps/frontend/src/api/slackApi.ts
import { apiClient } from './client.js';
import { ApiResponse, SlackStatus } from '../types/index.js';

export const slackApi = {
  getStatus: async (): Promise<SlackStatus> => {
    const res = await apiClient.get<ApiResponse<SlackStatus>>('/slack/status');
    return res.data.data;
  },

  disconnect: async (): Promise<void> => {
    await apiClient.post('/slack/disconnect');
  },
};
