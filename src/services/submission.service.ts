import api from './api';
import {
  SubmissionCreate,
  SubmissionResponse,
  SubmissionListResponse,
  SubmissionDetailResponse,
  ArtifactCreate,
  ArtifactResponse,
  PipelineRunResponse,
  BackendSubmissionStatus,
} from '@/types';

export const submissionService = {
  async createSubmission(
    body: SubmissionCreate,
    idempotencyKey?: string
  ): Promise<SubmissionResponse> {
    const headers = idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined;
    const response = await api.post<SubmissionResponse>('/api/v1/submissions', body, {
      headers,
    });
    return response.data;
  },

  async listProjectSubmissions(
    projectId: string,
    params?: {
      group_id?: string;
      status?: BackendSubmissionStatus;
      limit?: number;
      offset?: number;
    }
  ): Promise<SubmissionListResponse> {
    const response = await api.get<SubmissionListResponse>(
      `/api/v1/projects/${projectId}/submissions`,
      { params }
    );
    return response.data;
  },

  async listGroupSubmissions(
    groupId: string,
    params?: { limit?: number; offset?: number }
  ): Promise<SubmissionListResponse> {
    const response = await api.get<SubmissionListResponse>(
      `/api/v1/groups/${groupId}/submissions`,
      { params }
    );
    return response.data;
  },

  async getSubmissionDetail(submissionId: string): Promise<SubmissionDetailResponse> {
    const response = await api.get<SubmissionDetailResponse>(
      `/api/v1/submissions/${submissionId}`
    );
    return response.data;
  },

  async registerArtifact(
    submissionId: string,
    body: ArtifactCreate
  ): Promise<ArtifactResponse> {
    const response = await api.post<ArtifactResponse>(
      `/api/v1/submissions/${submissionId}/artifacts`,
      body
    );
    return response.data;
  },

  async submitSubmission(submissionId: string): Promise<PipelineRunResponse> {
    const response = await api.post<PipelineRunResponse>(
      `/api/v1/submissions/${submissionId}/submit`
    );
    return response.data;
  },

  async resubmitSubmission(
    submissionId: string,
    body?: { submitted_by_user_id?: string; rubric_version_id?: string },
    idempotencyKey?: string
  ): Promise<SubmissionResponse> {
    const headers = idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined;
    const response = await api.post<SubmissionResponse>(
      `/api/v1/submissions/${submissionId}/resubmit`,
      body || {},
      { headers }
    );
    return response.data;
  },

  async archiveSubmission(submissionId: string): Promise<SubmissionResponse> {
    const response = await api.post<SubmissionResponse>(
      `/api/v1/submissions/${submissionId}/archive`
    );
    return response.data;
  },
};
