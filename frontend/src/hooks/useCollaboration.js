import { useEffect, useState, useRef } from 'react';
import { io } from 'socket.io-client';
import * as Y from 'yjs';

/**
 * Hook for real-time collaboration: live cursors and Yjs document sync.
 * @param {string} namespace - The service namespace (e.g., 'projects', 'tasks').
 * @param {string} roomId - The room/project ID to collaborate on.
 * @param {Object} user - The current user object.
 */
export const useCollaboration = (namespace, roomId, user) => {
  const [users, setUsers] = useState({});
  const socketRef = useRef(null);
  const ydocRef = useRef(new Y.Doc());

  useEffect(() => {
    if (!roomId || !user) return;

    // Connect to Socket.io via gateway
    // The gateway proxies /api/{namespace} to the corresponding service
    const socket = io({
      path: `/api/${namespace}/socket.io`,
      query: {
        roomId,
        userId: user.id,
        userName: user.name
      }
    });


    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('🔌 Connected to collaboration server');
    });

    socket.on('awareness-update', (data) => {
      setUsers(prev => ({
        ...prev,
        [data.userId]: {
          ...data,
          lastActive: Date.now()
        }
      }));
    });

    socket.on('user-left', (userId) => {
      setUsers(prev => {
        const newUsers = { ...prev };
        delete newUsers[userId];
        return newUsers;
      });
    });

    // Handle Yjs updates
    socket.on('y-update', (update) => {
      Y.applyUpdate(ydocRef.current, new Uint8Array(update));
    });

    ydocRef.current.on('update', (update) => {
      socket.emit('y-update', Array.from(update));
    });

    socket.on('awareness-typing', (data) => {
      setUsers(prev => ({
        ...prev,
        [data.userId]: {
          ...prev[data.userId],
          isTyping: data.isTyping
        }
      }));
    });

    // Handle mouse movement for live cursors
    const handleMouseMove = (e) => {
      socket.emit('awareness-update', {
        x: e.clientX,
        y: e.clientY,
        color: user.color || '#6C5CE7'
      });
    };

    window.addEventListener('mousemove', handleMouseMove);

    // Cleanup stale cursors
    const interval = setInterval(() => {
      const now = Date.now();
      setUsers(prev => {
        const next = { ...prev };
        let changed = false;
        Object.keys(next).forEach(id => {
          if (now - next[id].lastActive > 5000) {
            delete next[id];
            changed = true;
          }
        });
        return changed ? next : prev;
      });
    }, 2000);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      clearInterval(interval);
      socket.disconnect();
    };
  }, [namespace, roomId, user]);

  const getSharedText = (name) => {
    return ydocRef.current.getText(name);
  };

  const setTyping = (isTyping) => {
    socketRef.current?.emit('awareness-typing', { isTyping });
  };

  return { 
    users, 
    ydoc: ydocRef.current,
    socket: socketRef.current,
    getSharedText,
    setTyping
  };
};


