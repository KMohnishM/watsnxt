import {
  AppStatePayload,
  FocusSession,
  Goal,
  Milestone,
  ParkingLotItem,
  Reflection,
  Task,
} from '../types';

const TOKEN_KEY = 'watsnxt_token_v1';

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getAuthToken();
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  });
  if (res.status === 401 && !path.startsWith('/auth/login')) {
    setAuthToken(null);
    window.dispatchEvent(new Event('watsnxt:unauthorized'));
  }
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(text || `Request failed: ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  login: (password: string) =>
    request<{ token: string; expiresAt: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),
  checkAuth: () => request<{ authenticated: boolean }>('/auth/check'),
  getState: () => request<AppStatePayload>('/state'),
  getRealtimeSeal: () =>
    request<{ enabled: boolean; url: string | null; queries: Record<string, unknown> }>('/realtime/seal'),

  createTask: (data: Partial<Task> & { title: string }) =>
    request<Task>('/tasks', { method: 'POST', body: JSON.stringify(data) }),
  updateTask: (id: string, data: Partial<Task>) =>
    request<Task>(`/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteTask: (id: string) => request<{ ok: boolean }>(`/tasks/${id}`, { method: 'DELETE' }),

  createGoal: (data: Partial<Goal> & { title: string }) =>
    request<Goal>('/goals', { method: 'POST', body: JSON.stringify(data) }),
  updateGoal: (id: string, data: Partial<Goal>) =>
    request<Goal>(`/goals/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteGoal: (id: string) => request<{ ok: boolean }>(`/goals/${id}`, { method: 'DELETE' }),

  createMilestone: (data: { goal_id: string; title: string; sort_order?: number }) =>
    request<Milestone>('/milestones', { method: 'POST', body: JSON.stringify(data) }),
  updateMilestone: (id: string, data: Partial<Milestone>) =>
    request<Milestone>(`/milestones/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteMilestone: (id: string) =>
    request<{ ok: boolean }>(`/milestones/${id}`, { method: 'DELETE' }),

  createFocusSession: (data: Omit<FocusSession, 'id' | 'created_at'>) =>
    request<FocusSession>('/focus-sessions', { method: 'POST', body: JSON.stringify(data) }),
  deleteFocusSession: (id: string) =>
    request<{ ok: boolean }>(`/focus-sessions/${id}`, { method: 'DELETE' }),

  createParkingItem: (data: { content: string; source?: 'global' | 'focus' }) =>
    request<ParkingLotItem>('/parking-lot', { method: 'POST', body: JSON.stringify(data) }),
  deleteParkingItem: (id: string) =>
    request<{ ok: boolean }>(`/parking-lot/${id}`, { method: 'DELETE' }),

  saveReflection: (date: string, data: { notes: string; mood: string }) =>
    request<Reflection>(`/reflections/${date}`, { method: 'PUT', body: JSON.stringify(data) }),

  saveScratchpad: (content: string) =>
    request<{ id: string; content: string; updated_at: string }>('/scratchpad', {
      method: 'PUT',
      body: JSON.stringify({ content }),
    }),

  importState: (payload: Partial<AppStatePayload>) =>
    request<{ ok: boolean }>('/import', { method: 'POST', body: JSON.stringify(payload) }),

  getVapidPublicKey: () => request<{ publicKey: string }>('/push/public-key'),
  subscribePush: (sub: PushSubscriptionJSON) =>
    request<{ ok: boolean }>('/push/subscribe', { method: 'POST', body: JSON.stringify(sub) }),
  unsubscribePush: (endpoint: string) =>
    request<{ ok: boolean }>('/push/unsubscribe', {
      method: 'POST',
      body: JSON.stringify({ endpoint }),
    }),
  testPush: () => request<{ sent: number; total?: number }>('/push/test', { method: 'POST' }),
};
