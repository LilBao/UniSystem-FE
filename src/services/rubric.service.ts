import api from './api';
import { RubricConfig } from '@/types';
import { mockRubricConfig } from './mockData';

export const rubricService = {
  async getRubricConfig(): Promise<RubricConfig> {
    try {
      const response = await api.get<RubricConfig>('/api/v1/rubrics/active');
      return response.data;
    } catch {
      return mockRubricConfig;
    }
  },

  async saveRubricConfig(config: RubricConfig): Promise<RubricConfig> {
    try {
      const response = await api.post<RubricConfig>('/api/v1/rubrics', config);
      return response.data;
    } catch {
      return config;
    }
  },
};
