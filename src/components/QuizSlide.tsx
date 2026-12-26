import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  Flag,
  LayoutGrid,
  Loader2,
  XCircle,
} from 'lucide-react';
import type { AnswerRevealMode, OptionKey, QuizQuestion } from '../types/quiz';
import { formatQuestionSource } from '../utils/formatSource';
import { isAnswerCorrect } from '../utils/quizGrading';
import { InlineQuestionAsk } from './InlineQuestionAsk';

interface QuizSlideProps {
  questions: QuizQuestion[];
  currentIndex: number;
  selectedOption: OptionKey | null;
  selectedAnswers?: Record<number, OptionKey>;
  flaggedQuestionIds?: number[];
  score: number;
  answeredCount?: number;
  topic: string;
  answerMode?: AnswerRevealMode;
  remainingSeconds?: number | null;
  isStreamingMore?: boolean;
  isSavedToFlashcards?: boolean;
  onToggleSaveFlashcard?: (question: QuizQuestion) => void;
  onToggleFlagQuestion?: (questionId: number) => void;
  onJumpToQuestion?: (index: number) => void;
  onSelectOption: (option: OptionKey) => void;
  onPrevious?: () => void;
  onFinishExamEarly?: () => void;
  onNext: () => void;
}

const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function QuizSlide({
  questions,
  currentIndex,
  selectedOption,
  selectedAnswers = {},
  flaggedQuestionIds = [],
  score,
  answeredCount = 0,
  topic,
  answerMode = 'instant',
  remainingSeconds = null,
  isStreamingMore = false,
  isSavedToFlashcards = false,
  onToggleSaveFlashcard,
  onToggleFlagQuestion,
  onJumpToQuestion,
  onSelectOption,
  onPrevious,
  onFinishExamEarly,
  onNext,
}: QuizSlideProps) {
  const [showQuestionMap, setShowQuestionMap] = useState(false);
  const question = questions[currentIndex];
  const total = questions.length;
  const hasSelected = selectedOption !== null;
  const isFlagged = question ? flaggedQuestionIds.includes(question.id) : false;
  const unansweredCount = Math.max(0, total - answeredCount);
  const showInstantFeedback = answerMode === 'instant' && hasSelected;
  const userGotItRight =
    showInstantFeedback && selectedOption !== null
      ? isAnswerCorrect(question, selectedOption)
      : false;
  const waitingForNextStream =
    currentIndex === total - 1 && isStreamingMore;
  const isLast = currentIndex === total - 1 && !isStreamingMore;
  const progressPercent = Math.round(
    ((currentIndex + (hasSelected ? 1 : 0)) / Math.max(total, 1)) * 100
  );
  const isLowTime = remainingSeconds !== null && remainingSeconds <= 300;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      const key = e.key.toUpperCase();
      const canChooseOption = answerMode === 'deferred' || !hasSelected;
      if (canChooseOption) {
        if (key === 'A' || key === '1') {
          onSelectOption('A');
          return;
        }
        if (key === 'B' || key === '2') {
          onSelectOption('B');
          return;
        }
        if (key === 'C' || key === '3') {
          onSelectOption('C');
          return;
        }
        if (key === 'D' || key === '4') {
          onSelectOption('D');
          return;
        }
      }
      if (
        (hasSelected || answerMode === 'deferred') &&
        e.key === 'Enter' &&
        !waitingForNextStream
      ) {
        e.preventDefault();
        onNext();
      } else if (e.key === 'ArrowRight' && !waitingForNextStream) {
        e.preventDefault();
        onNext();
      } else if (
        e.key === 'ArrowLeft' &&
        onPrevious &&
        currentIndex > 0
      ) {
        e.preventDefault();
        onPrevious();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    answerMode,
    currentIndex,
    hasSelected,
    onNext,
    onPrevious,
    onSelectOption,
    waitingForNextStream,
  ]);

  if (!question) return null;

  const canGoPrevious = Boolean(onPrevious && currentIndex > 0);
  const nextButtonLabel = isLast
    ? answerMode === 'deferred'
      ? 'Finish & See Answers'
      : 'See Final Score'
    : hasSelected
      ? 'Next'
      : 'Pass & Next';

  return (
    <section className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
      {/* Slide Progress & Unboxed Meta */}
      <div className="mb-5 space-y-2.5 rounded-2xl border border-ui-border bg-ui-card p-4 backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <div className="flex min-w-0 items-center gap-2 text-ui-muted">
            <span className="font-semibold text-ui-text tabular-nums">
              Question {currentIndex + 1} of {total}
              {isStreamingMore ? '+' : ''}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate text-ui-muted">
              {question.subtopic || topic}
            </span>
          </div>
          <div className="flex items-center gap-3">
            {remainingSeconds !== null ? (
              <span
                className={`inline-flex items-center gap-1.5 font-mono text-sm font-bold tabular-nums ${
                  isLowTime
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-ui-text'
                }`}
              >
                <Clock className="h-4 w-4 text-ui-accent-text" />
                {formatCountdown(remainingSeconds)}
              </span>
            ) : null}
            <span className="font-mono text-sm font-semibold text-ui-accent-text tabular-nums">
              {answerMode === 'deferred'
                ? `Answered ${answeredCount}/${total}${isStreamingMore ? '+' : ''}`
                : `Score ${score}/${total}${isStreamingMore ? '+' : ''}`}
            </span>
          </div>
        </div>

        <div
          role="progressbar"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-1.5 w-full overflow-hidden rounded-full bg-ui-subtle"
        >
          <div
            className="h-full rounded-full bg-ui-accent transition-transform duration-200 ease-out"
            style={{
              transform: `scaleX(${progressPercent / 100})`,
              transformOrigin: 'left',
            }}
          />
        </div>

        {/* Question Map & Quick Jump Bar */}
        {onJumpToQuestion && total > 1 ? (
          <div className="pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={() => setShowQuestionMap((v) => !v)}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-ui-border bg-ui-subtle px-2.5 py-1 font-semibold text-ui-text transition-colors hover:border-ui-accent"
              >
                <LayoutGrid className="h-3.5 w-3.5 text-ui-accent-text" />
                <span>Question Map ({answeredCount}/{total})</span>
                {flaggedQuestionIds.length > 0 ? (
                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                    {flaggedQuestionIds.length} flagged
                  </span>
                ) : null}
                {showQuestionMap ? (
                  <ChevronUp className="h-3.5 w-3.5 text-ui-muted" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-ui-muted" />
                )}
              </button>

              {unansweredCount > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    const nextIdx = questions.findIndex(
                      (q, idx) => idx > currentIndex && !selectedAnswers[q.id]
                    );
                    const wrappedIdx =
                      nextIdx >= 0
                        ? nextIdx
                        : questions.findIndex((q) => !selectedAnswers[q.id]);
                    if (wrappedIdx >= 0 && wrappedIdx !== currentIndex) {
                      onJumpToQuestion(wrappedIdx);
                    }
                  }}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-ui-border bg-ui-subtle px-2.5 py-1 font-semibold text-ui-accent-text transition-colors hover:border-ui-accent tabular-nums"
                >
                  <span>Next Unanswered ({unansweredCount} left)</span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              ) : null}
            </div>

            {showQuestionMap ? (
              <div className="mt-3 border-t border-ui-border pt-3">
                <div className="mb-2 flex flex-wrap items-center gap-3 text-[11px] text-ui-muted">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-xs bg-ui-accent" />
                    Current
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500/75" />
                    Answered
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-xs border border-amber-500 bg-amber-500/25" />
                    Flagged
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-xs border border-ui-border bg-ui-subtle" />
                    Passed / Empty
                  </span>
                </div>
                <div className="grid max-h-44 grid-cols-6 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-10">
                  {questions.map((item, idx) => {
                    const isCurr = idx === currentIndex;
                    const isAns = Boolean(selectedAnswers[item.id]);
                    const isItemFlagged = flaggedQuestionIds.includes(item.id);

                    let chipClass =
                      'border-ui-border bg-ui-subtle text-ui-muted hover:border-ui-accent hover:text-ui-text';
                    if (isCurr) {
                      chipClass =
                        'border-ui-accent bg-ui-accent text-ui-accent-fg font-bold';
                    } else if (isItemFlagged) {
                      chipClass =
                        'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300 font-semibold';
                    } else if (isAns) {
                      chipClass =
                        'border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold';
                    }

                    return (
                      <button
                        key={`${item.id}-${idx}`}
                        type="button"
                        onClick={() => {
                          onJumpToQuestion(idx);
                        }}
                        aria-label={`Jump to question ${idx + 1}${isItemFlagged ? ' (flagged)' : isAns ? ' (answered)' : ' (unanswered)'}`}
                        className={`flex h-9 items-center justify-center rounded-lg border font-mono text-xs tabular-nums transition-colors ${chipClass}`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Question Slide */}
      <AnimatePresence mode="wait">
        <motion.div
          key={question.id}
          initial={{ opacity: 0, x: 14 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -14 }}
          transition={{ duration: 0.1, ease: [0.16, 1, 0.3, 1] }}
          className="rounded-2xl border border-ui-border bg-ui-card p-5 shadow-xs backdrop-blur-md sm:p-8"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 flex-1 items-start gap-2 rounded-lg border border-ui-border bg-ui-accent-soft px-3 py-2 font-mono text-xs font-medium text-ui-text tabular-nums">
              <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ui-accent-text" />
              <span className="leading-relaxed">
                {formatQuestionSource(question.source)}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {onToggleFlagQuestion ? (
                <button
                  type="button"
                  onClick={() => onToggleFlagQuestion(question.id)}
                  aria-label={isFlagged ? 'Unflag question' : 'Flag question for review'}
                  aria-pressed={isFlagged}
                  className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent ${
                    isFlagged
                      ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      : 'border-ui-border bg-ui-subtle text-ui-text hover:border-ui-accent'
                  }`}
                >
                  <Flag className="h-4 w-4" fill={isFlagged ? 'currentColor' : 'none'} />
                  <span className="hidden sm:inline">{isFlagged ? 'Flagged' : 'Flag'}</span>
                </button>
              ) : null}

              {onToggleSaveFlashcard ? (
                <button
                  type="button"
                  onClick={() => onToggleSaveFlashcard(question)}
                  aria-label={
                    isSavedToFlashcards
                      ? 'Remove question from flashcards'
                      : 'Save question to flashcards'
                  }
                  className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent ${
                    isSavedToFlashcards
                      ? 'border-ui-accent bg-ui-accent text-ui-accent-fg'
                      : 'border-ui-border bg-ui-subtle text-ui-text hover:border-ui-accent'
                  }`}
                >
                  {isSavedToFlashcards ? (
                    <>
                      <BookmarkCheck className="h-4 w-4" />
                      <span>Saved</span>
                    </>
                  ) : (
                    <>
                      <Bookmark className="h-4 w-4" />
                      <span>Save Card</span>
                    </>
                  )}
                </button>
              ) : null}
            </div>
          </div>

          <h2 className="font-display text-lg leading-snug font-semibold text-balance text-ui-text sm:text-xl">
            {question.question}
          </h2>

          {/* A, B, C, D Clickable Options */}
          <div className="mt-6 space-y-3" role="radiogroup" aria-label="Answer options">
            {OPTION_KEYS.map((key) => {
              const optionText = question.options[key];
              const isSelected = selectedOption === key;
              const isCorrectOption = question.correctOption === key;

              let containerStyle =
                'border-ui-border bg-ui-subtle text-ui-text hover:border-ui-accent hover:bg-ui-accent-soft';
              let badgeStyle =
                'border-ui-border bg-ui-card text-ui-accent-text';
              let statusLabel: string | null = null;

              if (answerMode === 'deferred' && isSelected) {
                containerStyle =
                  'border-ui-accent bg-ui-accent-soft text-ui-text';
                badgeStyle =
                  'border-ui-accent bg-ui-accent text-ui-accent-fg';
                statusLabel = 'Selected';
              } else if (showInstantFeedback) {
                if (isCorrectOption) {
                  containerStyle =
                    'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-500/80 dark:bg-emerald-950/45 dark:text-emerald-50';
                  badgeStyle =
                    'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-black';
                  statusLabel = 'Correct';
                } else if (isSelected) {
                  containerStyle =
                    'border-rose-500 bg-rose-50 text-rose-950 dark:border-rose-500/80 dark:bg-rose-950/45 dark:text-rose-50';
                  badgeStyle =
                    'border-rose-600 bg-rose-600 text-white dark:border-rose-500 dark:bg-rose-500 dark:text-white';
                  statusLabel = 'Incorrect';
                } else {
                  containerStyle =
                    'border-ui-border bg-ui-subtle/60 text-ui-muted opacity-65';
                  badgeStyle =
                    'border-ui-border bg-ui-card text-ui-muted';
                }
              }

              return (
                <button
                  key={key}
                  type="button"
                  disabled={showInstantFeedback}
                  onClick={() => onSelectOption(key)}
                  className={`flex min-h-[56px] w-full items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent disabled:cursor-default sm:px-4 ${containerStyle}`}
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border font-mono text-sm font-semibold ${badgeStyle}`}
                    >
                      {key}
                    </span>
                    <span className="text-base leading-snug">{optionText}</span>
                  </div>

                  {answerMode === 'deferred' && isSelected ? (
                    <span className="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-ui-accent-text">
                      <Check className="h-4 w-4" />
                      <span className="hidden sm:inline">{statusLabel}</span>
                    </span>
                  ) : null}

                  {showInstantFeedback && isCorrectOption ? (
                    <span className="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-5 w-5" />
                      <span className="hidden sm:inline">{statusLabel}</span>
                    </span>
                  ) : null}

                  {showInstantFeedback && isSelected && !isCorrectOption ? (
                    <span className="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
                      <XCircle className="h-5 w-5" />
                      <span className="hidden sm:inline">{statusLabel}</span>
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {/* Instant Feedback Explanation + Always-Visible Navigation Buttons */}
          <div className="mt-6 space-y-5">
            {showInstantFeedback ? (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className={`rounded-xl border p-4 ${
                  userGotItRight
                    ? 'border-emerald-300 bg-emerald-50/85 text-emerald-950 dark:border-emerald-900/70 dark:bg-emerald-950/35 dark:text-emerald-100'
                    : 'border-rose-300 bg-rose-50/85 text-rose-950 dark:border-rose-900/70 dark:bg-rose-950/35 dark:text-rose-100'
                }`}
              >
                <div className="flex items-start gap-2 text-sm font-semibold">
                  {userGotItRight ? (
                    <>
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span>
                        Correct! Answer is {question.correctOption}:{' '}
                        {question.correctOptionText}
                      </span>
                    </>
                  ) : (
                    <>
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                      <span>
                        Incorrect — the correct answer is{' '}
                        {question.correctOption}:{' '}
                        {question.correctOptionText}
                      </span>
                    </>
                  )}
                </div>
                <p className="mt-2 text-sm leading-relaxed opacity-95">
                  {question.explanation}
                </p>
                {question.answerKeyReference ? (
                  <p className="mt-2 font-mono text-xs opacity-75">
                    {question.answerKeyReference}
                  </p>
                ) : null}
              </motion.div>
            ) : null}

            <InlineQuestionAsk
              question={question}
              selectedOption={selectedOption}
              revealAnswer={answerMode !== 'deferred'}
              questionIdentity={`slide::${topic}::${question.id}::${question.question.slice(0, 48)}`}
            />

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ui-border pt-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!canGoPrevious}
                  onClick={() => onPrevious?.()}
                  className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-ui-border bg-ui-subtle px-4 py-3 text-sm font-semibold text-ui-text transition-colors hover:border-ui-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Previous</span>
                </button>

                {answerMode === 'deferred' && onFinishExamEarly && !isLast ? (
                  <button
                    type="button"
                    onClick={onFinishExamEarly}
                    className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-ui-border bg-ui-subtle px-4 py-3 text-sm font-semibold text-ui-accent-text transition-colors hover:border-ui-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent"
                  >
                    <Flag className="h-4 w-4" />
                    <span>Submit Exam</span>
                  </button>
                ) : null}
              </div>

              <button
                type="button"
                disabled={waitingForNextStream}
                onClick={onNext}
                className={`ml-auto inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-6 py-3 text-base font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent active:scale-[0.99] disabled:cursor-wait disabled:opacity-80 ${
                  hasSelected || isLast
                    ? 'bg-ui-accent text-ui-accent-fg hover:bg-ui-accent-hover'
                    : 'border border-ui-accent bg-ui-accent-soft text-ui-accent-text hover:bg-ui-accent hover:text-ui-accent-fg'
                }`}
              >
                {waitingForNextStream ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Loading next question...</span>
                  </>
                ) : (
                  <>
                    <span>{nextButtonLabel}</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
