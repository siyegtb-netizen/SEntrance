import { useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  FilePlus2,
  Layers,
  Play,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import type { QuizAnswerRecord, QuizQuestion } from '../types/quiz';
import { formatQuestionSource } from '../utils/formatSource';
import { InlineQuestionAsk } from './InlineQuestionAsk';

interface QuizSummaryProps {
  questions: QuizQuestion[];
  answers: QuizAnswerRecord[];
  topic: string;
  fileName: string;
  timeSpentSeconds?: number | null;
  isQuestionSaved: (question: QuizQuestion) => boolean;
  onToggleSaveFlashcard: (question: QuizQuestion) => void;
  onSaveMissedToFlashcards?: (missedQuestions: QuizQuestion[]) => number;
  onPracticeMissed?: (missedQuestions: QuizQuestion[]) => void;
  onOpenFlashcards: () => void;
  onRestart: () => void;
  onTryAnotherTopic: () => void;
}

type ReviewFilter = 'all' | 'missed' | 'correct';

function formatDurationUsed(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

export function QuizSummary({
  questions,
  answers,
  topic,
  fileName,
  timeSpentSeconds = null,
  isQuestionSaved,
  onToggleSaveFlashcard,
  onSaveMissedToFlashcards,
  onPracticeMissed,
  onOpenFlashcards,
  onRestart,
  onTryAnotherTopic,
}: QuizSummaryProps) {
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('all');
  const [savedBulkNotice, setSavedBulkNotice] = useState<string | null>(null);

  const total = questions.length;
  const answerByQuestionId = useMemo(() => {
    const map = new Map<number, QuizAnswerRecord>();
    for (const a of answers) {
      map.set(a.questionId, a);
    }
    return map;
  }, [answers]);

  const correctCount = useMemo(
    () => questions.filter((q) => answerByQuestionId.get(q.id)?.isCorrect).length,
    [questions, answerByQuestionId]
  );
  const missedQuestions = useMemo(
    () => questions.filter((q) => !answerByQuestionId.get(q.id)?.isCorrect),
    [questions, answerByQuestionId]
  );
  const wrongCount = missedQuestions.length;
  const percentage = total > 0 ? Math.round((correctCount / total) * 100) : 0;

  const filteredQuestions = useMemo(() => {
    return questions
      .map((q, originalIndex) => ({
        q,
        originalIndex,
        record: answerByQuestionId.get(q.id),
      }))
      .filter(({ record }) => {
        const isCorrect = record?.isCorrect ?? false;
        if (reviewFilter === 'missed') return !isCorrect;
        if (reviewFilter === 'correct') return isCorrect;
        return true;
      });
  }, [questions, answerByQuestionId, reviewFilter]);

  let verdictTitle = 'Keep practicing';
  let verdictMessage =
    'Review the explanations below and retake the quiz to lock in the core concepts.';

  if (percentage >= 85) {
    verdictTitle = 'Strong mastery';
    verdictMessage =
      'You are well prepared on this unit. Try another topic or increase the question count to push further.';
  } else if (percentage >= 60) {
    verdictTitle = 'Solid progress';
    verdictMessage =
      'You have a good grasp of the material. Check the missed questions below to close the remaining gaps.';
  }

  return (
    <section className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-10">
      {/* Score Overview Card */}
      <div className="rounded-2xl border border-ui-border bg-ui-card p-6 shadow-xs backdrop-blur-md sm:p-8">
        <div className="space-y-2">
          <p className="text-sm font-medium text-ui-muted">
            {topic} · {fileName}
            {timeSpentSeconds !== null
              ? ` · Time: ${formatDurationUsed(timeSpentSeconds)}`
              : ''}
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ui-text sm:text-3xl">
            {verdictTitle}
          </h1>
          <p className="text-sm leading-relaxed text-ui-muted">
            {verdictMessage}
          </p>
        </div>

        {/* Score Metrics Row */}
        <div className="mt-6 grid grid-cols-3 gap-4 border-y border-ui-border py-5">
          <div>
            <p className="text-xs font-medium text-ui-muted">Final Score</p>
            <p className="mt-1 font-display text-2xl font-bold text-ui-text tabular-nums sm:text-3xl">
              {correctCount}/{total}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-ui-muted">Accuracy</p>
            <p className="mt-1 font-display text-2xl font-bold text-ui-accent-text tabular-nums sm:text-3xl">
              {percentage}%
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-ui-muted">Breakdown</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold tabular-nums">
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                {correctCount}
              </span>
              <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
                <XCircle className="h-4 w-4" />
                {wrongCount}
              </span>
            </div>
          </div>
        </div>

        {/* Primary Actions */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          {missedQuestions.length > 0 && onPracticeMissed ? (
            <button
              type="button"
              onClick={() => onPracticeMissed(missedQuestions)}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-ui-accent px-5 py-3 text-sm font-semibold whitespace-nowrap text-ui-accent-fg transition-colors hover:bg-ui-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent active:scale-[0.99]"
            >
              <Play className="h-4 w-4" />
              <span>Retry Missed ({missedQuestions.length})</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={onRestart}
            className={`inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent active:scale-[0.99] ${
              missedQuestions.length > 0 && onPracticeMissed
                ? 'border border-ui-border bg-ui-subtle text-ui-text hover:border-ui-accent'
                : 'bg-ui-accent text-ui-accent-fg hover:bg-ui-accent-hover'
            }`}
          >
            <RotateCcw className="h-4 w-4" />
            <span>Restart All</span>
          </button>
          <button
            type="button"
            onClick={onTryAnotherTopic}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border border-ui-border bg-ui-subtle px-5 py-3 text-sm font-semibold whitespace-nowrap text-ui-text transition-colors hover:border-ui-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent active:scale-[0.99]"
          >
            <FilePlus2 className="h-4 w-4" />
            <span>Try Another Topic</span>
          </button>
          <button
            type="button"
            onClick={onOpenFlashcards}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border border-ui-border bg-ui-subtle px-5 py-3 text-sm font-semibold whitespace-nowrap text-ui-text transition-colors hover:border-ui-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent active:scale-[0.99]"
          >
            <Layers className="h-4 w-4 text-ui-accent-text" />
            <span>Flashcards</span>
          </button>
        </div>

        {missedQuestions.length > 0 && onSaveMissedToFlashcards ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-ui-border pt-3">
            <button
              type="button"
              onClick={() => {
                const added = onSaveMissedToFlashcards(missedQuestions);
                setSavedBulkNotice(
                  added > 0
                    ? `Saved ${added} missed question${added === 1 ? '' : 's'} to Flashcards.`
                    : 'All missed questions are already saved in Flashcards.'
                );
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-ui-border bg-ui-subtle px-3 py-1.5 text-xs font-semibold text-ui-accent-text transition-colors hover:border-ui-accent"
            >
              <Bookmark className="h-3.5 w-3.5" />
              <span>Save All Missed ({missedQuestions.length}) to Flashcards</span>
            </button>
            {savedBulkNotice ? (
              <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                {savedBulkNotice}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Detailed Answer Review */}
      <div className="rounded-2xl border border-ui-border bg-ui-card p-5 shadow-xs backdrop-blur-md sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold text-ui-text">
            Question Review
          </h2>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {(
              [
                { key: 'all', label: `All (${total})` },
                { key: 'missed', label: `Missed (${wrongCount})` },
                { key: 'correct', label: `Correct (${correctCount})` },
              ] as const
            ).map((tab) => {
              const active = reviewFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setReviewFilter(tab.key)}
                  className={`min-h-[34px] rounded-lg border px-2.5 font-semibold tabular-nums transition-colors ${
                    active
                      ? 'border-ui-accent bg-ui-accent text-ui-accent-fg'
                      : 'border-ui-border bg-ui-subtle text-ui-muted hover:text-ui-text'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4 divide-y divide-ui-border">
          {filteredQuestions.map(({ q, originalIndex, record }) => {
            const isCorrect = record?.isCorrect ?? false;
            const userChoice = record?.selectedOption;
            const isSkipped = !record;
            const saved = isQuestionSaved(q);

            return (
              <div key={q.id} className="space-y-2 py-5 first:pt-2 last:pb-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-mono text-xs text-ui-accent-text tabular-nums">
                    {formatQuestionSource(q.source)}
                  </p>
                  <button
                    type="button"
                    onClick={() => onToggleSaveFlashcard(q)}
                    className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 text-xs font-medium whitespace-nowrap transition-colors ${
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
                      {originalIndex + 1}.
                    </span>
                    {q.question}
                  </p>
                  {isCorrect ? (
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Correct</span>
                    </span>
                  ) : isSkipped ? (
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
                      <XCircle className="h-4 w-4" />
                      <span>Skipped</span>
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
                      <XCircle className="h-4 w-4" />
                      <span>Incorrect</span>
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ui-muted">
                  {userChoice ? (
                    <span>
                      Your answer:{' '}
                      <strong className="font-mono text-ui-text">
                        {userChoice}. {q.options[userChoice]}
                      </strong>
                    </span>
                  ) : (
                    <span>No option selected</span>
                  )}
                  {!isCorrect ? (
                    <span className="text-emerald-700 dark:text-emerald-400">
                      Correct answer:{' '}
                      <strong className="font-mono">
                        {q.correctOption}. {q.correctOptionText || q.options[q.correctOption]}
                      </strong>
                    </span>
                  ) : null}
                </div>

                <p className="text-sm leading-relaxed text-ui-muted">
                  {q.explanation}
                </p>
                {q.answerKeyReference ? (
                  <p className="font-mono text-xs text-ui-muted">
                    {q.answerKeyReference}
                  </p>
                ) : null}

                <InlineQuestionAsk
                  question={q}
                  selectedOption={userChoice ?? null}
                  revealAnswer
                  questionIdentity={`summary::${q.id}::${q.question.slice(0, 48)}`}
                  compact
                />
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
