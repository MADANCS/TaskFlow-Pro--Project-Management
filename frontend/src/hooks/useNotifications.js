import { useState, useEffect, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';
import { api } from '../api/client';

export const useNotifications = () => {
  const [notifications, setNotifications]   = useState([]);
  const [unreadCount, setUnreadCount]       = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [onlineUsers, setOnlineUsers]       = useState([]);
  const [isConnected, setIsConnected]       = useState(false);
  const [loading, setLoading]               = useState(true);

  const socketRef   = useRef(null);
  const isUnmounted = useRef(false);
  const user = api.getUser();

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const data = await api.getNotifications();
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch (err) {
      console.error('Error fetching notifications:', err);
    } finally {
      setLoading(false);
    }
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    isUnmounted.current = false;
    if (!user) { setLoading(false); return; }

    fetchNotifications();

    // ── Connect via Socket.io (notification-service uses Socket.io) ──
    const socket = io({
      path: '/api/notifications/socket.io',
      query: { userId: user.id },
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      if (isUnmounted.current) return;
      setIsConnected(true);
      console.log('🔔 Notification Socket.io connected');
    });

    socket.on('new_notification', (newNotif) => {
      if (isUnmounted.current) return;
      setNotifications(prev => [newNotif, ...prev]);
      setUnreadCount(prev => prev + 1);
      console.log('🔔 New Notification:', newNotif.title);
    });

    socket.on('presence_update', (data) => {
      if (isUnmounted.current) return;
      setOnlineUsers(data || []);
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
    });

    socket.on('connect_error', (err) => {
      console.warn('Notification socket error:', err.message);
    });

    return () => {
      isUnmounted.current = true;
      socket.disconnect();
      socketRef.current = null;
    };
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const markAsRead = async (id) => {
    try {
      await api.markNotificationRead(id);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (err) {
      console.error('Error marking as read:', err);
    }
  };

  const markAllRead = async () => {
    try {
      await api.markAllNotificationsRead();
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error('Error marking all as read:', err);
    }
  };

  const clearAll = async () => {
    try {
      await api.clearNotifications();
      setNotifications([]);
      setUnreadCount(0);
    } catch (err) {
      console.error('Error clearing notifications:', err);
    }
  };

  return {
    notifications,
    unreadCount,
    unreadMessages,
    onlineUsers,
    loading,
    markAsRead,
    markAllRead,
    clearAll,
    refresh: fetchNotifications,
    socket: socketRef.current,
    isConnected,
  };
};
