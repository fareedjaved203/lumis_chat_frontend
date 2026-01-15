import axios from 'axios';

const API_URL = 'http://localhost:3000/api';

const api = axios.create({
  baseURL: API_URL,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const authAPI = {
  login: (email: string, password: string) =>
    api.post('/auth/login', { email, password }),
};

export const chatAPI = {
  getConversations: () => api.get('/chat/conversations'),
  getConversation: (otherUserId: string, page: number = 1) =>
    api.get(`/chat/conversations/${otherUserId}`, { params: { page } }),
  markAsRead: (senderId: string) => api.post(`/chat/mark-read/${senderId}`),
  getUnreadCount: (senderId: string) => api.get(`/chat/unread/${senderId}`),
};

export const userAPI = {
  getAllUsers: () => api.get('/users'),
  getChatUsers: (search?: string, page: number = 1, limit: number = 10) => 
    api.get('/users/chat/available', { params: { search, page, limit } }),
  getOnlineUsers: () => api.get('/users/online'),
};

export default api;
