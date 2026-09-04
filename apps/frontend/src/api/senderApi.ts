// apps/frontend/src/api/senderApi.ts
import { apiClient } from './client.js';
import { ApiResponse, Sender } from '../types/index.js';

export const senderApi = {
  getSenders: async (): Promise<Sender[]> => {
    const res = await apiClient.get<ApiResponse<Sender[]>>('/senders');
    return res.data.data;
  },

  createSender: async (data: Partial<Sender>): Promise<Sender> => {
    const res = await apiClient.post<ApiResponse<Sender>>('/senders', data);
    return res.data.data;
  },

  updateSender: async (id: string, data: Partial<Sender>): Promise<Sender> => {
    const res = await apiClient.put<ApiResponse<Sender>>(`/senders/${id}`, data);
    return res.data.data;
  },
};
