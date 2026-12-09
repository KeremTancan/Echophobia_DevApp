// src/hooks/useDevTasks.ts
import { useState, useEffect, useCallback, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DevTask, TaskCategory, TaskPriority, TaskStatus } from '../types/models';

const DEV_TASKS_STORAGE_KEY = '@devapp_dev_tasks_v1';

const SEED_TASKS: DevTask[] = [
  {
    id: 'task_seed_1',
    gameId: 'echophobia_main',
    title: 'AudioOcclusionManager: NullRef düzeltmesi',
    description: 'Construction Site haritasında yankı kanalı geçişlerinde oluşan null referans hatası.',
    status: 'in_progress',
    priority: 'critical',
    category: 'bug',
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    updatedAt: new Date(Date.now() - 3600000).toISOString(),
  },
  {
    id: 'task_seed_2',
    gameId: 'echophobia_main',
    title: 'Construction Site Hunter denge ayarı',
    description: 'Dar koridorlarda Echo bekleme süresini ve batarya yerleştirme hızını telemetriye göre dengele.',
    status: 'open',
    priority: 'high',
    category: 'balance',
    createdAt: new Date(Date.now() - 43200000).toISOString(),
    updatedAt: new Date(Date.now() - 43200000).toISOString(),
  },
  {
    id: 'task_seed_3',
    gameId: 'echophobia_demo',
    title: 'Steam Next Fest Demo fragman güncellemesi',
    description: 'Mağaza sayfası kapsül görsellerini ve demo sonu wishlist çağrı ekranını güncelle.',
    status: 'done',
    priority: 'medium',
    category: 'steam',
    createdAt: new Date(Date.now() - 172800000).toISOString(),
    updatedAt: new Date(Date.now() - 7200000).toISOString(),
  },
];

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
      await AsyncStorage.setItem(DEV_TASKS_STORAGE_KEY, JSON.stringify(SEED_TASKS));
      setAllTasks(SEED_TASKS);
    } catch {
      setAllTasks(SEED_TASKS);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(DEV_TASKS_STORAGE_KEY)
      .then(async (raw) => {
        if (!active) return;
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setAllTasks(parsed);
            return;
          }
        }
        await AsyncStorage.setItem(DEV_TASKS_STORAGE_KEY, JSON.stringify(SEED_TASKS));
        if (active) setAllTasks(SEED_TASKS);
      })
      .catch(() => {
        if (active) setAllTasks(SEED_TASKS);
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
