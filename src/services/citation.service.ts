import api from './api';
import { CitationClaim } from '@/types';
import { mockCitations } from './mockData';

export const citationService = {
  async getCitations(evaluationId?: string): Promise<CitationClaim[]> {
    try {
      const response = await api.get<CitationClaim[]>(
        `/api/v1/evaluations/${evaluationId || 'nhom-08'}/citations`
      );
      return response.data;
    } catch {
      return mockCitations;
    }
  },

  async markViewed(claimId: string): Promise<boolean> {
    try {
      await api.patch(`/api/v1/citations/${claimId}/review`, { viewed: true });
      return true;
    } catch {
      return true;
    }
  },

  async addNote(claimId: string, note: string): Promise<boolean> {
    try {
      await api.post(`/api/v1/citations/${claimId}/note`, { note });
      return true;
    } catch {
      return true;
    }
  },
};
