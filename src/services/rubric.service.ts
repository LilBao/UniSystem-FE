import api from './api';
import {
  CseDefaultRubricResponse,
  RubricConfig,
  RubricVersionCreate,
  RubricVersionListResponse,
  RubricVersionResponse,
  RubricVersionUpdate,
} from '@/types';
import { mockRubricConfig } from './mockData';

export const rubricService = {
  async getCseDefault(): Promise<CseDefaultRubricResponse> {
    const response = await api.get<CseDefaultRubricResponse>('/api/v1/rubrics/cse-default');
    return response.data;
  },

  async listProjectRubrics(projectId: string): Promise<RubricVersionListResponse> {
    const response = await api.get<RubricVersionListResponse>(
      `/api/v1/projects/${projectId}/rubrics`
    );
    return response.data;
  },

  async getActiveProjectRubric(projectId: string): Promise<RubricVersionResponse> {
    const response = await api.get<RubricVersionResponse>(
      `/api/v1/projects/${projectId}/rubrics/active`
    );
    return response.data;
  },

  async createProjectRubric(
    projectId: string,
    body: RubricVersionCreate
  ): Promise<RubricVersionResponse> {
    const response = await api.post<RubricVersionResponse>(
      `/api/v1/projects/${projectId}/rubrics`,
      body
    );
    return response.data;
  },

  async applyCseDefault(projectId: string): Promise<RubricVersionResponse> {
    const response = await api.post<RubricVersionResponse>(
      `/api/v1/projects/${projectId}/rubrics/apply-cse`
    );
    return response.data;
  },

  async updateRubricVersion(
    rubricVersionId: string,
    body: RubricVersionUpdate
  ): Promise<RubricVersionResponse> {
    const response = await api.put<RubricVersionResponse>(
      `/api/v1/rubrics/${rubricVersionId}`,
      body
    );
    return response.data;
  },

  async activateRubricVersion(rubricVersionId: string): Promise<RubricVersionResponse> {
    const response = await api.post<RubricVersionResponse>(
      `/api/v1/rubrics/${rubricVersionId}/activate`
    );
    return response.data;
  },

  async deleteRubricVersion(rubricVersionId: string): Promise<void> {
    await api.delete(`/api/v1/rubrics/${rubricVersionId}`);
  },

  // Giữ lại riêng cho src/hooks/useEvaluationDetail.ts (trang /evaluations đang tạm giữ nguyên)
  async getRubricConfig(): Promise<RubricConfig> {
    return mockRubricConfig;
  },
};
