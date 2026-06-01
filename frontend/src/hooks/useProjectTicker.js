import { useState, useEffect, useCallback } from 'react';
import { io } from 'socket.io-client';
import { api } from '../api/client';

export const useProjectTicker = () => {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading]   = useState(true);

  const fetchProjects = useCallback(async () => {
    try {
      const data = await api.getProjects();
      setProjects(Array.isArray(data) ? data.slice(0, 10) : []);
    } catch (err) {
      console.error('ProjectTicker fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProjects();

    // Connect to Project Service Socket via Gateway
    const socket = io({
      path: '/api/projects/socket.io',
      query: { projectId: 'global', userId: 'ticker' }
    });

    socket.on('project-updated', (updatedProject) => {
      setProjects(prev => {
        const index = prev.findIndex(p => p.id === updatedProject.id);
        if (index === -1) return prev; // Not in our top 10
        const next = [...prev];
        next[index] = updatedProject;
        return next;
      });
    });

    return () => socket.disconnect();
  }, [fetchProjects]);

  return { projects, loading };
};

