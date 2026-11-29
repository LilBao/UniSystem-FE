import axios, { AxiosInstance, AxiosResponse, AxiosError, InternalAxiosRequestConfig } from 'axios';

const api: AxiosInstance = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || '',
  timeout: Number(process.env.NEXT_PUBLIC_API_TIMEOUT_MS) || 120000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request Interceptor: Inject Bearer access_token
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('access_token');
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error: AxiosError) => {
    return Promise.reject(error);
  }
);

// Helper to extract readable message from FastAPI AppError / RequestValidationError
export function getApiErrorMessage(error: unknown, fallback = 'Đã xảy ra lỗi khi gọi API'): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | {
          message?: string;
          detail?: string | Array<{ msg?: string; loc?: Array<string | number> }>;
          details?: Array<{ msg?: string; loc?: Array<string | number> }>;
        }
      | undefined;

    if (data?.details && Array.isArray(data.details) && data.details.length > 0) {
      return data.details
        .map((d) => d.msg || 'Dữ liệu không hợp lệ')
        .join('; ');
    }
    if (data?.message) {
      return data.message;
    }
    if (typeof data?.detail === 'string') {
      return data.detail;
    }
    if (Array.isArray(data?.detail) && data.detail.length > 0) {
      return data.detail.map((d) => d.msg || 'Dữ liệu không hợp lệ').join('; ');
    }
    if (error.code === 'ECONNABORTED') {
      return 'Hết thời gian chờ phản hồi từ máy chủ.';
    }
    if (!error.response) {
      return 'Không thể kết nối tới máy chủ. Vui lòng kiểm tra Auth Service (8001) và Backend (8000).';
    }
    if (error.message) {
      return error.message;
    }
  }
  if (error instanceof Error) {
    return error.message;
  }
  return fallback;
}

// Response Interceptor: Auto-refresh token on 401 with request queue
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (err: unknown) => void;
}> = [];

function processQueue(error: unknown, token: string | null = null) {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else if (token) {
      prom.resolve(token);
    }
  });
  failedQueue = [];
}

function redirectToSignInIfNeeded() {
  if (typeof window === 'undefined') return;
  const path = window.location.pathname;
  if (
    !path.startsWith('/signin') &&
    !path.startsWith('/login') &&
    !path.startsWith('/signup') &&
    !path.startsWith('/register')
  ) {
    window.location.href = '/signin';
  }
}

api.interceptors.response.use(
  (response: AxiosResponse) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as
      | (InternalAxiosRequestConfig & { _retry?: boolean })
      | undefined;

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      typeof window !== 'undefined' &&
      !originalRequest.url?.includes('/api/v1/auth/login') &&
      !originalRequest.url?.includes('/api/v1/auth/register') &&
      !originalRequest.url?.includes('/api/v1/auth/refresh')
    ) {
      const refreshToken = localStorage.getItem('refresh_token');
      if (!refreshToken) {
        localStorage.removeItem('access_token');
        localStorage.removeItem('unisystem_user');
        redirectToSignInIfNeeded();
        return Promise.reject(new Error(getApiErrorMessage(error)));
      }

      if (isRefreshing) {
        return new Promise<string>((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((newToken) => {
          if (originalRequest.headers) {
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
          }
          return api(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshResponse = await axios.post(
          `${api.defaults.baseURL || ''}/api/v1/auth/refresh`,
          { refresh_token: refreshToken }
        );
        const { access_token, refresh_token: newRefreshToken } = refreshResponse.data;
        localStorage.setItem('access_token', access_token);
        if (newRefreshToken) {
          localStorage.setItem('refresh_token', newRefreshToken);
        }
        processQueue(null, access_token);
        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${access_token}`;
        }
        return api(originalRequest);
      } catch (refreshErr) {
        processQueue(refreshErr, null);
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        localStorage.removeItem('unisystem_user');
        redirectToSignInIfNeeded();
        return Promise.reject(new Error(getApiErrorMessage(refreshErr)));
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(new Error(getApiErrorMessage(error)));
  }
);

export default api;
