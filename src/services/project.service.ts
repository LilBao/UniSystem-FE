import api from './api';
import { ProjectCreate, ProjectResponse, ProjectStatus } from '@/types';

export const projectService = {
  async getProjectByCourse(courseId: string): Promise<ProjectResponse> {
    const response = await api.get<ProjectResponse>(`/api/v1/courses/${courseId}/project`);
    return response.data;
  },

  async getProject(projectId: string): Promise<ProjectResponse> {
    const response = await api.get<ProjectResponse>(`/api/v1/projects/${projectId}`);
    return response.data;
  },

  async createProject(courseId: string, body: ProjectCreate): Promise<ProjectResponse> {
    const response = await api.post<ProjectResponse>(
      `/api/v1/courses/${courseId}/project`,
      body
    );
    return response.data;
  },

  async updateProjectStatus(
    projectId: string,
    status: ProjectStatus
  ): Promise<ProjectResponse> {
    const response = await api.patch<ProjectResponse>(
      `/api/v1/projects/${projectId}/status`,
      { status }
    );
    return response.data;
  },
};
