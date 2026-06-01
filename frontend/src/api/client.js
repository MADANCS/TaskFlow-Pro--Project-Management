// ═══════════════════════════════════════════════════════
// TaskFlow Pro — API Client (TanStack Query compatible)
// ═══════════════════════════════════════════════════════

class ApiClient {
  constructor() {
    this.baseUrl = import.meta.env.VITE_API_URL || '/api';
    this.token = localStorage.getItem('taskflow_token');
  }

  setToken(token) {
    this.token = token;
    localStorage.setItem('taskflow_token', token);
  }

  clearToken() {
    this.token = null;
    localStorage.removeItem('taskflow_token');
    localStorage.removeItem('taskflow_user');
    localStorage.removeItem('taskflow_refresh');
  }

  getUser() {
    const data = localStorage.getItem('taskflow_user');
    return data ? JSON.parse(data) : null;
  }

  setUser(user) {
    localStorage.setItem('taskflow_user', JSON.stringify(user));
  }

  isAuthenticated() {
    return !!this.token;
  }

  async request(endpoint, options = {}) {
    const url = `${this.baseUrl}${endpoint}`;
    const headers = {
      'Content-Type': 'application/json',
      ...(this.token && { Authorization: `Bearer ${this.token}` }),
      ...options.headers,
    };

    try {
      const response = await fetch(url, { ...options, headers });

      if (response.status === 401) {
        const refreshToken = localStorage.getItem('taskflow_refresh');
        
        // Prevent infinite loops if refresh itself fails with 401
        if (refreshToken && endpoint !== '/users/refresh-token') {
          try {
            const refreshRes = await fetch(`${this.baseUrl}/users/refresh-token`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ refreshToken }),
            });

            if (refreshRes.ok) {
              const { token, refreshToken: newRefreshToken } = await refreshRes.json();
              
              // Update tokens
              this.setToken(token);
              if (newRefreshToken) {
                localStorage.setItem('taskflow_refresh', newRefreshToken);
              }

              // Retry original request with new token
              const retryHeaders = { ...headers, Authorization: `Bearer ${token}` };
              const retry = await fetch(url, { ...options, headers: retryHeaders });
              const retryData = await retry.json();
              
              if (!retry.ok) throw new Error(retryData.error || 'Retry request failed');
              return retryData;
            } else if (refreshRes.status === 403) {
              // 🚨 Theft detection or expired - force logout
              const errorData = await refreshRes.json();
              console.error('REFRESH_ERROR:', errorData.error);
            }
          } catch (err) {
            console.error('Refresh token process failed:', err);
          }
        }
        
        // Clear everything and redirect to login
        this.clearToken();
        if (window.location.pathname !== '/login') {
          window.location.href = '/login?session=expired';
        }
        throw new Error('Session expired');
      }

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Request failed');
      return data;
    } catch (error) {
      if (error.message === 'Session expired') throw error;
      console.error(`API Error [${endpoint}]:`, error);
      throw error;
    }
  }


  get(endpoint)         { return this.request(endpoint); }
  post(endpoint, body)  { return this.request(endpoint, { method: 'POST', body: JSON.stringify(body) }); }
  put(endpoint, body)   { return this.request(endpoint, { method: 'PUT', body: JSON.stringify(body) }); }
  patch(endpoint, body) { return this.request(endpoint, { method: 'PATCH', body: JSON.stringify(body) }); }
  delete(endpoint)      { return this.request(endpoint, { method: 'DELETE' }); }

  // ── Auth ──────────────────────────────────────────────
  login(email, password)               { return this.post('/users/login', { email, password }); }
  register(data)                       { return this.post('/users/register', typeof data === 'object' ? data : { name: arguments[0], email: arguments[1], password: arguments[2], role: arguments[3] }); }
  refreshToken(token)                  { return this.post('/users/refresh-token', { token }); }
  logout()                             { return this.post('/users/logout', {}); }

  // ── Users ─────────────────────────────────────────────
  getUsers()                                 { return this.get('/users'); }
  getMe()                                    { return this.get('/users/me'); }
  searchUsers(q, role)                       { return this.get(`/users/search?${new URLSearchParams({ q, ...(role && { role }) })}`); }
  updateUser(id, data)                       { return this.put(`/users/${id}`, data); }
  updateUserStatus(id, isOnline)             { return this.put(`/users/${id}/status`, { isOnline }); }
  changePassword(id, currentPassword, newPassword) {
    return this.put(`/users/${id}/change-password`, { currentPassword, newPassword });
  }
  deleteUser(id) { return this.delete(`/users/${id}`); }

  // ── Projects ──────────────────────────────────────────
  getProjects(params)     { return this.get(`/projects${params ? '?' + new URLSearchParams(params) : ''}`); }
  getProject(id)          { return this.get(`/projects/${id}`); }
  createProject(data)     { return this.post('/projects', data); }
  updateProject(id, d)    { return this.put(`/projects/${id}`, d); }
  deleteProject(id)       { return this.delete(`/projects/${id}`); }
  getProjectStats()       { return this.get('/projects/stats/overview'); }
  addProjectMember(id, userId)    { return this.post(`/projects/${id}/members`, { userId }); }
  removeProjectMember(id, userId) { return this.delete(`/projects/${id}/members/${userId}`); }
  getProjectActivity(id)          { return this.get(`/projects/${id}/activity`); }

  // ── Tasks ─────────────────────────────────────────────
  getTasks(params)             { return this.get(`/tasks${params ? '?' + new URLSearchParams(params) : ''}`); }
  getTask(id)                  { return this.get(`/tasks/${id}`); }
  createTask(data)             { return this.post('/tasks', data); }
  updateTask(id, data)         { return this.put(`/tasks/${id}`, data); }
  deleteTask(id)               { return this.delete(`/tasks/${id}`); }
  addComment(id, text)         { return this.post(`/tasks/${id}/comments`, { text }); }
  getMagicSuggestion(title)    { return this.post('/tasks/magic/suggest', { title }); }
  getTaskStats()               { return this.get('/tasks/stats/overview'); }
  getKanban(projectId)         { return this.get(`/tasks/kanban/${projectId}`); }
  assignTask(id, assignee)     { return this.put(`/tasks/${id}/assign`, { assignee }); }



  // ── Analytics ─────────────────────────────────────────
  getDashboard()        { return this.get('/analytics/dashboard'); }
  getProjectAnalytics() { return this.get('/analytics/projects'); }
  getTeamAnalytics()    { return this.get('/analytics/team'); }
  getPerformance()      { return this.get('/analytics/performance'); }
  getFinancials()       { return this.get('/analytics/financials'); }

  // ── Notifications ─────────────────────────────────────
  getNotifications()          { return this.get('/notifications'); }
  markNotificationRead(id)    { return this.put(`/notifications/${id}/read`, {}); }
  markAllNotificationsRead()  { return this.put('/notifications/read-all', {}); }
  clearNotifications()        { return this.delete('/notifications/clear'); }

  // ── Payments (Razorpay) ───────────────────────────────
  getSubscriptionStatus(userId)               { return this.get(`/payments/status/${userId}`); }
  getPaymentConfig()                          { return this.get('/payments/config'); }
  getTransactions()                           { return this.get('/payments/transactions'); }
  createRazorpayOrder(userId, plan, amount)   { return this.post('/payments/create-order', { userId, plan, amount }); }
  verifyRazorpayPayment(data)                 { return this.post('/payments/verify-payment', data); }
  getUserTransactions(userId)                 { return this.get(`/payments/transactions/${userId}`); }
}

export const api = new ApiClient();
