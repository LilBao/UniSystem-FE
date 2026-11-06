import api from './api';
import { CodeAuditClaim } from '@/types';
import { mockCodeAuditClaims } from './mockData';

export const codeAuditService = {
  async getCodeAuditClaims(evaluationId?: string): Promise<CodeAuditClaim[]> {
    try {
      const response = await api.get<CodeAuditClaim[]>(
        `/api/v1/evaluations/${evaluationId || 'nhom-08'}/code-audit`
      );
      return response.data;
    } catch {
      return mockCodeAuditClaims;
    }
  },

  async requestClarification(claimId: string, message: string): Promise<boolean> {
    try {
      await api.post(`/api/v1/code-audit/${claimId}/request-clarify`, { message });
      return true;
    } catch {
      return true;
    }
  },

  async markVerified(claimId: string): Promise<boolean> {
    try {
      await api.patch(`/api/v1/code-audit/${claimId}/verify`, { verified: true });
      return true;
    } catch {
      return true;
    }
  },
};
