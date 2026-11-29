import api from './api';
import {
  GroupCreate,
  GroupListResponse,
  GroupMemberItem,
  GroupResponse,
  GroupRole,
  GroupStatus,
} from '@/types';

export const groupService = {
  async listGroups(
    projectId: string,
    params?: { status?: GroupStatus }
  ): Promise<GroupListResponse> {
    const response = await api.get<GroupListResponse>(
      `/api/v1/projects/${projectId}/groups`,
      { params }
    );
    return response.data;
  },

  async getGroup(groupId: string): Promise<GroupResponse> {
    const response = await api.get<GroupResponse>(`/api/v1/groups/${groupId}`);
    return response.data;
  },

  async createGroup(projectId: string, body: GroupCreate): Promise<GroupResponse> {
    const response = await api.post<GroupResponse>(
      `/api/v1/projects/${projectId}/groups`,
      body
    );
    return response.data;
  },

  async addMember(
    groupId: string,
    body: { user_id: string; role: GroupRole }
  ): Promise<GroupMemberItem> {
    const response = await api.post<GroupMemberItem>(
      `/api/v1/groups/${groupId}/members`,
      body
    );
    return response.data;
  },

  async updateMemberRole(
    groupId: string,
    userId: string,
    role: GroupRole
  ): Promise<GroupMemberItem> {
    const response = await api.patch<GroupMemberItem>(
      `/api/v1/groups/${groupId}/members/${userId}`,
      { role }
    );
    return response.data;
  },

  async removeMember(groupId: string, userId: string): Promise<void> {
    await api.delete(`/api/v1/groups/${groupId}/members/${userId}`);
  },
};
