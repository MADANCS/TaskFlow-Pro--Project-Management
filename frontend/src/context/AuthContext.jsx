import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../api/client';

const AuthContext = createContext(null);

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser]       = useState(() => api.getUser());
  const [token, setToken]     = useState(() => localStorage.getItem('taskflow_token'));
  const [subscription, setSubscription] = useState(null);
  const [loading, setLoading] = useState(() => !!localStorage.getItem('taskflow_token'));

  const refreshSubscription = useCallback(async (userId) => {
    try {
      const sub = await api.getSubscriptionStatus(userId || user?.id);
      setSubscription(sub);
      return sub;
    } catch (err) {
      console.error('Failed to refresh subscription:', err);
    }
  }, [user?.id]);

  const login = useCallback(async (email, password) => {
    setLoading(true);
    try {
      const data = await api.login(email, password);
      api.setToken(data.token);
      api.setUser(data.user);
      localStorage.setItem('taskflow_refresh', data.refreshToken);
      setToken(data.token);
      setUser(data.user);
      return data;
    } finally {
      setLoading(false);
    }
  }, []);

  const register = useCallback(async (name, email, password, role) => {
    setLoading(true);
    try {
      const data = await api.register(name, email, password, role);
      api.setToken(data.token);
      api.setUser(data.user);
      localStorage.setItem('taskflow_refresh', data.refreshToken);
      setToken(data.token);
      setUser(data.user);
      return data;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {}
    api.clearToken();
    setToken(null);
    setUser(null);
    window.location.href = '/login';
  }, []);

  const updateUser = useCallback((updates) => {
    const updated = { ...user, ...updates };
    api.setUser(updated);
    setUser(updated);
  }, [user]);

  // Sync token → api instance and fetch latest user profile
  useEffect(() => {
    if (token) {
      api.token = token;
      setLoading(true);
      api.getMe()
        .then(userData => {
          setUser(userData);
          api.setUser(userData);
          // Fetch subscription alongside user profile
          return api.getSubscriptionStatus(userData.id || userData._id);
        })
        .then(subData => {
          setSubscription(subData);
        })
        .catch((err) => {
          console.error('Auth Profile/Sub Fetch Error:', err);
          // Default to Free if it's just a sub fetch error
          setSubscription({ plan: 'Free', status: 'active' });
          
          if (err.message === 'Session expired' || err.status === 401) {
            api.clearToken();
            setToken(null);
            setUser(null);
            window.location.href = '/login';
          }
        })
        .finally(() => setLoading(false));
    }
  }, [token]); // removed user from deps to trigger on mount/token change only

  const isAdmin   = user?.role === 'Admin';
  const isManager = user?.role === 'Manager';
  const canManage = isAdmin || isManager;

  return (
    <AuthContext.Provider value={{ 
      user, token, loading, subscription, refreshSubscription,
      login, register, logout, updateUser, isAdmin, isManager, canManage 
    }}>
      {children}
    </AuthContext.Provider>
  );
};
