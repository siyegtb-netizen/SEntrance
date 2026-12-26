import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Bookmark,
  ChevronDown,
  ChevronUp,
  Clock,
  FileCheck2,
  GraduationCap,
  Play,
  RotateCcw,
  Search,
  Timer,
  Trash2,
  WifiOff,
} from 'lucide-react';
import { ESSLCE_YEARS } from '../data/ethiopianCurriculum';
import {
  ENGLISH_EXAM_CATEGORIES,
  ENGLISH_SAT_SUBJECTS,
  makeEnglishSatProgressKey,
  SAT_EXAM_CATEGORIES,
} from '../data/englishSatExams';
import type {
  EnglishSatExamQuestion,
  EnglishSatProgressRecord,
  EnglishSatSubject,
  EsslceYear,
  QuizQuestion,
  SavedQuizProgress,
} from '../types/quiz';
import { makeEnglishSatSessionKey } from '../utils/quizSessionStorage';
import { InlineQuestionAsk } from './InlineQuestionAsk';

interface EnglishSatViewProps {
  questions: EnglishSatExamQuestion[];
  progress: Record<string, EnglishSatProgressRecord>;
  inProgressSessions?: Record<string, SavedQuizProgress>;
  isQuestionSaved: (q: QuizQuestion) => boolean;
  onToggleSaveFlashcard: (q: QuizQuestion) => void;
  onLaunchExamSet: (params: {
    title: string;
    questions: EnglishSatExamQuestion[];
    progressMeta: {
      key: string;
      subject: EnglishSatSubject;
      examYear: EsslceYear | 'All Years';
      category: string;
    };
    timedSeconds?: number;
    sessionKey?: string;
    forceRestart?: boolean;
  }) => void;
  onResetSavedSession?: (sessionKey: string) => void;
  onBack: () => void;
}

type YearFilter = 'All Years' | EsslceYear;

export function EnglishSatView({
  questions,
  progress,
  inProgressSessions = {},
  isQuestionSaved,
  onToggleSaveFlashcard,
  onLaunchExamSet,
  onResetSavedSession,
  onBack,
}: EnglishSatViewProps) {
  const [activeSubject, setActiveSubject] =
    useState<EnglishSatSubject>('English');
  const [yearFilter, setYearFilter] = useState<YearFilter>('All Years');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);

  const subjectQuestions = useMemo(
    () => questions.filter((q) => q.subject === activeSubject),
    [questions, activeSubject]
  );

  const filteredQuestions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return subjectQuestions.filter((q) => {
      if (yearFilter !== 'All Years' && q.examYear !== yearFilter) return false;
      if (!query) return true;
      return (
        q.question.toLowerCase().includes(query) ||
        q.examCategory.toLowerCase().includes(query) ||
        q.explanation.toLowerCase().includes(query)
      );
    });
  }, [subjectQuestions, yearFilter, searchQuery]);

  const categories =
    activeSubject === 'English'
      ? ENGLISH_EXAM_CATEGORIES
      : SAT_EXAM_CATEGORIES;

  const fullSetKey = makeEnglishSatProgressKey(
    activeSubject,
    yearFilter,
    'Full Exam Paper'
  );
  const fullSetProgress = progress[fullSetKey];
  const fullSetInstantSessionKey = makeEnglishSatSessionKey(fullSetKey, 'instant');
  const fullSetTimedSessionKey = makeEnglishSatSessionKey(fullSetKey, 'deferred');
  const savedFullInstant = inProgressSessions[fullSetInstantSessionKey];
  const savedFullTimed = inProgressSessions[fullSetTimedSessionKey];

  const completedSetsCount = Object.values(progress).filter(
    (p) => p.subject === activeSubject
  ).length;

  const totalQuestionCount = questions.length;
  const englishCount = questions.filter((q) => q.subject === 'English').length;
  const satCount = questions.filter((q) => q.subject === 'SAT').length;

  return (
    <section className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-ui-border pb-5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <GraduationCap className="h-6 w-6 text-ui-accent-text" />
            <h1 className="font-display text-2xl font-bold tracking-tight text-balance text-ui-text sm:text-3xl">
              English &amp; SAT Entrance Exams
            </h1>
          </div>
          <p className="text-sm text-ui-muted">
            <span className="font-semibold text-ui-text tabular-nums">
              {totalQuestionCount} Entrance Questions
            </span>{' '}
            ({englishCount} English · {satCount} SAT) classified by exam type
            &amp; year
            {completedSetsCount > 0 ? (
              <>
                {' · '}
                <span className="font-medium text-ui-text tabular-nums">
                  {completedSetsCount} sets completed
                </span>
              </>
            ) : null}
          </p>
          <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            <WifiOff className="h-3.5 w-3.5 shrink-0" />
            <span>100% Offline Question Bank · Instant &amp; Timed Modes</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            onLaunchExamSet({
              title: `English & SAT Combined Bank (${totalQuestionCount} Qs)`,
              questions,
              progressMeta: {
                key: makeEnglishSatProgressKey(
                  'English',
                  'All Years',
                  `Combined ${totalQuestionCount}-Q Bank`
                ),
                subject: 'English',
                examYear: 'All Years',
                category: `Combined ${totalQuestionCount}-Q Bank`,
              },
            })
          }
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-ui-border bg-ui-card px-4 text-xs font-semibold text-ui-text transition-colors hover:border-ui-accent hover:text-ui-accent-text sm:text-sm"
        >
          <Play className="h-4 w-4 text-ui-accent-text" />
          <span className="tabular-nums">
            Practice All ({totalQuestionCount} Qs)
          </span>
        </button>
      </div>

      {/* Subject Switcher (English vs SAT) & Exam Year Filter */}
      <div className="space-y-4 rounded-2xl border border-ui-border bg-ui-card p-4 shadow-xs backdrop-blur-md sm:p-5">
        <div>
          <p className="mb-2 text-xs font-semibold text-ui-muted">
            1. Select Exam Subject
          </p>
          <div className="grid grid-cols-2 gap-3">
            {ENGLISH_SAT_SUBJECTS.map((subj) => {
              const active = subj === activeSubject;
              const count = questions.filter((q) => q.subject === subj).length;
              return (
                <button
                  key={subj}
                  type="button"
                  onClick={() => {
                    setActiveSubject(subj);
                    setExpandedCategory(null);
                  }}
                  aria-pressed={active}
                  className={`flex min-h-[54px] flex-col items-center justify-center rounded-xl border px-4 py-2.5 text-center transition-colors sm:flex-row sm:gap-2.5 ${
                    active
                      ? 'border-ui-accent bg-ui-accent text-ui-accent-fg shadow-xs'
                      : 'border-ui-border bg-ui-subtle text-ui-text hover:border-ui-accent'
                  }`}
                >
                  <span className="font-display text-base font-bold">
                    {subj} Entrance
                  </span>
                  <span
                    className={`text-xs font-semibold tabular-nums ${
                      active ? 'text-ui-accent-fg/85' : 'text-ui-muted'
                    }`}
                  >
                    {count} Qs
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-ui-border pt-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex-1">
            <p className="mb-2 text-xs font-semibold text-ui-muted">
              2. Filter by Exam Year (Ethiopian Calendar)
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(['All Years', ...ESSLCE_YEARS] as YearFilter[]).map((yr) => {
                const active = yr === yearFilter;
                const yrCount =
                  yr === 'All Years'
                    ? subjectQuestions.length
                    : subjectQuestions.filter((q) => q.examYear === yr).length;
                return (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setYearFilter(yr)}
                    className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-ui-accent bg-ui-accent-soft text-ui-accent-text'
                        : 'border-ui-border bg-ui-subtle text-ui-text hover:border-ui-accent'
                    }`}
                  >
                    <span>{yr}</span>
                    <span className="text-ui-muted tabular-nums">
                      ({yrCount})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="w-full sm:w-64">
            <label htmlFor="english-sat-search" className="sr-only">
              Search entrance questions
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ui-muted" />
              <input
                id="english-sat-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search ${activeSubject} questions...`}
                className="min-h-[42px] w-full rounded-xl border border-ui-border bg-ui-subtle pr-3 pl-9 text-xs text-ui-text placeholder:text-ui-muted focus:border-ui-accent focus:outline-none sm:text-sm"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Full Paper Quick Launch */}
      <div className="rounded-2xl border border-ui-border bg-ui-card p-5 shadow-xs backdrop-blur-md">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <FileCheck2 className="h-5 w-5 text-ui-accent-text" />
              <h2 className="font-display text-lg font-bold text-ui-text">
                {activeSubject} · {yearFilter} Full Entrance Set
              </h2>
            </div>
            <p className="text-xs text-ui-muted tabular-nums sm:text-sm">
              {filteredQuestions.length} entrance questions matching current
              filters
              {fullSetProgress ? (
                <>
                  {' · '}
                  <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                    Best: {fullSetProgress.bestScore}/{fullSetProgress.total} (
                    {Math.round(
                      (fullSetProgress.bestScore /
                        Math.max(fullSetProgress.total, 1)) *
                        100
                    )}
                    %)
                  </span>
                </>
              ) : null}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={filteredQuestions.length === 0}
              onClick={() =>
                onLaunchExamSet({
                  title: `${activeSubject} · ${yearFilter} Entrance Exam`,
                  questions: filteredQuestions,
                  sessionKey: fullSetInstantSessionKey,
                  progressMeta: {
                    key: fullSetKey,
                    subject: activeSubject,
                    examYear: yearFilter,
                    category: 'Full Exam Paper',
                  },
                })
              }
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-ui-accent px-4 text-xs font-semibold whitespace-nowrap text-ui-accent-fg shadow-xs transition-colors hover:bg-ui-accent-hover disabled:opacity-45 sm:text-sm"
            >
              <Play className="h-4 w-4" />
              <span className="tabular-nums">
                {savedFullInstant
                  ? `Continue (Q#${savedFullInstant.currentIndex + 1}/${filteredQuestions.length})`
                  : `Practice (${filteredQuestions.length} Qs)`}
              </span>
            </button>

            {savedFullInstant ? (
              <>
                <button
                  type="button"
                  onClick={() =>
                    onLaunchExamSet({
                      title: `${activeSubject} · ${yearFilter} Entrance Exam`,
                      questions: filteredQuestions,
                      sessionKey: fullSetInstantSessionKey,
                      forceRestart: true,
                      progressMeta: {
                        key: fullSetKey,
                        subject: activeSubject,
                        examYear: yearFilter,
                        category: 'Full Exam Paper',
                      },
                    })
                  }
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-ui-border bg-ui-subtle px-3 text-xs font-semibold text-ui-text transition-colors hover:border-ui-accent"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Restart</span>
                </button>
                {onResetSavedSession ? (
                  <button
                    type="button"
                    onClick={() => onResetSavedSession(fullSetInstantSessionKey)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-ui-border bg-ui-subtle px-3 text-xs font-semibold text-ui-muted transition-colors hover:border-rose-500 hover:text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Reset</span>
                  </button>
                ) : null}
              </>
            ) : null}

            <button
              type="button"
              disabled={filteredQuestions.length === 0}
              onClick={() =>
                onLaunchExamSet({
                  title: `${activeSubject} · ${yearFilter} Timed Mock`,
                  questions: filteredQuestions,
                  sessionKey: fullSetTimedSessionKey,
                  progressMeta: {
                    key: fullSetKey,
                    subject: activeSubject,
                    examYear: yearFilter,
                    category: 'Full Exam Paper',
                  },
                  timedSeconds: Math.max(
                    20 * 60,
                    Math.round(filteredQuestions.length * 60)
                  ),
                })
              }
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-ui-border bg-ui-subtle px-4 text-xs font-semibold whitespace-nowrap text-ui-text transition-colors hover:border-ui-accent hover:text-ui-accent-text disabled:opacity-45 sm:text-sm"
            >
              <Timer className="h-4 w-4 text-ui-accent-text" />
              <span className="tabular-nums">
                {savedFullTimed
                  ? `Continue Timed (Q#${savedFullTimed.currentIndex + 1})`
                  : `Timed Exam (${Math.max(20, Math.round(filteredQuestions.length))} min)`}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Classification of Exams List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="font-display text-base font-bold text-ui-text sm:text-lg">
            Classification of {activeSubject} Exams
          </h2>
          <span className="text-xs font-medium text-ui-muted tabular-nums">
            {categories.length} Official Exam Sections
          </span>
        </div>

        <div className="space-y-3">
          {categories.map((cat) => {
            const catQuestions = filteredQuestions.filter(
              (q) => q.examCategory === cat.id
            );
            const progKey = makeEnglishSatProgressKey(
              activeSubject,
              yearFilter,
              cat.id
            );
            const catProg = progress[progKey];
            const catSessionKey = makeEnglishSatSessionKey(progKey, 'instant');
            const savedCat = inProgressSessions[catSessionKey];
            const isExpanded = expandedCategory === cat.id;

            return (
              <div
                key={cat.id}
                className="rounded-2xl border border-ui-border bg-ui-card shadow-xs backdrop-blur-md"
              >
                <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-base font-bold text-ui-text sm:text-lg">
                        {cat.title}
                      </h3>
                      <span className="text-xs font-semibold text-ui-accent-text tabular-nums">
                        · {catQuestions.length} Qs
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-ui-muted sm:text-sm">
                      {cat.description}
                    </p>

                    {savedCat ? (
                      <p className="pt-1 text-xs font-semibold text-ui-accent-text tabular-nums">
                        Stopped at Q#{savedCat.currentIndex + 1}/
                        {catQuestions.length} · {savedCat.answeredCount}{' '}
                        answered
                      </p>
                    ) : catProg ? (
                      <p className="flex items-center gap-1.5 pt-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
                        <Award className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          Best: {catProg.bestScore}/{catProg.total} (
                          {Math.round(
                            (catProg.bestScore / Math.max(catProg.total, 1)) *
                              100
                          )}
                          %)
                        </span>
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={catQuestions.length === 0}
                      onClick={() =>
                        onLaunchExamSet({
                          title: `${activeSubject} · ${cat.title} (${yearFilter})`,
                          questions: catQuestions,
                          sessionKey: catSessionKey,
                          progressMeta: {
                            key: progKey,
                            subject: activeSubject,
                            examYear: yearFilter,
                            category: cat.id,
                          },
                        })
                      }
                      className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-ui-accent px-4 text-xs font-semibold whitespace-nowrap text-ui-accent-fg shadow-xs transition-colors hover:bg-ui-accent-hover disabled:opacity-45 sm:text-sm"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span className="tabular-nums">
                        {savedCat
                          ? `Continue (Q#${savedCat.currentIndex + 1})`
                          : `Start (${catQuestions.length} Qs)`}
                      </span>
                    </button>

                    {savedCat && catQuestions.length > 0 ? (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            onLaunchExamSet({
                              title: `${activeSubject} · ${cat.title} (${yearFilter})`,
                              questions: catQuestions,
                              sessionKey: catSessionKey,
                              forceRestart: true,
                              progressMeta: {
                                key: progKey,
                                subject: activeSubject,
                                examYear: yearFilter,
                                category: cat.id,
                              },
                            })
                          }
                          className="inline-flex min-h-[42px] items-center justify-center gap-1 rounded-xl border border-ui-border bg-ui-subtle px-3 text-xs font-semibold text-ui-text transition-colors hover:border-ui-accent"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Restart</span>
                        </button>
                        {onResetSavedSession ? (
                          <button
                            type="button"
                            onClick={() => onResetSavedSession(catSessionKey)}
                            className="inline-flex min-h-[42px] items-center justify-center gap-1 rounded-xl border border-ui-border bg-ui-subtle px-2.5 text-xs font-semibold text-ui-muted transition-colors hover:border-rose-500 hover:text-rose-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Reset</span>
                          </button>
                        ) : null}
                      </>
                    ) : null}

                    {catQuestions.length > 20 ? (
                      <button
                        type="button"
                        onClick={() =>
                          onLaunchExamSet({
                            title: `${activeSubject} · ${cat.title} (20-Q Sprint)`,
                            questions: catQuestions.slice(0, 20),
                            progressMeta: {
                              key: makeEnglishSatProgressKey(
                                activeSubject,
                                yearFilter,
                                `${cat.id} (20-Q Sprint)`
                              ),
                              subject: activeSubject,
                              examYear: yearFilter,
                              category: `${cat.id} (20-Q Sprint)`,
                            },
                            timedSeconds: 20 * 60,
                          })
                        }
                        className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-ui-border bg-ui-subtle px-3 text-xs font-semibold whitespace-nowrap text-ui-text transition-colors hover:border-ui-accent"
                      >
                        <Clock className="h-3.5 w-3.5 text-ui-accent-text" />
                        <span>20-Q Timed</span>
                      </button>
                    ) : null}

                    <button
                      type="button"
                      disabled={catQuestions.length === 0}
                      onClick={() =>
                        setExpandedCategory(isExpanded ? null : cat.id)
                      }
                      className="inline-flex min-h-[42px] items-center justify-center gap-1 rounded-xl border border-ui-border bg-ui-subtle px-3 text-xs font-medium whitespace-nowrap text-ui-text transition-colors hover:border-ui-accent disabled:opacity-45"
                    >
                      <span>{isExpanded ? 'Hide Qs' : 'Browse Qs'}</span>
                      {isExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Expandable Question Browser inside Exam Classification */}
                {isExpanded && catQuestions.length > 0 ? (
                  <div className="divide-y divide-ui-border border-t border-ui-border bg-ui-subtle/40 px-4 py-2 sm:px-5">
                    {catQuestions.map((q, idx) => {
                      const saved = isQuestionSaved(q);
                      return (
                        <div
                          key={q.examId}
                          className="space-y-2.5 py-3"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1 space-y-1">
                              <p className="text-xs font-semibold text-ui-accent-text tabular-nums">
                                Q#{idx + 1} · {q.examYear} · {q.examCategory}
                              </p>
                              <p className="text-sm leading-relaxed whitespace-pre-line text-ui-text">
                                {q.question}
                              </p>
                              <p className="text-xs text-ui-muted">
                                Key: {q.correctOption} — {q.correctOptionText}
                              </p>
                            </div>

                            <div className="flex shrink-0 items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onToggleSaveFlashcard(q)}
                                aria-label={
                                  saved
                                    ? 'Remove from flashcards'
                                    : 'Save to flashcards'
                                }
                                className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
                                  saved
                                    ? 'border-ui-accent bg-ui-accent-soft text-ui-accent-text'
                                    : 'border-ui-border bg-ui-card text-ui-muted hover:border-ui-accent hover:text-ui-accent-text'
                                }`}
                              >
                                <Bookmark className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onLaunchExamSet({
                                    title: `${activeSubject} · ${cat.title} (From Q#${idx + 1})`,
                                    questions: catQuestions.slice(idx),
                                    progressMeta: {
                                      key: progKey,
                                      subject: activeSubject,
                                      examYear: yearFilter,
                                      category: cat.id,
                                    },
                                  })
                                }
                                className="inline-flex h-9 items-center gap-1 rounded-lg border border-ui-border bg-ui-card px-2.5 text-xs font-semibold text-ui-text transition-colors hover:border-ui-accent hover:text-ui-accent-text"
                              >
                                <Play className="h-3 w-3 text-ui-accent-text" />
                                <span>Solve</span>
                              </button>
                            </div>
                          </div>

                          <InlineQuestionAsk
                            question={q}
                            questionIdentity={q.examId}
                            compact
                          />
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Back Link */}
      <div className="flex justify-start pt-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-ui-border bg-ui-card px-4 text-sm font-medium text-ui-text transition-colors hover:border-ui-accent"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Dashboard</span>
        </button>
      </div>
    </section>
  );
}
