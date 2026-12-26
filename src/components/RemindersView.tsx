import { useState } from 'react';
import {
  Bell,
  BellOff,
  Check,
  CheckCircle2,
  Clock,
  ListTodo,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { DailyTask } from '../types/quiz';
import {
  formatTimeDisplay,
  MOTIVATION_MESSAGE,
} from '../utils/useMotivationScheduler';

interface RemindersViewProps {
  tasks: DailyTask[];
  remindersEnabled: boolean;
  reminderTimes: string[];
  permissionState: NotificationPermission | 'unsupported';
  onAddDailyTask: (input: {
    title: string;
    reminderEnabled: boolean;
    reminderTime: string;
  }) => void;
  onToggleTaskCompleted: (id: string) => void;
  onToggleTaskReminder: (id: string) => void;
  onUpdateTaskReminderTime: (id: string, time: string) => void;
  onDeleteDailyTask: (id: string) => void;
  onClearCompletedTasks: () => void;
  onToggleReminders: () => void;
  onAddReminderTime: (time: string) => boolean;
  onUpdateReminderTime: (oldTime: string, newTime: string) => void;
  onRemoveReminderTime: (time: string) => void;
  onTestReminder: () => void;
  onBackToQuiz: () => void;
}

export function RemindersView({
  tasks,
  remindersEnabled,
  reminderTimes,
  permissionState,
  onAddDailyTask,
  onToggleTaskCompleted,
  onToggleTaskReminder,
  onUpdateTaskReminderTime,
  onDeleteDailyTask,
  onClearCompletedTasks,
  onToggleReminders,
  onAddReminderTime,
  onUpdateReminderTime,
  onRemoveReminderTime,
  onTestReminder,
  onBackToQuiz,
}: RemindersViewProps) {
  const [taskTitle, setTaskTitle] = useState<string>('');
  const [taskRemindEnabled, setTaskRemindEnabled] = useState<boolean>(true);
  const [taskRemindTime, setTaskRemindTime] = useState<string>('16:00');
  const [newMotivationTime, setNewMotivationTime] = useState<string>('19:00');

  const pendingCount = tasks.filter((t) => !t.completed).length;
  const completedCount = tasks.length - pendingCount;

  const handleTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    onAddDailyTask({
      title: taskTitle.trim(),
      reminderEnabled: taskRemindEnabled,
      reminderTime: taskRemindTime,
    });
    setTaskTitle('');
  };

  const handleAddMotivation = () => {
    if (!newMotivationTime) return;
    onAddReminderTime(newMotivationTime);
  };

  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-ui-border bg-ui-card p-5 backdrop-blur-md">
        <div>
          <p className="text-sm font-semibold text-ui-accent-text">
            Daily Planner &amp; Alerts
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ui-text sm:text-3xl">
            Daily Tasks &amp; Reminders
          </h1>
          <p className="mt-1 text-sm text-ui-muted tabular-nums">
            {pendingCount} {pendingCount === 1 ? 'task' : 'tasks'} remaining ·{' '}
            {completedCount} done
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToQuiz}
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-ui-border bg-ui-subtle px-4 text-sm font-medium whitespace-nowrap text-ui-text transition-colors hover:border-ui-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent"
        >
          Back to Dashboard
        </button>
      </div>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        {/* Left Primary Column: Daily Tasks with Per-Task Reminders */}
        <div className="space-y-6 lg:col-span-7">
          <form
            onSubmit={handleTaskSubmit}
            className="space-y-4 rounded-2xl border border-ui-border bg-ui-card p-5 shadow-xs backdrop-blur-md sm:p-6"
          >
            <div>
              <h2 className="font-display text-base font-semibold text-ui-text">
                Add a Task for Today
              </h2>
              <p className="mt-0.5 text-xs text-ui-muted">
                Write what you need to study today and optionally attach a
                reminder time.
              </p>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="daily-task-input"
                className="block text-xs font-semibold text-ui-muted"
              >
                Task Description
              </label>
              <input
                id="daily-task-input"
                type="text"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="e.g., Solve 2018 E.C. History Entrance Exam or Economics Unit 2..."
                className="min-h-[48px] w-full rounded-xl border border-ui-border bg-ui-subtle px-3.5 py-2.5 text-sm text-ui-text placeholder:text-ui-muted/70 focus:border-ui-accent focus:ring-2 focus:ring-ui-accent/20 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setTaskRemindEnabled((prev) => !prev)}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                  taskRemindEnabled
                    ? 'border-ui-accent bg-ui-accent-soft text-ui-accent-text'
                    : 'border-ui-border bg-ui-subtle text-ui-muted hover:border-ui-accent'
                }`}
              >
                {taskRemindEnabled ? (
                  <>
                    <Bell className="h-4 w-4" />
                    <span>Reminder On</span>
                  </>
                ) : (
                  <>
                    <BellOff className="h-4 w-4" />
                    <span>No Reminder</span>
                  </>
                )}
              </button>

              {taskRemindEnabled ? (
                <div className="flex items-center gap-2 rounded-xl border border-ui-border bg-ui-subtle px-3">
                  <Clock className="h-4 w-4 shrink-0 text-ui-accent-text" />
                  <input
                    type="time"
                    value={taskRemindTime}
                    aria-label="Task reminder time"
                    onChange={(e) => {
                      if (e.target.value) setTaskRemindTime(e.target.value);
                    }}
                    className="min-h-[42px] bg-transparent font-mono text-sm font-medium text-ui-text focus:outline-none"
                  />
                </div>
              ) : null}

              <button
                type="submit"
                disabled={!taskTitle.trim()}
                className="ml-auto inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-ui-accent px-5 text-sm font-semibold whitespace-nowrap text-ui-accent-fg transition-colors hover:bg-ui-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Plus className="h-4 w-4" />
                <span>Add Task</span>
              </button>
            </div>
          </form>

          {/* Daily Task List */}
          <div className="rounded-2xl border border-ui-border bg-ui-card p-5 shadow-xs backdrop-blur-md sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-ui-text">
                Today&apos;s Tasks ({tasks.length})
              </h2>
              {completedCount > 0 ? (
                <button
                  type="button"
                  onClick={onClearCompletedTasks}
                  className="inline-flex min-h-[36px] items-center rounded-lg px-2.5 text-xs font-medium text-ui-accent-text transition-colors hover:bg-ui-accent-soft"
                >
                  Clear Completed
                </button>
              ) : null}
            </div>

            {tasks.length === 0 ? (
              <div className="flex min-h-[180px] flex-col items-center justify-center rounded-xl border border-dashed border-ui-border p-6 text-center">
                <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-xl bg-ui-accent-soft text-ui-accent-text">
                  <ListTodo className="h-5 w-5" />
                </div>
                <p className="text-sm font-semibold text-ui-text">
                  No tasks added yet
                </p>
                <p className="mt-1 max-w-xs text-xs text-ui-muted">
                  Write your daily study goals above and attach a reminder time
                  so you stay on track.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-ui-border">
                {tasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex flex-col gap-3 py-3.5 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <button
                        type="button"
                        onClick={() => onToggleTaskCompleted(task.id)}
                        aria-label={
                          task.completed
                            ? `Mark "${task.title}" as pending`
                            : `Mark "${task.title}" as completed`
                        }
                        className={`mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                          task.completed
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-ui-border bg-ui-subtle text-transparent hover:border-ui-accent'
                        }`}
                      >
                        <Check className="h-4 w-4" />
                      </button>

                      <div className="min-w-0 flex-1 pt-1">
                        <p
                          className={`text-sm font-medium break-words ${
                            task.completed
                              ? 'text-ui-muted line-through'
                              : 'text-ui-text'
                          }`}
                        >
                          {task.title}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ui-muted tabular-nums">
                          {task.completed ? (
                            <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Done
                            </span>
                          ) : task.reminderEnabled && task.reminderTime ? (
                            <span className="text-ui-accent-text">
                              Reminder at {formatTimeDisplay(task.reminderTime)}
                            </span>
                          ) : (
                            <span>No reminder active</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2 pl-13 sm:pl-0">
                      <button
                        type="button"
                        onClick={() => onToggleTaskReminder(task.id)}
                        aria-label={
                          task.reminderEnabled
                            ? 'Turn off task reminder'
                            : 'Turn on task reminder'
                        }
                        className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                          task.reminderEnabled
                            ? 'border-ui-accent bg-ui-accent-soft text-ui-accent-text'
                            : 'border-ui-border bg-ui-subtle text-ui-muted hover:border-ui-accent'
                        }`}
                      >
                        {task.reminderEnabled ? (
                          <Bell className="h-3.5 w-3.5" />
                        ) : (
                          <BellOff className="h-3.5 w-3.5" />
                        )}
                      </button>

                      <input
                        type="time"
                        value={task.reminderTime}
                        aria-label={`Reminder time for ${task.title}`}
                        onChange={(e) => {
                          if (e.target.value) {
                            onUpdateTaskReminderTime(task.id, e.target.value);
                          }
                        }}
                        className="min-h-[40px] rounded-lg border border-ui-border bg-ui-subtle px-2 font-mono text-xs text-ui-text focus:border-ui-accent focus:outline-none"
                      />

                      <button
                        type="button"
                        onClick={() => onDeleteDailyTask(task.id)}
                        aria-label={`Delete task ${task.title}`}
                        className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-ui-border bg-ui-subtle text-ui-muted transition-colors hover:border-rose-500 hover:text-rose-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Adjustable Daily Motivation Reminders */}
        <div className="space-y-6 lg:col-span-5">
          <div className="space-y-4 rounded-2xl border border-ui-border bg-ui-card p-5 shadow-xs backdrop-blur-md sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-ui-text">
                  Daily Motivation Alerts
                </h2>
                <p className="mt-0.5 text-xs text-ui-muted tabular-nums">
                  {reminderTimes.length === 0
                    ? 'No times set'
                    : `${reminderTimes.length} ${
                        reminderTimes.length === 1 ? 'time' : 'times'
                      } active`}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={onTestReminder}
                  className="inline-flex min-h-[40px] items-center rounded-lg border border-ui-border bg-ui-subtle px-2.5 text-xs font-medium whitespace-nowrap text-ui-text transition-colors hover:border-ui-accent"
                >
                  Test
                </button>
                <button
                  type="button"
                  onClick={onToggleReminders}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
                    remindersEnabled
                      ? 'border-ui-accent bg-ui-accent text-ui-accent-fg hover:bg-ui-accent-hover'
                      : 'border-ui-border bg-ui-subtle text-ui-muted'
                  }`}
                >
                  {remindersEnabled ? (
                    <>
                      <Bell className="h-3.5 w-3.5" />
                      <span>On</span>
                    </>
                  ) : (
                    <>
                      <BellOff className="h-3.5 w-3.5" />
                      <span>Off</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <p className="rounded-xl border border-ui-border bg-ui-subtle p-3 text-xs italic text-ui-muted">
              &ldquo;{MOTIVATION_MESSAGE}&rdquo;
            </p>

            {/* Editable Times List */}
            {reminderTimes.length > 0 ? (
              <div className="space-y-2 border-t border-ui-border pt-3">
                {reminderTimes.map((time) => (
                  <div
                    key={time}
                    className="flex items-center justify-between gap-2 rounded-xl border border-ui-border bg-ui-subtle px-3 py-1.5"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <Clock className="h-3.5 w-3.5 shrink-0 text-ui-accent-text" />
                      <input
                        type="time"
                        value={time}
                        aria-label={`Edit reminder time ${formatTimeDisplay(time)}`}
                        onChange={(e) => {
                          if (e.target.value) {
                            onUpdateReminderTime(time, e.target.value);
                          }
                        }}
                        className="min-h-[36px] rounded-md bg-transparent font-mono text-sm font-medium text-ui-text focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveReminderTime(time)}
                      aria-label={`Remove ${formatTimeDisplay(time)} reminder`}
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ui-muted transition-colors hover:bg-ui-card hover:text-ui-accent-text"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            ) : null}

            {/* Add Custom Time */}
            <div className="flex items-center gap-2 pt-1">
              <input
                type="time"
                value={newMotivationTime}
                aria-label="Choose new reminder time"
                onChange={(e) => setNewMotivationTime(e.target.value)}
                className="min-h-[44px] flex-1 rounded-xl border border-ui-border bg-ui-subtle px-3 font-mono text-sm text-ui-text focus:border-ui-accent focus:ring-2 focus:ring-ui-accent/20 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddMotivation}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-ui-accent bg-ui-accent-soft px-3.5 text-xs font-semibold whitespace-nowrap text-ui-accent-text transition-colors hover:bg-ui-accent hover:text-ui-accent-fg"
              >
                <Plus className="h-4 w-4" />
                <span>Add Time</span>
              </button>
            </div>

            {permissionState === 'denied' ? (
              <p className="text-xs text-rose-600 dark:text-rose-400">
                Browser notifications are blocked in your browser settings.
                In-app reminder banners will still appear while the app is open.
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
