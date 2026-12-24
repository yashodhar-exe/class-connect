import axios from 'axios';
const rawApiUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
export const API_BASE_URL = rawApiUrl
    ? (rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl}/api`)
    : 'http://localhost:5000/api';
export const api = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        'Content-Type': 'application/json',
    },
});
// Request interceptor to attach JWT auth token
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('classconnect_token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
}, (error) => Promise.reject(error));
// Response interceptor to catch token expiration and network errors
api.interceptors.response.use((response) => response, (error) => {
    const message = error.response?.data?.message || error.message || 'Something went wrong';
    const requestUrl = error.config?.url || '';
    const isDriveEndpoint = requestUrl.includes('/google-drive/');
    const isDriveAuthError = Boolean(error.response?.data?.requiresDriveReconnect);
    if (error.response?.status === 401 && !isDriveEndpoint && !isDriveAuthError) {
        // Don't auto-redirect if already on auth routes
        if (!window.location.pathname.startsWith('/login') && !window.location.pathname.startsWith('/register')) {
            localStorage.removeItem('classconnect_token');
            localStorage.removeItem('classconnect_user');
            window.location.href = '/login?session_expired=true';
        }
    }
    const wrappedError = new Error(message);
    wrappedError.response = error.response;
    wrappedError.requiresDriveReconnect = isDriveAuthError;
    return Promise.reject(wrappedError);
});
export const adminApi = {
    getStats: () => api.get('/admin/stats'),
    getPendingUsers: () => api.get('/admin/pending-users'),
    getUsers: (params) => api.get('/admin/users', { params }),
    approveUser: (userId, notes) => api.post(`/admin/approve-user/${userId}`, { notes }),
    rejectUser: (userId, reason) => api.post(`/admin/reject-user/${userId}`, { reason }),
    updateUserStatus: (userId, status, notes) => api.put(`/admin/user-status/${userId}`, { status, notes }),
    postAnnouncement: (title, message) => api.post('/admin/announcements', { title, message }),
};
