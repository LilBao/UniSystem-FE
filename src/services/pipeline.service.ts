import api from './api';
import {
  PipelineRunResponse,
  VisualGraphResponse,
  GraphFilterMode,
  Pipeline1DetailResult,
  Pipeline2DetailResult,
} from '@/types';

export const pipelineService = {
  async getPipeline1Results(submissionId: string): Promise<Pipeline1DetailResult> {
    const response = await api.get<Pipeline1DetailResult>(
      `/api/v1/submissions/${submissionId}/pipelines/p1/results`
    );
    return response.data;
  },

  async runPipeline1(
    submissionId: string,
    config?: { scoring_method?: string }
  ): Promise<PipelineRunResponse> {
    const response = await api.post<PipelineRunResponse>(
      `/api/v1/submissions/${submissionId}/pipelines/p1`,
      config
    );
    return response.data;
  },

  async runPipeline2(submissionId: string): Promise<PipelineRunResponse> {
    const response = await api.post<PipelineRunResponse>(
      `/api/v1/submissions/${submissionId}/pipelines/p2`
    );
    return response.data;
  },

  async getPipeline2Results(submissionId: string): Promise<Pipeline2DetailResult> {
    const response = await api.get<Pipeline2DetailResult>(
      `/api/v1/submissions/${submissionId}/pipelines/p2/results`
    );
    return response.data;
  },

  async runPipeline3(submissionId: string): Promise<PipelineRunResponse> {
    const response = await api.post<PipelineRunResponse>(
      `/api/v1/submissions/${submissionId}/pipelines/p3`
    );
    return response.data;
  },

  async getPipeline3Graph(
    submissionId: string,
    params?: { filter?: GraphFilterMode; min_importance?: number }
  ): Promise<VisualGraphResponse> {
    const filter = params?.filter ?? 'all';
    const minImportance = params?.min_importance ?? 0;
    const response = await api.get<VisualGraphResponse>(
      `/api/v1/submissions/${submissionId}/pipelines/p3/graph`,
      {
        params: {
          filter,
          min_importance: minImportance,
        },
      }
    );
    return response.data;
  },
};
