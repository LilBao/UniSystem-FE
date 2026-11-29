import api from './api';
import {
  BackendUser,
  BackendUserListResponse,
  GlobalRole,
  UserMembershipsResponse,
} from '@/types';

export const userService = {
  async getMe(): Promise<BackendUser> {
    const response = await api.get<BackendUser>('/api/v1/users/me');
    return response.data;
  },

  async getMyMemberships(): Promise<UserMembershipsResponse> {
    const response = await api.get<UserMembershipsResponse>('/api/v1/users/me/memberships');
    return response.data;
  },

  async listUsers(params?: {
    q?: string;
    global_role?: GlobalRole;
    is_active?: boolean;
    limit?: number;
    offset?: number;
  }): Promise<BackendUserListResponse> {
    const response = await api.get<BackendUserListResponse>('/api/v1/users', { params });
    return response.data;
  },

  async updateUser(
    userId: string,
    body: { display_name?: string; global_role?: GlobalRole; is_active?: boolean }
  ): Promise<BackendUser> {
    const response = await api.patch<BackendUser>(`/api/v1/users/${userId}`, body);
    return response.data;
  },
};
