import api from './api';
import { AiSignalAnalysis } from '@/types';
import { mockAiSignal } from './mockData';

export const aiSignalService = {
  async getAiSignal(evaluationId?: string): Promise<AiSignalAnalysis> {
    try {
      const response = await api.get<AiSignalAnalysis>(
        `/api/v1/evaluations/${evaluationId || 'nhom-08'}/ai-signal`
      );
      return response.data;
    } catch {
      return mockAiSignal;
    }
  },

  async addTeacherNote(evaluationId: string, note: string): Promise<boolean> {
    try {
      await api.post(`/api/v1/evaluations/${evaluationId}/ai-signal/note`, { note });
      return true;
    } catch {
      return true;
    }
  },
};
