// apps/frontend/src/api/authApi.ts
import { apiClient } from './client.js';
import { ApiResponse, User } from '../types/index.js';

export const authApi = {
  getMe: async (): Promise<User> => {
    const res = await apiClient.get<ApiResponse<User>>('/auth/me');
    return res.data.data;
  },

  demoLogin: async (): Promise<{ user: User; token: string }> => {
    const res = await apiClient.post<ApiResponse<{ user: User; token: string }>>('/auth/demo');
    return res.data.data;
  },

  logout: async (): Promise<void> => {
    await apiClient.post('/auth/logout');
  },
};
