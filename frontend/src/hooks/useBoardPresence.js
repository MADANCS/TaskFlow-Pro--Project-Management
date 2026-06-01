import { useState, useEffect, useCallback, useRef } from 'react';
import { useNotifications } from './useNotifications';

export const useBoardPresence = (roomId, userMeta, onSync) => {
  const { socket, isConnected } = useNotifications();
  const [roomUsers, setRoomUsers] = useState({});
  const lastMoveRef = useRef(0);
  const onSyncRef   = useRef(onSync);

  useEffect(() => {
    onSyncRef.current = onSync;
  }, [onSync]);

  useEffect(() => {
    if (!isConnected || !socket || !roomId) return;

    // Join the room via Socket.io emit
    socket.emit('board_join', { roomId, userMeta });

    const handleRoomPresence = (data) => {
      const users = {};
      (data || []).forEach(u => {
        if (u.userId !== String(userMeta?.id)) {
          users[u.userId] = u;
        }
      });
      setRoomUsers(users);
    };

    const handleUserJoined = (data) => {
      setRoomUsers(prev => ({
        ...prev,
        [data.userId]: { ...data.userMeta, userId: data.userId }
      }));
    };

    const handleUserLeft = (data) => {
      setRoomUsers(prev => {
        const next = { ...prev };
        delete next[data.userId];
        return next;
      });
    };

    const handleCursorUpdate = (data) => {
      setRoomUsers(prev => ({
        ...prev,
        [data.userId]: { ...prev[data.userId], x: data.x, y: data.y }
      }));
    };

    const handleBoardRefresh = (data) => {
      onSyncRef.current?.(data);
    };

    const handleUserEditing = (data) => {
      setRoomUsers(prev => ({
        ...prev,
        [data.userId]: { ...prev[data.userId], editingTaskId: data.isEditing ? data.taskId : null }
      }));
    };

    socket.on('room_presence',     handleRoomPresence);
    socket.on('user_joined_room',  handleUserJoined);
    socket.on('user_left_room',    handleUserLeft);
    socket.on('cursor_update',     handleCursorUpdate);
    socket.on('board_refresh',     handleBoardRefresh);
    socket.on('user_editing_task', handleUserEditing);

    return () => {
      socket.emit('board_leave', { roomId });
      socket.off('room_presence',     handleRoomPresence);
      socket.off('user_joined_room',  handleUserJoined);
      socket.off('user_left_room',    handleUserLeft);
      socket.off('cursor_update',     handleCursorUpdate);
      socket.off('board_refresh',     handleBoardRefresh);
      socket.off('user_editing_task', handleUserEditing);
    };
  }, [isConnected, socket, roomId, userMeta?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const updateCursor = useCallback((x, y) => {
    const now = Date.now();
    if (now - lastMoveRef.current < 50) return; // Throttle to 20fps
    lastMoveRef.current = now;
    if (socket && isConnected) {
      socket.emit('cursor_move', { roomId, x, y });
    }
  }, [socket, isConnected, roomId]);

  const syncAction = useCallback((action, taskId) => {
    if (socket && isConnected) {
      socket.emit('task_sync', { roomId, action, taskId });
    }
  }, [socket, isConnected, roomId]);

  const setEditing = useCallback((taskId, isEditing) => {
    if (socket && isConnected) {
      socket.emit(isEditing ? 'task_editing_start' : 'task_editing_stop', { roomId, taskId });
    }
  }, [socket, isConnected, roomId]);

  return { roomUsers, updateCursor, syncAction, setEditing, isConnected };
};
