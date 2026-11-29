import api from './api';
import {
  CourseCreate,
  CourseListResponse,
  CourseMemberItem,
  CourseMemberListResponse,
  CourseResponse,
  CourseRole,
  CourseStatus,
} from '@/types';

export const courseService = {
  async listCourses(params?: {
    term?: string;
    status?: CourseStatus;
    member_user_id?: string;
    limit?: number;
    offset?: number;
  }): Promise<CourseListResponse> {
    const response = await api.get<CourseListResponse>('/api/v1/courses', { params });
    return response.data;
  },

  async getCourse(courseId: string): Promise<CourseResponse> {
    const response = await api.get<CourseResponse>(`/api/v1/courses/${courseId}`);
    return response.data;
  },

  async createCourse(body: CourseCreate): Promise<CourseResponse> {
    const response = await api.post<CourseResponse>('/api/v1/courses', body);
    return response.data;
  },

  async listMembers(courseId: string): Promise<CourseMemberListResponse> {
    const response = await api.get<CourseMemberListResponse>(
      `/api/v1/courses/${courseId}/members`
    );
    return response.data;
  },

  async addMember(
    courseId: string,
    body: { user_id: string; role: CourseRole }
  ): Promise<CourseMemberItem> {
    const response = await api.post<CourseMemberItem>(
      `/api/v1/courses/${courseId}/members`,
      body
    );
    return response.data;
  },

  async updateMemberRole(
    courseId: string,
    userId: string,
    role: CourseRole
  ): Promise<CourseMemberItem> {
    const response = await api.patch<CourseMemberItem>(
      `/api/v1/courses/${courseId}/members/${userId}`,
      { role }
    );
    return response.data;
  },

  async removeMember(courseId: string, userId: string): Promise<void> {
    await api.delete(`/api/v1/courses/${courseId}/members/${userId}`);
  },
};
