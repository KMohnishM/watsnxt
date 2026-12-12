import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { createRealtimeClient } from '@neon/realtime/client';
import { api, getAuthToken, setAuthToken } from '../lib/api';
import { playGentleChime } from '../lib/sound';
import { showLocalNotification } from '../lib/push';
import {
  FocusMode,
  FocusSession,
  Goal,
  Milestone,
  ParkingLotItem,
  Reflection,
  Task,
} from '../types';

export function getLocalDateStr(d = new Date()): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

interface TimerState {
  mode: FocusMode;
  durationSec: number; // for countdown
  status: 'idle' | 'running' | 'paused' | 'completed';
  startedAt: number | null; // epoch ms when current running segment started
  accumulatedMs: number; // ms accumulated before pause
  sessionStartedIso: string | null;
}

const TIMER_STORAGE_KEY = 'watsnxt_active_timer_v1';
const CACHE_STORAGE_KEY = 'watsnxt_state_cache_v1';
const THEME_STORAGE_KEY = 'watsnxt_theme_v1';

const DEFAULT_TIMER: TimerState = {
  mode: 'countdown',
  durationSec: 25 * 60,
  status: 'idle',
  startedAt: null,
  accumulatedMs: 0,
  sessionStartedIso: null,
};

function loadTimer(): TimerState {
  try {
    const raw = localStorage.getItem(TIMER_STORAGE_KEY);
    if (!raw) return DEFAULT_TIMER;
    return { ...DEFAULT_TIMER, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_TIMER;
  }
}

interface StoreContextValue {
  loading: boolean;
  authChecking: boolean;
  isAuthenticated: boolean;
  login: (password: string) => Promise<void>;
  logout: () => void;
  realtimeStatus: 'connecting' | 'live' | 'offline';
  theme: 'light' | 'dark';
  toggleTheme: () => void;

  tasks: Task[];
  goals: Goal[];
  milestones: Milestone[];
  focusSessions: FocusSession[];
  parkingLot: ParkingLotItem[];
  reflections: Reflection[];
  scratchpad: string;

  // Task actions
  addTask: (data: Partial<Task> & { title: string }) => Promise<Task>;
  updateTask: (id: string, data: Partial<Task>) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;

  // Goal & Milestone actions
  addGoal: (data: Partial<Goal> & { title: string }) => Promise<Goal>;
  updateGoal: (id: string, data: Partial<Goal>) => Promise<void>;
  deleteGoal: (id: string) => Promise<void>;
  addMilestone: (goalId: string, title: string) => Promise<void>;
  updateMilestone: (id: string, data: Partial<Milestone>) => Promise<void>;
  deleteMilestone: (id: string) => Promise<void>;

  // Parking lot & Scratchpad & Reflection
  addParkingItem: (content: string, source?: 'global' | 'focus') => Promise<void>;
  deleteParkingItem: (id: string) => Promise<void>;
  convertParkingToTask: (item: ParkingLotItem) => Promise<void>;
  setScratchpadText: (content: string) => void;
  saveReflection: (date: string, notes: string, mood: string) => Promise<void>;

  // Focus timer & sessions
  timer: TimerState;
  displaySeconds: number;
  setTimerMode: (mode: FocusMode) => void;
  setCountdownMinutes: (mins: number) => void;
  startTimer: () => void;
  pauseTimer: () => void;
  resetTimer: () => void;
  finishStopwatchSession: (note?: string) => Promise<void>;
  deleteFocusSession: (id: string) => Promise<void>;

  // Backup / Restore
  exportJson: () => void;
  importJson: (file: File) => Promise<void>;
  refreshAll: () => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [authChecking, setAuthChecking] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [realtimeStatus, setRealtimeStatus] = useState<'connecting' | 'live' | 'offline'>('connecting');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  const [tasks, setTasks] = useState<Task[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [focusSessions, setFocusSessions] = useState<FocusSession[]>([]);
  const [parkingLot, setParkingLot] = useState<ParkingLotItem[]>([]);
  const [reflections, setReflections] = useState<Reflection[]>([]);
  const [scratchpad, setScratchpad] = useState('');

  const [timer, setTimer] = useState<TimerState>(loadTimer);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const completionHandledRef = useRef(false);
  const scratchpadTimeoutRef = useRef<number | null>(null);

  // Sync theme class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((t) => (t === 'light' ? 'dark' : 'light'));
  }, []);

  // Load cached state immediately, then fetch authoritative Neon state
  const refreshAll = useCallback(async () => {
    try {
      const state = await api.getState();
      setTasks(state.tasks);
      setGoals(state.goals);
      setMilestones(state.milestones);
      setFocusSessions(state.focusSessions);
      setParkingLot(state.parkingLot);
      setReflections(state.reflections);
      setScratchpad(state.scratchpad);
      localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error('Failed to load state from Neon:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setIsAuthenticated(false);
      setAuthChecking(false);
      setLoading(false);
      return;
    }
    api
      .checkAuth()
      .then(() => setIsAuthenticated(true))
      .catch(() => {
        setAuthToken(null);
        setIsAuthenticated(false);
      })
      .finally(() => setAuthChecking(false));
  }, []);

  useEffect(() => {
    const onUnauthorized = () => {
      setIsAuthenticated(false);
    };
    window.addEventListener('watsnxt:unauthorized', onUnauthorized);
    return () => window.removeEventListener('watsnxt:unauthorized', onUnauthorized);
  }, []);

  const login = useCallback(async (password: string) => {
    const res = await api.login(password);
    setAuthToken(res.token);
    setIsAuthenticated(true);
  }, []);

  const logout = useCallback(() => {
    setAuthToken(null);
    setIsAuthenticated(false);
    localStorage.removeItem(CACHE_STORAGE_KEY);
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    try {
      const cached = localStorage.getItem(CACHE_STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        setTasks(parsed.tasks ?? []);
        setGoals(parsed.goals ?? []);
        setMilestones(parsed.milestones ?? []);
        setFocusSessions(parsed.focusSessions ?? []);
        setParkingLot(parsed.parkingLot ?? []);
        setReflections(parsed.reflections ?? []);
        setScratchpad(parsed.scratchpad ?? '');
      }
    } catch {
      // Ignore invalid cache
    }
    refreshAll();
  }, [isAuthenticated, refreshAll]);

  // Connect Neon Realtime Live SQL Subscriptions
  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    let client: ReturnType<typeof createRealtimeClient> | null = null;
    const unsubs: Array<() => void> = [];

    async function connectRealtime() {
      try {
        const sealRes = await api.getRealtimeSeal();
        if (cancelled || !sealRes.enabled || !sealRes.url) {
          setRealtimeStatus('offline');
          return;
        }
        client = createRealtimeClient({ url: sealRes.url });
        const q = sealRes.queries as Record<string, any>;

        const bind = <T,>(key: string, setter: React.Dispatch<React.SetStateAction<T[]>>) => {
          if (!q[key]) return;
          const sub = client!.subscribe(q[key]);
          const stop = sub.onChange(({ data, status }) => {
            if (status === 'live') setRealtimeStatus('live');
            else if (status === 'connecting') setRealtimeStatus('connecting');
            if (Array.isArray(data)) {
              setter(data as T[]);
            }
          });
          unsubs.push(() => {
            stop();
            sub.unsubscribe();
          });
        };

        bind<Task>('tasks', setTasks);
        bind<Goal>('goals', setGoals);
        bind<Milestone>('milestones', setMilestones);
        bind<FocusSession>('focusSessions', setFocusSessions);
        bind<ParkingLotItem>('parkingLot', setParkingLot);
        bind<Reflection>('reflections', setReflections);

        if (q.scratchpad) {
          const sub = client.subscribe(q.scratchpad);
          const stop = sub.onChange(({ data }) => {
            if (Array.isArray(data) && data[0]?.content !== undefined) {
              setScratchpad(data[0].content);
            }
          });
          unsubs.push(() => {
            stop();
            sub.unsubscribe();
          });
        }
      } catch (err) {
        console.warn('Neon Realtime connection unavailable, using HTTP sync:', err);
        if (!cancelled) setRealtimeStatus('offline');
      }
    }

    connectRealtime();

    return () => {
      cancelled = true;
      unsubs.forEach((fn) => fn());
      client?.close();
    };
  }, [isAuthenticated]);

  // Persist timer to localStorage
  useEffect(() => {
    localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(timer));
  }, [timer]);

  // Timestamp-based ticker
  useEffect(() => {
    if (timer.status !== 'running') return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 250);
    return () => window.clearInterval(id);
  }, [timer.status]);

  const elapsedMs =
    timer.status === 'running' && timer.startedAt
      ? timer.accumulatedMs + (nowMs - timer.startedAt)
      : timer.accumulatedMs;

  const displaySeconds =
    timer.mode === 'countdown'
      ? Math.max(0, Math.ceil((timer.durationSec * 1000 - elapsedMs) / 1000))
      : Math.floor(elapsedMs / 1000);

  // Update browser tab title while running or paused
  useEffect(() => {
    if (timer.status === 'running' || timer.status === 'paused') {
      const m = String(Math.floor(displaySeconds / 60)).padStart(2, '0');
      const s = String(displaySeconds % 60).padStart(2, '0');
      document.title = `${m}:${s} • watsnxt`;
    } else {
      document.title = 'watsnxt — Calm Time, Tasks & Horizon';
    }
  }, [timer.status, displaySeconds]);

  // Auto-complete countdown when timestamp reaches 0
  useEffect(() => {
    if (
      timer.mode === 'countdown' &&
      timer.status === 'running' &&
      elapsedMs >= timer.durationSec * 1000 &&
      !completionHandledRef.current
    ) {
      completionHandledRef.current = true;
      playGentleChime();
      showLocalNotification('Focus Session Complete', 'Your timer finished. Take a calm breath.');
      const startedIso = timer.sessionStartedIso || new Date(Date.now() - timer.durationSec * 1000).toISOString();
      const endedIso = new Date().toISOString();
      const dur = timer.durationSec;

      setTimer((prev) => ({
        ...prev,
        status: 'completed',
        startedAt: null,
        accumulatedMs: dur * 1000,
      }));

      api
        .createFocusSession({
          mode: 'countdown',
          duration_seconds: dur,
          started_at: startedIso,
          ended_at: endedIso,
          note: '',
        })
        .then((created) => {
          setFocusSessions((prev) => [created, ...prev.filter((s) => s.id !== created.id)]);
        })
        .catch(console.error);
    }
  }, [timer.mode, timer.status, timer.durationSec, timer.sessionStartedIso, elapsedMs]);

  const setTimerMode = useCallback((mode: FocusMode) => {
    completionHandledRef.current = false;
    setTimer((prev) => ({
      ...prev,
      mode,
      status: 'idle',
      startedAt: null,
      accumulatedMs: 0,
      sessionStartedIso: null,
    }));
  }, []);

  const setCountdownMinutes = useCallback((mins: number) => {
    completionHandledRef.current = false;
    setTimer({
      mode: 'countdown',
      durationSec: Math.max(1, Math.round(mins * 60)),
      status: 'idle',
      startedAt: null,
      accumulatedMs: 0,
      sessionStartedIso: null,
    });
  }, []);

  const startTimer = useCallback(() => {
    completionHandledRef.current = false;
    const now = Date.now();
    setTimer((prev) => ({
      ...prev,
      status: 'running',
      startedAt: now,
      accumulatedMs: prev.status === 'completed' ? 0 : prev.accumulatedMs,
      sessionStartedIso: prev.sessionStartedIso ?? new Date(now).toISOString(),
    }));
  }, []);

  const pauseTimer = useCallback(() => {
    const now = Date.now();
    setTimer((prev) => {
      if (prev.status !== 'running' || !prev.startedAt) return prev;
      return {
        ...prev,
        status: 'paused',
        accumulatedMs: prev.accumulatedMs + (now - prev.startedAt),
        startedAt: null,
      };
    });
  }, []);

  const resetTimer = useCallback(() => {
    completionHandledRef.current = false;
    setTimer((prev) => ({
      ...prev,
      status: 'idle',
      startedAt: null,
      accumulatedMs: 0,
      sessionStartedIso: null,
    }));
  }, []);

  const finishStopwatchSession = useCallback(
    async (note = '') => {
      const totalSec = Math.floor(elapsedMs / 1000);
      if (totalSec < 5) {
        resetTimer();
        return;
      }
      const startedIso = timer.sessionStartedIso || new Date(Date.now() - totalSec * 1000).toISOString();
      const endedIso = new Date().toISOString();
      resetTimer();
      const created = await api.createFocusSession({
        mode: 'stopwatch',
        duration_seconds: totalSec,
        started_at: startedIso,
        ended_at: endedIso,
        note,
      });
      setFocusSessions((prev) => [created, ...prev.filter((s) => s.id !== created.id)]);
    },
    [elapsedMs, timer.sessionStartedIso, resetTimer]
  );

  // CRUD actions
  const addTask = useCallback(async (data: Partial<Task> & { title: string }) => {
    const created = await api.createTask(data);
    setTasks((prev) => {
      const cleaned = created.is_one_thing
        ? prev.map((t) => ({ ...t, is_one_thing: false }))
        : prev;
      return [created, ...cleaned.filter((t) => t.id !== created.id)];
    });
    return created;
  }, []);

  const updateTask = useCallback(async (id: string, data: Partial<Task>) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === id) {
          const nextStatus = data.status ?? t.status;
          const completedAt =
            data.completed_at !== undefined
              ? data.completed_at
              : data.status === 'completed' && t.status !== 'completed'
              ? new Date().toISOString()
              : data.status === 'pending'
              ? null
              : t.completed_at;
          return { ...t, ...data, status: nextStatus, completed_at: completedAt };
        }
        if (data.is_one_thing === true) {
          return { ...t, is_one_thing: false };
        }
        return t;
      })
    );
    const updated = await api.updateTask(id, data);
    setTasks((prev) => prev.map((t) => (t.id === id ? updated : t)));
  }, []);

  const deleteTask = useCallback(async (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    await api.deleteTask(id);
  }, []);

  const addGoal = useCallback(async (data: Partial<Goal> & { title: string }) => {
    const created = await api.createGoal(data);
    setGoals((prev) => [created, ...prev.filter((g) => g.id !== created.id)]);
    return created;
  }, []);

  const updateGoal = useCallback(async (id: string, data: Partial<Goal>) => {
    setGoals((prev) => prev.map((g) => (g.id === id ? { ...g, ...data } : g)));
    const updated = await api.updateGoal(id, data);
    setGoals((prev) => prev.map((g) => (g.id === id ? updated : g)));
  }, []);

  const deleteGoal = useCallback(async (id: string) => {
    setGoals((prev) => prev.filter((g) => g.id !== id));
    setMilestones((prev) => prev.filter((m) => m.goal_id !== id));
    await api.deleteGoal(id);
  }, []);

  const addMilestone = useCallback(async (goalId: string, title: string) => {
    const created = await api.createMilestone({ goal_id: goalId, title });
    setMilestones((prev) => [...prev.filter((m) => m.id !== created.id), created]);
  }, []);

  const updateMilestone = useCallback(async (id: string, data: Partial<Milestone>) => {
    setMilestones((prev) => prev.map((m) => (m.id === id ? { ...m, ...data } : m)));
    const updated = await api.updateMilestone(id, data);
    setMilestones((prev) => prev.map((m) => (m.id === id ? updated : m)));
  }, []);

  const deleteMilestone = useCallback(async (id: string) => {
    setMilestones((prev) => prev.filter((m) => m.id !== id));
    await api.deleteMilestone(id);
  }, []);

  const addParkingItem = useCallback(async (content: string, source: 'global' | 'focus' = 'global') => {
    const created = await api.createParkingItem({ content, source });
    setParkingLot((prev) => [created, ...prev.filter((p) => p.id !== created.id)]);
  }, []);

  const deleteParkingItem = useCallback(async (id: string) => {
    setParkingLot((prev) => prev.filter((p) => p.id !== id));
    await api.deleteParkingItem(id);
  }, []);

  const convertParkingToTask = useCallback(
    async (item: ParkingLotItem) => {
      await addTask({
        title: item.content,
        scheduled_date: getLocalDateStr(),
        category: 'Personal',
        effort: 'Normal',
      });
      await deleteParkingItem(item.id);
    },
    [addTask, deleteParkingItem]
  );

  const setScratchpadText = useCallback((content: string) => {
    setScratchpad(content);
    if (scratchpadTimeoutRef.current) {
      window.clearTimeout(scratchpadTimeoutRef.current);
    }
    scratchpadTimeoutRef.current = window.setTimeout(() => {
      api.saveScratchpad(content).catch(console.error);
    }, 600);
  }, []);

  const saveReflection = useCallback(async (date: string, notes: string, mood: string) => {
    const saved = await api.saveReflection(date, { notes, mood });
    setReflections((prev) => [saved, ...prev.filter((r) => r.date !== date)]);
  }, []);

  const deleteFocusSession = useCallback(async (id: string) => {
    setFocusSessions((prev) => prev.filter((s) => s.id !== id));
    await api.deleteFocusSession(id);
  }, []);

  const exportJson = useCallback(() => {
    const payload = {
      exportedAt: new Date().toISOString(),
      version: 1,
      tasks,
      goals,
      milestones,
      focusSessions,
      parkingLot,
      reflections,
      scratchpad,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `watsnxt-backup-${getLocalDateStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [tasks, goals, milestones, focusSessions, parkingLot, reflections, scratchpad]);

  const importJson = useCallback(
    async (file: File) => {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await api.importState(parsed);
      await refreshAll();
    },
    [refreshAll]
  );

  return (
    <StoreContext.Provider
      value={{
        loading,
        authChecking,
        isAuthenticated,
        login,
        logout,
        realtimeStatus,
        theme,
        toggleTheme,
        tasks,
        goals,
        milestones,
        focusSessions,
        parkingLot,
        reflections,
        scratchpad,
        addTask,
        updateTask,
        deleteTask,
        addGoal,
        updateGoal,
        deleteGoal,
        addMilestone,
        updateMilestone,
        deleteMilestone,
        addParkingItem,
        deleteParkingItem,
        convertParkingToTask,
        setScratchpadText,
        saveReflection,
        timer,
        displaySeconds,
        setTimerMode,
        setCountdownMinutes,
        startTimer,
        pauseTimer,
        resetTimer,
        finishStopwatchSession,
        deleteFocusSession,
        exportJson,
        importJson,
        refreshAll,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
