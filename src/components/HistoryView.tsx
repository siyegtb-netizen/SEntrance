import { useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  History,
  Play,
  RotateCcw,
  Trash2,
  XCircle,
} from 'lucide-react';
import type {
  QuizHistoryEntry,
  QuizQuestion,
  SavedQuizProgress,
} from '../types/quiz';
import { formatQuestionSource } from '../utils/formatSource';

interface HistoryViewProps {
  entries: QuizHistoryEntry[];
  savedSessions?: SavedQuizProgress[];
  isQuestionSaved: (question: QuizQuestion) => boolean;
  onToggleSaveFlashcard: (question: QuizQuestion) => void;
  onRetakeEntry: (entry: QuizHistoryEntry) => void;
  onDeleteEntry: (id: string) => void;
  onClearAll: () => void;
  onResumeSavedSession?: (sessionKey: string) => void;
  onResetSavedSession?: (sessionKey: string) => void;
  onResetAllSavedSessions?: () => void;
  onBackToQuiz: () => void;
}

function formatHistoryDate(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return 'Recent';
  }
}

export function HistoryView({
  entries,
  savedSessions = [],
  isQuestionSaved,
  onToggleSaveFlashcard,
  onRetakeEntry,
  onDeleteEntry,
  onClearAll,
  onResumeSavedSession,
  onResetSavedSession,
  onResetAllSavedSessions,
  onBackToQuiz,
}: HistoryViewProps) {
  const [expandedId, setExpandedId] = useState<string | null>(
    entries[0]?.id ?? null
  );
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);
  const [confirmResetAllMemory, setConfirmResetAllMemory] = useState(false);

  return (
    <section className="mx-auto w-full max-w-4xl space-y-6 px-4 py-6 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-ui-border bg-ui-card p-5 backdrop-blur-md">
        <div>
          <p className="text-sm font-semibold text-ui-accent-text">
            Past Practice &amp; Saved Progress
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ui-text sm:text-3xl">
            Worked Questions History
          </h1>
          <p className="mt-1 text-sm text-ui-muted tabular-nums">
            {entries.length} completed{' '}
            {entries.length === 1 ? 'session' : 'sessions'}
            {savedSessions.length > 0
              ? ` · ${savedSessions.length} stopped in memory`
              : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {entries.length > 0 ? (
            confirmClearHistory ? (
              <div className="flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-2.5 py-1.5 dark:border-rose-900/70 dark:bg-rose-950/40">
                <span className="text-xs font-medium text-rose-800 dark:text-rose-200">
                  Delete all history?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClearAll();
                    setConfirmClearHistory(false);
                  }}
                  className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearHistory(false)}
                  className="rounded-lg border border-ui-border bg-ui-card px-2.5 py-1 text-xs font-medium text-ui-text"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearHistory(true)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-300 bg-ui-subtle px-3.5 text-sm font-medium whitespace-nowrap text-rose-600 transition-colors hover:bg-rose-50 dark:border-rose-900/70 dark:text-rose-400 dark:hover:bg-rose-950/40"
              >
                <Trash2 className="h-4 w-4" />
                <span>Clear All History</span>
              </button>
            )
          ) : null}

          <button
            type="button"
            onClick={onBackToQuiz}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-ui-border bg-ui-subtle px-4 text-sm font-medium whitespace-nowrap text-ui-text transition-colors hover:border-ui-accent"
          >
            Back to Dashboard
          </button>
        </div>
      </div>

      {/* Saved Exam Memory (Where Student Stopped) */}
      {savedSessions.length > 0 ? (
        <div className="rounded-2xl border border-ui-accent/60 bg-ui-card p-5 shadow-xs backdrop-blur-md">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-ui-text sm:text-lg">
                Exam Memory (Where You Stopped)
              </h2>
              <p className="text-xs text-ui-muted">
                Continue an exam from where you stopped, or reset a specific
                exam&apos;s memory to start fresh.
              </p>
            </div>

            {onResetAllSavedSessions && savedSessions.length > 1 ? (
              confirmResetAllMemory ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onResetAllSavedSessions();
                      setConfirmResetAllMemory(false);
                    }}
                    className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                  >
                    Confirm Reset All
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResetAllMemory(false)}
                    className="rounded-lg border border-ui-border bg-ui-subtle px-2.5 py-1.5 text-xs font-medium text-ui-text"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmResetAllMemory(true)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-rose-300 bg-ui-subtle px-3 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50 dark:border-rose-900/70 dark:text-rose-400 dark:hover:bg-rose-950/40"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset All Memory</span>
                </button>
              )
            ) : null}
          </div>

          <div className="divide-y divide-ui-border">
            {savedSessions.map((sess) => (
              <div
                key={sess.sessionKey}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ui-text">
                    {sess.title}
                  </p>
                  <p className="mt-0.5 text-xs text-ui-muted tabular-nums">
                    Stopped at Question {sess.currentIndex + 1} of {sess.total}{' '}
                    · {sess.answeredCount} answered ·{' '}
                    {formatHistoryDate(sess.updatedAt)}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {onResumeSavedSession ? (
                    <button
                      type="button"
                      onClick={() => onResumeSavedSession(sess.sessionKey)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-ui-accent px-3 text-xs font-semibold whitespace-nowrap text-ui-accent-fg transition-colors hover:bg-ui-accent-hover"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>Continue (Q#{sess.currentIndex + 1})</span>
                    </button>
                  ) : null}

                  {onResetSavedSession ? (
                    <button
                      type="button"
                      onClick={() => onResetSavedSession(sess.sessionKey)}
                      aria-label={`Reset saved exam memory for ${sess.title}`}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-ui-border bg-ui-subtle px-3 text-xs font-semibold whitespace-nowrap text-ui-muted transition-colors hover:border-rose-500 hover:text-rose-600 dark:hover:text-rose-400"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reset Memory</span>
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {entries.length === 0 ? (
        <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl border border-ui-border bg-ui-card p-8 text-center backdrop-blur-md">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-ui-accent-soft text-ui-accent-text">
            <History className="h-6 w-6" />
          </div>
          <h2 className="font-display text-lg font-semibold text-ui-text">
            No completed quiz history yet
          </h2>
          <p className="mt-1 max-w-sm text-sm text-ui-muted">
            Complete a quiz and your worked questions, scores, and explanations
            will appear here so you can review, retake, or delete them anytime.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {entries.map((entry) => {
            const isExpanded = expandedId === entry.id;
            const percent =
              entry.total > 0
                ? Math.round((entry.score / entry.total) * 100)
                : 0;

            return (
              <div
                key={entry.id}
                className="overflow-hidden rounded-2xl border border-ui-border bg-ui-card shadow-xs backdrop-blur-md"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-6">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedId(isExpanded ? null : entry.id)
                    }
                    className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent"
                  >
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ui-muted tabular-nums">
                      <span>{formatHistoryDate(entry.createdAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">
                        {entry.fileNames.join(', ')}
                      </span>
                    </div>
                    <h2 className="mt-1 font-display text-base font-semibold text-ui-text sm:text-lg">
                      {entry.topic}
                    </h2>
                    <p className="mt-0.5 font-mono text-xs font-semibold text-ui-accent-text tabular-nums">
                      Score {entry.score}/{entry.total} ({percent}%) ·{' '}
                      {entry.questions.length} questions
                    </p>
                  </button>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onRetakeEntry(entry)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-ui-border bg-ui-subtle px-3 text-xs font-semibold whitespace-nowrap text-ui-text transition-colors hover:border-ui-accent"
                    >
                      <RotateCcw className="h-3.5 w-3.5 text-ui-accent-text" />
                      <span>Retake</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteEntry(entry.id)}
                      aria-label={`Delete history session ${entry.topic}`}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-ui-border bg-ui-subtle px-3 text-xs font-semibold whitespace-nowrap text-ui-muted transition-colors hover:border-rose-500 hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedId(isExpanded ? null : entry.id)
                      }
                      aria-label={
                        isExpanded ? 'Collapse questions' : 'Expand questions'
                      }
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-ui-muted hover:bg-ui-subtle"
                    >
                      {isExpanded ? (
                        <ChevronUp className="h-5 w-5" />
                      ) : (
                        <ChevronDown className="h-5 w-5" />
                      )}
                    </button>
                  </div>
                </div>

                {isExpanded ? (
                  <div className="divide-y divide-ui-border border-t border-ui-border px-4 sm:px-6">
                    {entry.questions.map((q, idx) => {
                      const rec = entry.answers.find(
                        (a) => a.questionId === q.id
                      );
                      const isCorrect = rec?.isCorrect ?? false;
                      const saved = isQuestionSaved(q);

                      return (
                        <div key={q.id} className="space-y-2 py-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-mono text-xs text-ui-accent-text tabular-nums">
                              {formatQuestionSource(q.source)}
                            </p>
                            <button
                              type="button"
                              onClick={() => onToggleSaveFlashcard(q)}
                              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                                saved
                                  ? 'border-ui-accent bg-ui-accent text-ui-accent-fg'
                                  : 'border-ui-border bg-ui-subtle text-ui-text hover:border-ui-accent'
                              }`}
                            >
                              {saved ? (
                                <>
                                  <BookmarkCheck className="h-3.5 w-3.5" />
                                  <span>Saved</span>
                                </>
                              ) : (
                                <>
                                  <Bookmark className="h-3.5 w-3.5" />
                                  <span>Save Card</span>
                                </>
                              )}
                            </button>
                          </div>

                          <div className="flex items-start justify-between gap-3">
                            <p className="text-sm font-semibold text-ui-text">
                              <span className="mr-2 font-mono text-ui-muted tabular-nums">
                                {idx + 1}.
                              </span>
                              {q.question}
                            </p>
                            {rec ? (
                              isCorrect ? (
                                <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                                  <CheckCircle2 className="h-4 w-4" />
                                  <span>Correct</span>
                                </span>
                              ) : (
                                <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
                                  <XCircle className="h-4 w-4" />
                                  <span>Incorrect</span>
                                </span>
                              )
                            ) : (
                              <span className="shrink-0 text-xs text-ui-muted">
                                Unanswered
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ui-muted">
                            {rec ? (
                              <span>
                                Your answer:{' '}
                                <strong className="font-mono text-ui-text">
                                  {rec.selectedOption}.{' '}
                                  {q.options[rec.selectedOption]}
                                </strong>
                              </span>
                            ) : null}
                            <span className="text-emerald-700 dark:text-emerald-400">
                              Correct answer:{' '}
                              <strong className="font-mono">
                                {q.correctOption}.{' '}
                                {q.correctOptionText ||
                                  q.options[q.correctOption]}
                              </strong>
                            </span>
                          </div>

                          {q.explanation ? (
                            <p className="text-sm leading-relaxed text-ui-muted">
                              {q.explanation}
                            </p>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
