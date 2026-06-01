// ═══════════════════════════════════════════════════════
// useQueries — Centralized TanStack Query hooks
// ═══════════════════════════════════════════════════════
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';

// ── Query Keys ────────────────────────────────────────
export const QK = {
  users:          ['users'],
  user:           (id) => ['users', id],
  userSearch:     (q)  => ['users', 'search', q],
  projects:       (p)  => ['projects', p],
  project:        (id) => ['projects', id],
  projectStats:   ['projects', 'stats'],
  projectActivity:(id) => ['projects', id, 'activity'],
  tasks:          (p)  => ['tasks', p],
  task:           (id) => ['tasks', id],
  taskStats:      ['tasks', 'stats'],
  kanban:         (pid)=> ['tasks', 'kanban', pid],
  dashboard:      ['analytics', 'dashboard'],
  notifications:  ['notifications'],
  recentConvs:    ['messages', 'recent'],
  conversation:   (uid)=> ['messages', 'dm', uid],
  channel:        (ch) => ['messages', 'channel', ch],
  thread:         (id) => ['messages', 'thread', id],
  pinnedMsgs:     (ch) => ['messages', 'pinned', ch],
  unreadCounts:   ['messages', 'unread'],
  msgSearch:      (q)  => ['messages', 'search', q],
};

// ════════════════════════════════════════════════════════
// ── USERS ────────────────────────────────────────────
// ════════════════════════════════════════════════════════

export const useUsers = () =>
  useQuery({ queryKey: QK.users, queryFn: () => api.getUsers(), staleTime: 30_000 });

export const useUserSearch = (q) =>
  useQuery({
    queryKey: QK.userSearch(q),
    queryFn:  () => api.searchUsers(q),
    enabled:  !!q && q.length > 1,
    staleTime: 10_000,
  });

export const useUpdateUser = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }) => api.updateUser(id, data),
    onSuccess:  () => qc.invalidateQueries({ queryKey: QK.users }),
  });
};

export const useDeleteUser = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.deleteUser(id),
    onSuccess:  () => qc.invalidateQueries({ queryKey: QK.users }),
  });
};

// ════════════════════════════════════════════════════════
// ── PROJECTS ─────────────────────────────────────────
// ════════════════════════════════════════════════════════

export const useProjects = (params) =>
  useQuery({ queryKey: QK.projects(params), queryFn: () => api.getProjects(params), staleTime: 20_000 });

export const useProject = (id) =>
  useQuery({ queryKey: QK.project(id), queryFn: () => api.getProject(id), enabled: !!id });

export const useProjectStats = () =>
  useQuery({ queryKey: QK.projectStats, queryFn: () => api.getProjectStats(), staleTime: 30_000 });

export const useProjectActivity = (id) =>
  useQuery({ queryKey: QK.projectActivity(id), queryFn: () => api.getProjectActivity(id), enabled: !!id });

export const useCreateProject = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data) => api.createProject(data),
    onSuccess:  () => { qc.invalidateQueries({ queryKey: ['projects'] }); qc.invalidateQueries({ queryKey: QK.projectStats }); },
  });
};

export const useUpdateProject = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }) => api.updateProject(id, data),
    onSuccess:  (_, { id }) => {
      qc.invalidateQueries({ queryKey: ['projects'] });
      qc.invalidateQueries({ queryKey: QK.project(id) });
    },
  });
};

export const useDeleteProject = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.deleteProject(id),
    onSuccess:  () => { qc.invalidateQueries({ queryKey: ['projects'] }); qc.invalidateQueries({ queryKey: QK.projectStats }); },
  });
};

// ════════════════════════════════════════════════════════
// ── TASKS ────────────────────────────────────────────
// ════════════════════════════════════════════════════════

export const useTasks = (params) =>
  useQuery({ queryKey: QK.tasks(params), queryFn: () => api.getTasks(params), staleTime: 15_000 });

export const useTask = (id) =>
  useQuery({ queryKey: QK.task(id), queryFn: () => api.getTask(id), enabled: !!id });

export const useTaskStats = () =>
  useQuery({ queryKey: QK.taskStats, queryFn: () => api.getTaskStats(), staleTime: 20_000 });

export const useKanban = (projectId) =>
  useQuery({ queryKey: QK.kanban(projectId), queryFn: () => api.getKanban(projectId), enabled: !!projectId });

export const useCreateTask = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data) => api.createTask(data),
    onSuccess:  () => { qc.invalidateQueries({ queryKey: ['tasks'] }); },
  });
};

export const useUpdateTask = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }) => api.updateTask(id, data),
    onSuccess:  (_, { id }) => {
      qc.invalidateQueries({ queryKey: ['tasks'] });
      qc.invalidateQueries({ queryKey: QK.task(id) });
    },
  });
};

export const useDeleteTask = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.deleteTask(id),
    onSuccess:  () => qc.invalidateQueries({ queryKey: ['tasks'] }),
  });
};

export const useAddComment = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ taskId, text }) => api.addComment(taskId, text),
    onSuccess:  (_, { taskId }) => qc.invalidateQueries({ queryKey: QK.task(taskId) }),
  });
};

// ── MESSAGES ─────────────────────────────────────────
// Messaging service removed. Stubs kept so old imports don't break.
export const useUnreadCounts       = () => ({ data: {}, isLoading: false });
export const useRecentConversations= () => ({ data: [], isLoading: false });
export const useConversation       = () => ({ data: [], isLoading: false });
export const useChannelMessages    = () => ({ data: [], isLoading: false });

// ════════════════════════════════════════════════════════
// ── NOTIFICATIONS ────────────────────────────────────
// ════════════════════════════════════════════════════════

export const useNotificationsQuery = () =>
  useQuery({ queryKey: QK.notifications, queryFn: () => api.getNotifications(), staleTime: 10_000 });

// ════════════════════════════════════════════════════════
// ── ANALYTICS / DASHBOARD ────────────────────────────
// ════════════════════════════════════════════════════════

export const useDashboard = () =>
  useQuery({ queryKey: QK.dashboard, queryFn: () => api.getDashboard(), staleTime: 60_000 });
