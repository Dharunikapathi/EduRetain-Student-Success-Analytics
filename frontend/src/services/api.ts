import axios from 'axios';
import { useAuthStore } from '../store/authStore';

const api = axios.create({
  baseURL: '/api/v1',
  timeout: 30000,
});

// Inject JWT token
api.interceptors.request.use((config) => {
  const stored = localStorage.getItem('auth-store');
  if (stored) {
    try {
      const parsed = JSON.parse(stored);
      const token = parsed?.state?.token;
      if (token) config.headers.Authorization = `Bearer ${token}`;
    } catch {}
  }
  return config;
});

// Redirect to login on 401 Unauthorized (except on login requests)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config?.url?.includes('/auth/login')) {
      useAuthStore.getState().clearAuth();
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// ─── Auth ──────────────────────────────────────────────────────
export const apiService = {
  login: async (email: string, password: string) => {
    const { data } = await api.post('/auth/login', { email, password });
    return data;
  },
  getMe: async () => {
    const { data } = await api.get('/auth/me');
    return data;
  },

  // ─── Dashboard ───────────────────────────────────────────────
  getDashboardStats: async () => {
    const { data } = await api.get('/dashboard/stats');
    return data;
  },
  getRiskDistribution: async () => {
    const { data } = await api.get('/dashboard/risk-distribution');
    return data;
  },
  getWeeklyTrend: async () => {
    const { data } = await api.get('/dashboard/weekly-trend');
    return data;
  },
  getEngagementTrend: async () => {
    const { data } = await api.get('/dashboard/engagement-trend');
    return data;
  },
  getCoursePerformance: async () => {
    const { data } = await api.get('/dashboard/course-performance');
    return data;
  },

  // ─── Students ────────────────────────────────────────────────
  getStudents: async (params: Record<string, any>) => {
    const { data } = await api.get('/students', { params });
    return data;
  },
  getStudentDetail: async (id: string | number) => {
    const { data } = await api.get(`/students/${id}/detail`);
    return data;
  },

  // ─── Alerts ──────────────────────────────────────────────────
  getAlerts: async (params: Record<string, any>) => {
    const { data } = await api.get('/alerts', { params });
    return data;
  },
  resolveAlert: async (id: string | number) => {
    const { data } = await api.patch(`/alerts/${id}`, { is_resolved: true });
    return data;
  },

  // ─── Interventions ───────────────────────────────────────────
  getInterventions: async (params: Record<string, any>) => {
    const { data } = await api.get('/interventions', { params });
    return data;
  },
  createIntervention: async (payload: Record<string, any>) => {
    const { data } = await api.post('/interventions', payload);
    return data;
  },
  updateIntervention: async (id: string | number, payload: Record<string, any>) => {
    const { data } = await api.patch(`/interventions/${id}`, payload);
    return data;
  },

  // ─── Peer Groups ─────────────────────────────────────────────
  getPeerGroups: async (params: Record<string, any>) => {
    const { data } = await api.get('/peer-groups', { params });
    return data;
  },

  // ─── Reports ─────────────────────────────────────────────────
  generateReport: async (payload: Record<string, any>) => {
    const { data } = await api.post('/reports/generate', payload);
    return data;
  },
  getAtRiskReportData: async () => {
    const { data } = await api.get('/reports/at-risk/data');
    return data;
  },
  getCoursePerfReportData: async () => {
    const { data } = await api.get('/reports/course-performance/data');
    return data;
  },
  getInterventionEffReportData: async () => {
    const { data } = await api.get('/reports/intervention-effectiveness/data');
    return data;
  },
  getStudentProgressReportData: async (studentId?: number) => {
    const { data } = await api.get('/reports/student-progress/data', { params: { student_id: studentId } });
    return data;
  },

  // ─── Upload ──────────────────────────────────────────────────
  uploadData: async (file: File, dataType: string) => {
    const form = new FormData();
    form.append('files', file);
    const { data } = await api.post('/upload/dataset', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },
  uploadDataset: async (formData: FormData, autoTrain: boolean = false) => {
    const { data } = await api.post(`/upload/dataset?auto_train=${autoTrain}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  // ─── Training ────────────────────────────────────────────────
  triggerTraining: async () => {
    const { data } = await api.post('/training/trigger');
    return data;
  },
  getTrainingStatus: async () => {
    const { data } = await api.get('/training/status');
    return data;
  },

  // ─── Users Management ────────────────────────────────────────
  getUsers: async (params?: Record<string, any>) => {
    const { data } = await api.get('/users', { params });
    return data;
  },
  createUser: async (payload: Record<string, any>) => {
    const { data } = await api.post('/users', payload);
    return data;
  },
  updateUser: async (id: number | string, payload: Record<string, any>) => {
    const { data } = await api.put(`/users/${id}`, payload);
    return data;
  },
  deleteUser: async (id: number | string) => {
    const { data } = await api.delete(`/users/${id}`);
    return data;
  },

  // ─── Meetings ────────────────────────────────────────────────
  getMeetings: async () => {
    const { data } = await api.get('/meetings');
    return data;
  },
  scheduleMeeting: async (payload: Record<string, any>) => {
    const { data } = await api.post('/meetings', payload);
    return data;
  },
  updateMeeting: async (id: number | string, payload: Record<string, any>) => {
    const { data } = await api.patch(`/meetings/${id}`, payload);
    return data;
  },

  // ─── Messages ────────────────────────────────────────────────
  getMessages: async (contactId: number | string) => {
    const { data } = await api.get('/messages', { params: { contact_id: contactId } });
    return data;
  },
  sendMessage: async (payload: Record<string, any>) => {
    const { data } = await api.post('/messages', payload);
    return data;
  },
  getContacts: async () => {
    const { data } = await api.get('/messages/contacts');
    return data;
  },
  markMessagesRead: async (senderId: number | string) => {
    const { data } = await api.patch('/messages/read', null, { params: { sender_id: senderId } });
    return data;
  },

  // ─── Notifications ───────────────────────────────────────────
  getNotifications: async () => {
    const { data } = await api.get('/notifications');
    return data;
  },
  markNotificationRead: async (id: number | string) => {
    const { data } = await api.post(`/notifications/${id}/read`);
    return data;
  },
  markAllNotificationsRead: async () => {
    const { data } = await api.post('/notifications/mark-all-read');
    return data;
  },
};

export default api;
