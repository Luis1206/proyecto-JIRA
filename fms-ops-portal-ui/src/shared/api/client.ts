import axios from 'axios';

export const apiClient = axios.create({
  baseURL: '/api/v1',
  withCredentials: true,
  headers: {
    'X-FMS-Workspace': '1',
  },
});

export interface ApiErrorPayload {
  status: number;
  code: string;
  message: string;
  fieldErrors?: Record<string, string> | null;
}

export function extractErrorMessage(err: unknown, fallback = 'Error inesperado'): string {
  if (axios.isAxiosError<ApiErrorPayload>(err)) {
    return err.response?.data?.message || fallback;
  }
  return fallback;
}
