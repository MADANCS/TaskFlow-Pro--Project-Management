// ═══════════════════════════════════════════════════════
// useActivityFeed — Real-time global activity log
// ═══════════════════════════════════════════════════════
import { useState, useEffect, useCallback } from 'react';
import { io } from 'socket.io-client';
import { api } from '../api/client';

const MAX_ITEMS = 50;

const iconMap = {
  activity: '⚡',
  project:  '📁',
  task:     '✅',
  message:  '💬',
  security: '🛡️',
  billing:  '💳',
};

export const useActivityFeed = () => {
  const [items, setItems] = useState([]);
  const [hasNew, setHasNew] = useState(false);
  const user = api.getUser();

  useEffect(() => {
    if (!user) return;

    // Connect to Notifications Socket (Gateway Proxy)
    const socket = io({
      path: '/api/notifications/socket.io',
      query: { userId: user.id }
    });

    socket.on('global-activity', (activity) => {
      setItems(prev => {
        const item = {
          ...activity,
          icon: iconMap[activity.iconType] || iconMap.activity
        };
        return [item, ...prev].slice(0, MAX_ITEMS);
      });
      setHasNew(true);
    });

    return () => socket.disconnect();
  }, [user?.id]);

  const clearNew = useCallback(() => setHasNew(false), []);
  const clearAll  = useCallback(() => setItems([]), []);

  return { items, hasNew, clearNew, clearAll };
};

