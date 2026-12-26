import { useCallback, useEffect, useState } from 'react';
import type { DailyTask } from '../types/quiz';

export const MOTIVATION_MESSAGE =
  "Keep going,you're making your future now, every step has it's own value";

const REMINDERS_ENABLED_KEY = 's-entrance-quiz-reminders-enabled-v1';
const REMINDER_TIMES_KEY = 's-entrance-quiz-reminder-times-v1';
const DAILY_TASKS_KEY = 's-entrance-quiz-daily-tasks-v1';
const LAST_SENT_SLOT_KEY = 's-entrance-quiz-last-notif-slot-v1';
const LAST_TASK_SLOTS_KEY = 's-entrance-quiz-last-task-slots-v1';
const NOTIFICATION_ICON = '/assets/aistudio/image_bbad5ed4_dbbf4125.jpg';

const DEFAULT_REMINDER_TIMES = ['03:00', '14:00'];
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

function normalizeTimeList(times: string[]): string[] {
  const valid = times.filter((t) => TIME_PATTERN.test(t));
  return Array.from(new Set(valid)).sort();
}

function loadSavedTimes(): string[] {
  if (typeof window === 'undefined') return DEFAULT_REMINDER_TIMES;
  try {
    const raw = localStorage.getItem(REMINDER_TIMES_KEY);
    if (!raw) return DEFAULT_REMINDER_TIMES;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_REMINDER_TIMES;
    return normalizeTimeList(
      parsed.filter((v): v is string => typeof v === 'string')
    );
  } catch {
    return DEFAULT_REMINDER_TIMES;
  }
}

function saveTimes(times: string[]): void {
  try {
    localStorage.setItem(REMINDER_TIMES_KEY, JSON.stringify(times));
  } catch {
    // Ignore storage write errors
  }
}

function loadSavedTasks(): DailyTask[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(DAILY_TASKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is DailyTask =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.title === 'string'
    );
  } catch {
    return [];
  }
}

function saveTasks(tasks: DailyTask[]): void {
  try {
    localStorage.setItem(DAILY_TASKS_KEY, JSON.stringify(tasks));
  } catch {
    // Ignore storage write errors
  }
}

function formatCurrentHHMM(date: Date): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

function getPermissionState(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export function formatTimeDisplay(hhmm: string): string {
  const match = TIME_PATTERN.exec(hhmm);
  if (!match) return hhmm;
  const h = Number(match[1]);
  const m = match[2];
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${m} ${period}`;
}

export function useMotivationScheduler() {
  const [remindersEnabled, setRemindersEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      const saved = localStorage.getItem(REMINDERS_ENABLED_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  const [reminderTimes, setReminderTimes] = useState<string[]>(loadSavedTimes);
  const [tasks, setTasks] = useState<DailyTask[]>(loadSavedTasks);

  const [permissionState, setPermissionState] = useState<
    NotificationPermission | 'unsupported'
  >(getPermissionState);
  const [activeBannerMessage, setActiveBannerMessage] = useState<string | null>(
    null
  );

  useEffect(() => {
    saveTimes(reminderTimes);
  }, [reminderTimes]);

  useEffect(() => {
    saveTasks(tasks);
  }, [tasks]);

  const requestNotificationPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission === 'default') {
      try {
        const result = await Notification.requestPermission();
        setPermissionState(result);
      } catch {
        setPermissionState(getPermissionState());
      }
    } else {
      setPermissionState(Notification.permission);
    }
  }, []);

  const dispatchNotification = useCallback(
    (title: string, body: string) => {
      setActiveBannerMessage(body);

      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(title, {
            body,
            icon: NOTIFICATION_ICON,
          });
        } catch {
          // Fallback to in-app banner already set above
        }
      }
    },
    []
  );

  const checkSchedule = useCallback(() => {
    const now = new Date();
    const currentHHMM = formatCurrentHHMM(now);
    const datePrefix = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;

    // 1. Check daily motivation reminder times
    if (remindersEnabled && reminderTimes.includes(currentHHMM)) {
      const slot = `${datePrefix}-${currentHHMM}`;
      let alreadySent = false;
      try {
        alreadySent = localStorage.getItem(LAST_SENT_SLOT_KEY) === slot;
        if (!alreadySent) {
          localStorage.setItem(LAST_SENT_SLOT_KEY, slot);
        }
      } catch {
        // Proceed even if storage unavailable
      }
      if (!alreadySent) {
        dispatchNotification('S Entrance Quiz Reminder', MOTIVATION_MESSAGE);
      }
    }

    // 2. Check individual daily task reminders
    const dueTasks = tasks.filter(
      (t) =>
        !t.completed &&
        t.reminderEnabled &&
        TIME_PATTERN.test(t.reminderTime) &&
        t.reminderTime === currentHHMM
    );

    if (dueTasks.length > 0) {
      let sentTaskSlots: Record<string, string> = {};
      try {
        const raw = localStorage.getItem(LAST_TASK_SLOTS_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            sentTaskSlots = parsed as Record<string, string>;
          }
        }
      } catch {
        // Ignore parse failure
      }

      let updated = false;
      for (const task of dueTasks) {
        const taskSlot = `${datePrefix}-${currentHHMM}`;
        if (sentTaskSlots[task.id] === taskSlot) continue;
        sentTaskSlots[task.id] = taskSlot;
        updated = true;
        dispatchNotification(
          'Daily Task Reminder',
          `Task Reminder: ${task.title}`
        );
      }

      if (updated) {
        try {
          localStorage.setItem(
            LAST_TASK_SLOTS_KEY,
            JSON.stringify(sentTaskSlots)
          );
        } catch {
          // Ignore storage write failure
        }
      }
    }
  }, [dispatchNotification, reminderTimes, remindersEnabled, tasks]);

  useEffect(() => {
    checkSchedule();
    const intervalId = window.setInterval(checkSchedule, 10_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkSchedule();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [checkSchedule]);

  const toggleReminders = async () => {
    if (remindersEnabled) {
      setRemindersEnabled(false);
      try {
        localStorage.setItem(REMINDERS_ENABLED_KEY, 'false');
      } catch {
        // Ignore
      }
      return;
    }

    setRemindersEnabled(true);
    try {
      localStorage.setItem(REMINDERS_ENABLED_KEY, 'true');
    } catch {
      // Ignore
    }

    await requestNotificationPermission();
  };

  const addReminderTime = useCallback(
    (time: string): boolean => {
      if (!TIME_PATTERN.test(time)) return false;
      setReminderTimes((prev) => normalizeTimeList([...prev, time]));
      void requestNotificationPermission();
      return true;
    },
    [requestNotificationPermission]
  );

  const updateReminderTime = useCallback(
    (oldTime: string, newTime: string) => {
      if (!TIME_PATTERN.test(newTime)) return;
      setReminderTimes((prev) =>
        normalizeTimeList(prev.map((t) => (t === oldTime ? newTime : t)))
      );
    },
    []
  );

  const removeReminderTime = useCallback((time: string) => {
    setReminderTimes((prev) => prev.filter((t) => t !== time));
  }, []);

  const addDailyTask = useCallback(
    (input: {
      title: string;
      reminderEnabled: boolean;
      reminderTime: string;
    }) => {
      const cleanTitle = input.title.trim();
      if (!cleanTitle) return;
      const validTime = TIME_PATTERN.test(input.reminderTime)
        ? input.reminderTime
        : '';
      const shouldRemind = input.reminderEnabled && Boolean(validTime);

      const newTask: DailyTask = {
        id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        title: cleanTitle,
        completed: false,
        reminderEnabled: shouldRemind,
        reminderTime: validTime || '16:00',
        createdAt: Date.now(),
      };
      setTasks((prev) => [newTask, ...prev]);

      if (shouldRemind) {
        void requestNotificationPermission();
      }
    },
    [requestNotificationPermission]
  );

  const toggleTaskCompleted = useCallback((id: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t))
    );
  }, []);

  const toggleTaskReminder = useCallback(
    (id: string) => {
      setTasks((prev) =>
        prev.map((t) => {
          if (t.id !== id) return t;
          const nextEnabled = !t.reminderEnabled;
          if (nextEnabled) {
            void requestNotificationPermission();
          }
          return {
            ...t,
            reminderEnabled: nextEnabled,
            reminderTime: t.reminderTime || '16:00',
          };
        })
      );
    },
    [requestNotificationPermission]
  );

  const updateTaskReminderTime = useCallback(
    (id: string, newTime: string) => {
      if (!TIME_PATTERN.test(newTime)) return;
      setTasks((prev) =>
        prev.map((t) =>
          t.id === id
            ? { ...t, reminderTime: newTime, reminderEnabled: true }
            : t
        )
      );
      void requestNotificationPermission();
    },
    [requestNotificationPermission]
  );

  const deleteDailyTask = useCallback((id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const clearCompletedTasks = useCallback(() => {
    setTasks((prev) => prev.filter((t) => !t.completed));
  }, []);

  const triggerTestNotification = async () => {
    await requestNotificationPermission();
    dispatchNotification('S Entrance Quiz Reminder', MOTIVATION_MESSAGE);
  };

  const dismissBanner = () => setActiveBannerMessage(null);

  return {
    remindersEnabled,
    reminderTimes,
    tasks,
    permissionState,
    activeBannerMessage,
    toggleReminders,
    addReminderTime,
    updateReminderTime,
    removeReminderTime,
    addDailyTask,
    toggleTaskCompleted,
    toggleTaskReminder,
    updateTaskReminderTime,
    deleteDailyTask,
    clearCompletedTasks,
    triggerTestNotification,
    dismissBanner,
  };
}
