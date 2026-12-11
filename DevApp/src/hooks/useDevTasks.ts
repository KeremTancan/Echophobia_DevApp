// src/hooks/useDevTasks.ts
import { useState, useEffect, useCallback, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DevTask, TaskCategory, TaskPriority, TaskStatus } from '../types/models';

const DEV_TASKS_STORAGE_KEY = '@devapp_dev_tasks_v2';

export interface NewDevTaskInput {
  gameId: string;
  title: string;
  description: string;
  priority: TaskPriority;
  category: TaskCategory;
  status?: TaskStatus;
}

export function useDevTasks(filterGameId?: string) {
  const [allTasks, setAllTasks] = useState<DevTask[]>([]);
  const [loading, setLoading] = useState(true);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const raw = await AsyncStorage.getItem(DEV_TASKS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setAllTasks(parsed);
          return;
        }
      }
      setAllTasks([]);
    } catch {
      setAllTasks([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(DEV_TASKS_STORAGE_KEY)
      .then((raw) => {
        if (!active) return;
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setAllTasks(parsed);
            return;
          }
        }
        setAllTasks([]);
      })
      .catch(() => {
        if (active) setAllTasks([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const persist = useCallback((nextTasks: DevTask[]) => {
    setAllTasks(nextTasks);
    AsyncStorage.setItem(DEV_TASKS_STORAGE_KEY, JSON.stringify(nextTasks)).catch(() => {});
  }, []);

  const addTask = useCallback(
    (input: NewDevTaskInput): DevTask => {
      const now = new Date().toISOString();
      const created: DevTask = {
        id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        gameId: input.gameId,
        title: input.title.trim(),
        description: input.description.trim(),
        status: input.status || 'open',
        priority: input.priority,
        category: input.category,
        createdAt: now,
        updatedAt: now,
      };
      persist([created, ...allTasks]);
      return created;
    },
    [allTasks, persist]
  );

  const updateTask = useCallback(
    (taskId: string, updates: Partial<Omit<DevTask, 'id' | 'createdAt'>>) => {
      const next = allTasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              ...updates,
              updatedAt: new Date().toISOString(),
            }
          : t
      );
      persist(next);
    },
    [allTasks, persist]
  );

  const cycleTaskStatus = useCallback(
    (taskId: string) => {
      const order: TaskStatus[] = ['open', 'in_progress', 'done'];
      const next = allTasks.map((t) => {
        if (t.id !== taskId) return t;
        const nextStatus = order[(order.indexOf(t.status) + 1) % order.length];
        return {
          ...t,
          status: nextStatus,
          updatedAt: new Date().toISOString(),
        };
      });
      persist(next);
    },
    [allTasks, persist]
  );

  const deleteTask = useCallback(
    (taskId: string) => {
      const next = allTasks.filter((t) => t.id !== taskId);
      persist(next);
    },
    [allTasks, persist]
  );

  const tasks = useMemo(() => {
    if (!filterGameId) return allTasks;
    return allTasks.filter((t) => t.gameId === filterGameId);
  }, [allTasks, filterGameId]);

  const stats = useMemo(() => {
    const source = tasks;
    return {
      total: source.length,
      open: source.filter((t) => t.status === 'open').length,
      inProgress: source.filter((t) => t.status === 'in_progress').length,
      done: source.filter((t) => t.status === 'done').length,
      critical: source.filter((t) => t.priority === 'critical' && t.status !== 'done').length,
    };
  }, [tasks]);

  return {
    tasks,
    allTasks,
    loading,
    stats,
    addTask,
    updateTask,
    cycleTaskStatus,
    deleteTask,
    refreshTasks: loadTasks,
  };
}
