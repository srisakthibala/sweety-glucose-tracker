import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import type { ApiResponse, AuthResponse, Reading, PaginatedResponse, DailyReport, MonthReport } from '../types';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = localStorage.getItem('token');
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiResponse<unknown>>) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  register: (name: string, email: string, password: string) =>
    api.post<ApiResponse<AuthResponse>>('/auth/register', { name, email, password }),

  login: (email: string, password: string) =>
    api.post<ApiResponse<AuthResponse>>('/auth/login', { email, password }),

  me: () => api.get<ApiResponse<{ user: AuthResponse['user'] }>>('/auth/me'),
};

export const readingsApi = {
  list: (params?: { date?: string; page?: number; limit?: number; sortBy?: string; sortOrder?: string }) =>
    api.get<ApiResponse<PaginatedResponse<Reading>>>('/readings', { params }),

  get: (id: string) => api.get<ApiResponse<Reading>>(`/readings/${id}`),

  create: (data: { date: string; slot: string; value: number }) =>
    api.post<ApiResponse<Reading>>('/readings', data),

  update: (id: string, data: Partial<{ date: string; slot: string; value: number }>) =>
    api.put<ApiResponse<Reading>>(`/readings/${id}`, data),

  delete: (id: string) => api.delete<ApiResponse<void>>(`/readings/${id}`),
};

export const reportsApi = {
  daily: (date: string) => api.get<ApiResponse<DailyReport>>('/reports/daily', { params: { date } }),

  monthToDate: (date: string) => api.get<ApiResponse<MonthReport>>('/reports/month-to-date', { params: { date } }),

  previousMonth: (date?: string) => api.get<ApiResponse<MonthReport>>('/reports/previous-month', { params: { date } }),
};

export default api;