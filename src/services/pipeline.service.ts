import api from './api';
import {
  PipelineRunResponse,
  VisualGraphResponse,
  GraphFilterMode,
  Pipeline1DetailResult,
  Pipeline2DetailResult,
  Pipeline3DetailResult,
  Pipeline4DetailResult,
  InstructorNotesResponse,
  DefenseQuestionsResponse,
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
    config?: { scoring_method?: string; force_rerun?: boolean }
  ): Promise<PipelineRunResponse> {
    const response = await api.post<PipelineRunResponse>(
      `/api/v1/submissions/${submissionId}/pipelines/p1`,
      config
    );
    return response.data;
  },

  async generateMoreDefenseQuestions(
    submissionId: string,
    body?: { count?: number; criterion_code?: string | null; focus_note?: string | null }
  ): Promise<DefenseQuestionsResponse> {
    const response = await api.post<DefenseQuestionsResponse>(
      `/api/v1/submissions/${submissionId}/pipelines/p1/defense-questions`,
      body || { count: 3 }
    );
    return response.data;
  },

  async addManualDefenseQuestion(
    submissionId: string,
    body: {
      topic: string;
      related_criterion_code?: string | null;
      page_no?: number | null;
      section_title?: string | null;
      question: string;
      expected_points?: string;
    }
  ): Promise<DefenseQuestionsResponse> {
    const response = await api.post<DefenseQuestionsResponse>(
      `/api/v1/submissions/${submissionId}/pipelines/p1/defense-questions/manual`,
      body
    );
    return response.data;
  },

  async deleteDefenseQuestion(
    submissionId: string,
    questionIndex: number
  ): Promise<DefenseQuestionsResponse> {
    const response = await api.delete<DefenseQuestionsResponse>(
      `/api/v1/submissions/${submissionId}/pipelines/p1/defense-questions/${questionIndex}`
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

  async runPipeline3(
    submissionId: string,
    config?: { force_rerun?: boolean }
  ): Promise<PipelineRunResponse> {
    const response = await api.post<PipelineRunResponse>(
      `/api/v1/submissions/${submissionId}/pipelines/p3`,
      config
    );
    return response.data;
  },

  async getPipeline3Results(submissionId: string): Promise<Pipeline3DetailResult | null> {
    const response = await api.get<Pipeline3DetailResult | null>(
      `/api/v1/submissions/${submissionId}/pipelines/p3/results`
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

  async runPipeline4(
    submissionId: string,
    config?: { force_rerun?: boolean; use_llm_audit?: boolean }
  ): Promise<PipelineRunResponse> {
    const response = await api.post<PipelineRunResponse>(
      `/api/v1/submissions/${submissionId}/pipelines/p4`,
      config
    );
    return response.data;
  },

  async getPipeline4Results(submissionId: string): Promise<Pipeline4DetailResult | null> {
    const response = await api.get<Pipeline4DetailResult | null>(
      `/api/v1/submissions/${submissionId}/pipelines/p4/results`
    );
    return response.data;
  },

  async addPipeline4Note(
    submissionId: string,
    body: { note: string; segment_id?: string | null; author_name?: string | null }
  ): Promise<InstructorNotesResponse> {
    const response = await api.post<InstructorNotesResponse>(
      `/api/v1/submissions/${submissionId}/pipelines/p4/notes`,
      body
    );
    return response.data;
  },

  async deletePipeline4Note(
    submissionId: string,
    noteId: string
  ): Promise<InstructorNotesResponse> {
    const response = await api.delete<InstructorNotesResponse>(
      `/api/v1/submissions/${submissionId}/pipelines/p4/notes/${noteId}`
    );
    return response.data;
  },
};
