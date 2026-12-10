import axios from 'axios';
import type { Job, LogEntry } from '@/types/dashboard';

// Use Vite proxy - requests to /api will be forwarded to backend
const API_BASE_URL = import.meta.env.VITE_API_URL || '';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
  timeout: 30000,
});

// ============ JOBS API ============
export const jobsApi = {
  getAll: (): Promise<Job[]> => 
    apiClient.get('/api/jobs').then(res => res.data),
  
  getById: (jobId: string): Promise<Job> => 
    apiClient.get(`/api/jobs/${jobId}`).then(res => res.data),
  
  trigger: (jobId: string, params?: Record<string, any>): Promise<any> => {
    const qs = params
      ? '?' + new URLSearchParams(Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)]))).toString()
      : '';
    return apiClient.post(`/api/jobs/${jobId}/run-now${qs}`).then(res => res.data);
  },
  
  toggle: (jobId: string, enabled: boolean): Promise<Job> => 
    apiClient.post(`/api/jobs/${jobId}/toggle?enabled=${enabled}`).then(res => res.data),
  
  updateSchedule: (jobId: string, intervalMinutes: number): Promise<any> => 
    apiClient.post(`/api/jobs/${jobId}/schedule?interval_minutes=${intervalMinutes}`).then(res => res.data),
};

// ============ LOGS API ============
export const logsApi = {
  getRecent: (limit: number = 20): Promise<LogEntry[]> => 
    apiClient.get(`/api/logs?limit=${limit}`).then(res => res.data),
  
  getByJobId: (jobId: string, limit: number = 20): Promise<LogEntry[]> => 
    apiClient.get(`/api/logs?job_id=${jobId}&limit=${limit}`).then(res => res.data),
};

// Response interceptor for error handling
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    // TOCI Portal: Portal-Anmeldung abgelaufen → 401 mit login_url → zur Portal-Anmeldung.
    const loginUrl = error.response?.status === 401 ? error.response.data?.login_url : undefined;
    if (typeof loginUrl === 'string' && loginUrl.startsWith('https://portal.toci-lan.app/login?')) {
      window.location.assign(loginUrl);
      return new Promise(() => {});
    }
    if (error.response) {
      console.error(`[API] Error ${error.response.status}:`, error.response.data);
    } else if (error.request) {
      console.error('[API] No response received:', error.message);
    } else {
      console.error('[API] Error:', error.message);
    }
    return Promise.reject(error);
  }
);

export default apiClient;
