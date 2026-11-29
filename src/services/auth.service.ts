import api from './api';
import {
  RegisterRequest,
  LoginRequest,
  RefreshTokenRequest,
  ChangePasswordRequest,
  AuthTokenResponse,
  UserProfileResponse,
  UserResponse,
  PermissionMatrixResponse,
  PermissionCheckRequest,
  PermissionCheckResponse,
  UpdateGlobalRoleRequest,
} from '@/types';

const STORAGE_ACCESS_TOKEN = 'access_token';
const STORAGE_REFRESH_TOKEN = 'refresh_token';
const STORAGE_USER_PROFILE = 'unisystem_user';

export const authService = {
  async register(body: RegisterRequest): Promise<AuthTokenResponse> {
    const response = await api.post<AuthTokenResponse>('/api/v1/auth/register', body);
    this.persistTokens(response.data);
    return response.data;
  },

  async login(body: LoginRequest): Promise<AuthTokenResponse> {
    const response = await api.post<AuthTokenResponse>('/api/v1/auth/login', body);
    this.persistTokens(response.data);
    return response.data;
  },

  async refreshToken(body: RefreshTokenRequest): Promise<AuthTokenResponse> {
    const response = await api.post<AuthTokenResponse>('/api/v1/auth/refresh', body);
    this.persistTokens(response.data);
    return response.data;
  },

  async getMe(): Promise<UserResponse> {
    const response = await api.get<UserResponse>('/api/v1/auth/me');
    return response.data;
  },

  async changePassword(body: ChangePasswordRequest): Promise<UserResponse> {
    const response = await api.post<UserResponse>('/api/v1/auth/change-password', body);
    return response.data;
  },

  async getPermissionMatrix(): Promise<PermissionMatrixResponse> {
    const response = await api.get<PermissionMatrixResponse>(
      '/api/v1/auth/permissions/matrix'
    );
    return response.data;
  },

  async checkPermission(body: PermissionCheckRequest): Promise<PermissionCheckResponse> {
    const response = await api.post<PermissionCheckResponse>(
      '/api/v1/auth/permissions/check',
      body
    );
    return response.data;
  },

  async listUsers(params?: { limit?: number; offset?: number }): Promise<UserResponse[]> {
    const response = await api.get<UserResponse[]>('/api/v1/auth/users', { params });
    return response.data;
  },

  async getUserById(userId: string): Promise<UserResponse> {
    const response = await api.get<UserResponse>(`/api/v1/auth/users/${userId}`);
    return response.data;
  },

  async updateUserGlobalRole(
    userId: string,
    body: UpdateGlobalRoleRequest
  ): Promise<UserResponse> {
    const response = await api.patch<UserResponse>(
      `/api/v1/auth/users/${userId}/role`,
      body
    );
    return response.data;
  },

  persistTokens(tokenData: AuthTokenResponse) {
    if (typeof window === 'undefined') return;
    localStorage.setItem(STORAGE_ACCESS_TOKEN, tokenData.access_token);
    localStorage.setItem(STORAGE_REFRESH_TOKEN, tokenData.refresh_token);
  },

  persistProfile(profile: UserProfileResponse) {
    if (typeof window === 'undefined') return;
    localStorage.setItem(STORAGE_USER_PROFILE, JSON.stringify(profile));
  },

  getStoredProfile(): UserProfileResponse | null {
    if (typeof window === 'undefined') return null;
    try {
      const raw = localStorage.getItem(STORAGE_USER_PROFILE);
      return raw ? (JSON.parse(raw) as UserProfileResponse) : null;
    } catch {
      return null;
    }
  },

  hasToken(): boolean {
    if (typeof window === 'undefined') return false;
    return Boolean(localStorage.getItem(STORAGE_ACCESS_TOKEN));
  },

  logout() {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(STORAGE_ACCESS_TOKEN);
    localStorage.removeItem(STORAGE_REFRESH_TOKEN);
    localStorage.removeItem(STORAGE_USER_PROFILE);
  },
};
