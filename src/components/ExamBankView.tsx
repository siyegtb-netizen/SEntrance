import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import {
  ArrowLeft,
  Award,
  Bookmark,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  Globe,
  GraduationCap,
  Layers,
  Loader2,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ESSLCE_GRADES,
  ESSLCE_ROUNDS,
  ESSLCE_SUBJECTS,
  ESSLCE_YEARS,
  ETHIOPIAN_CURRICULUM,
  getRoundSortOrder,
} from '../data/ethiopianCurriculum';
import {
  classifyEsslceExamPdfs,
  detectExamRoundFromFileName,
  detectExamYearFromFileName,
  findEsslceOnlineByUnit,
  preloadPdfText,
} from '../services/geminiQuiz';
import type { ClassifyProgress, QueuedExamPdf } from '../services/geminiQuiz';
import type {
  BankedExamQuestion,
  CurriculumUnit,
  EsslceGrade,
  EsslceRound,
  EsslceSubject,
  EsslceYear,
  OnlineSearchSource,
  QuizQuestion,
  RoundProgressRecord,
  SavedQuizProgress,
} from '../types/quiz';
import { makeRoundProgressKey } from '../utils/examBankStorage';
import {
  loadSavedExamBankGrade,
  makeGradeSessionKey,
  makeRoundSessionKey,
  makeUnitSessionKey,
  saveExamBankGrade,
} from '../utils/quizSessionStorage';
import { InlineQuestionAsk } from './InlineQuestionAsk';

interface ExamBankViewProps {
  bank: BankedExamQuestion[];
  initialSubject?: EsslceSubject;
  roundProgress?: Record<string, RoundProgressRecord>;
  inProgressSessions?: Record<string, SavedQuizProgress>;
  isLoadingBuiltin?: boolean;
  hasDismissedForSubject?: (subject: EsslceSubject) => boolean;
  onRestoreBuiltinSubject?: (subject: EsslceSubject) => void;
  onMergeQuestions: (incoming: BankedExamQuestion[]) => number;
  onDeleteBankQuestion: (bankId: string) => void;
  onClearSubjectBank: (subject: EsslceSubject) => void;
  onLaunchUnitQuiz: (
    title: string,
    questions: BankedExamQuestion[],
    options?: { sessionKey?: string; forceRestart?: boolean }
  ) => void;
  onLaunchRoundQuiz?: (params: {
    title: string;
    questions: BankedExamQuestion[];
    subject: EsslceSubject;
    examYear: EsslceYear;
    examRound: EsslceRound;
    sessionKey?: string;
    forceRestart?: boolean;
  }) => void;
  isQuestionSaved: (question: QuizQuestion) => boolean;
  onToggleSaveFlashcard: (question: QuizQuestion) => void;
  onResetSavedSession?: (sessionKey: string) => void;
  onBackToHome: () => void;
}

interface UnitOnlineFeedback {
  summaryNote: string;
  sources: OnlineSearchSource[];
  addedCount: number;
}

const YEAR_ORDER: Record<string, number> = {
  '2018 E.C.': 0,
  '2017 E.C.': 1,
  '2016 E.C.': 2,
};

function sortBankQuestions(list: BankedExamQuestion[]): BankedExamQuestion[] {
  return [...list].sort((a, b) => {
    const yDiff = (YEAR_ORDER[a.examYear] ?? 9) - (YEAR_ORDER[b.examYear] ?? 9);
    if (yDiff !== 0) return yDiff;
    const rDiff =
      getRoundSortOrder(a.examRound) - getRoundSortOrder(b.examRound);
    if (rDiff !== 0) return rDiff;
    const qA = Number.parseInt(a.source.originalQuestionNumber, 10) || 9999;
    const qB = Number.parseInt(b.source.originalQuestionNumber, 10) || 9999;
    return qA - qB;
  });
}

export function ExamBankView({
  bank,
  initialSubject,
  roundProgress = {},
  inProgressSessions = {},
  isLoadingBuiltin = false,
  hasDismissedForSubject,
  onRestoreBuiltinSubject,
  onMergeQuestions,
  onDeleteBankQuestion,
  onClearSubjectBank,
  onLaunchUnitQuiz,
  onLaunchRoundQuiz,
  isQuestionSaved,
  onToggleSaveFlashcard,
  onResetSavedSession,
  onBackToHome,
}: ExamBankViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [subject, setSubject] = useState<EsslceSubject>(
    initialSubject ?? 'History'
  );
  const [grade, setGrade] = useState<EsslceGrade>(loadSavedExamBankGrade);
  const [yearFilter, setYearFilter] = useState<EsslceYear | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    saveExamBankGrade(grade);
  }, [grade]);

  useEffect(() => {
    if (initialSubject) {
      setSubject(initialSubject);
      setConfirmClearSubject(false);
    }
  }, [initialSubject]);

  const [queuedPdfs, setQueuedPdfs] = useState<QueuedExamPdf[]>([]);
  const [isClassifying, setIsClassifying] = useState<boolean>(false);
  const [classifyProgress, setClassifyProgress] =
    useState<ClassifyProgress | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const [searchingUnitKey, setSearchingUnitKey] = useState<string | null>(null);
  const [unitOnlineFeedback, setUnitOnlineFeedback] = useState<
    Record<string, UnitOnlineFeedback>
  >({});
  const [unitSearchError, setUnitSearchError] = useState<
    Record<string, string>
  >({});
  const [expandedUnitKeys, setExpandedUnitKeys] = useState<
    Record<string, boolean>
  >({});
  const [confirmClearSubject, setConfirmClearSubject] =
    useState<boolean>(false);

  const handleFilesSelected = (e: ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const nextItems: QueuedExamPdf[] = [];
    for (let i = 0; i < fileList.length; i++) {
      const f = fileList[i];
      if (!f) continue;
      preloadPdfText(f);
      nextItems.push({
        file: f,
        year: detectExamYearFromFileName(f.name),
        round: detectExamRoundFromFileName(f.name),
      });
    }

    setQueuedPdfs((prev) => {
      const existingNames = new Set(prev.map((p) => `${p.file.name}::${p.file.size}`));
      const uniqueNew = nextItems.filter(
        (n) => !existingNames.has(`${n.file.name}::${n.file.size}`)
      );
      return [...prev, ...uniqueNew];
    });
    setImportError(null);
    setImportStatus(null);
    e.target.value = '';
  };

  const handleUpdateQueuedMeta = (
    idx: number,
    patch: Partial<Pick<QueuedExamPdf, 'year' | 'round'>>
  ) => {
    setQueuedPdfs((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
  };

  const handleRemoveQueuedPdf = (idx: number) => {
    setQueuedPdfs((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleClassifyAndMerge = async () => {
    if (queuedPdfs.length === 0 || isClassifying) return;
    setIsClassifying(true);
    setImportError(null);
    setImportStatus(null);
    setClassifyProgress(null);

    try {
      const classified = await classifyEsslceExamPdfs({
        items: queuedPdfs,
        subject,
        onProgress: setClassifyProgress,
      });

      const added = onMergeQuestions(classified);
      const skipped = classified.length - added;
      setImportStatus(
        `Classified ${classified.length} ${subject} questions across Grades 9–12. Added ${added} new question${added === 1 ? '' : 's'}${skipped > 0 ? ` (${skipped} duplicates skipped)` : ''}.`
      );
      setQueuedPdfs([]);
    } catch (err) {
      setImportError(
        err instanceof Error
          ? err.message
          : 'Failed to classify the uploaded exam PDFs.'
      );
    } finally {
      setIsClassifying(false);
      setClassifyProgress(null);
    }
  };

  const handleFindOnlineForUnit = async (unit: CurriculumUnit) => {
    const unitKey = `${subject}::${grade}::${unit.unitNumber}`;
    if (searchingUnitKey) return;

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setUnitSearchError((prev) => ({
        ...prev,
        [unitKey]:
          'You are currently offline. All 2016–2018 E.C. rounds already loaded in your bank work 100% offline — reconnect only to search the web for extra portals.',
      }));
      return;
    }

    setSearchingUnitKey(unitKey);
    setUnitSearchError((prev) => {
      const copy = { ...prev };
      delete copy[unitKey];
      return copy;
    });

    try {
      const result = await findEsslceOnlineByUnit({
        subject,
        grade,
        unitNumber: unit.unitNumber,
        unitTitle: unit.title,
        unitSummary: unit.summary,
      });

      const added =
        result.questions.length > 0
          ? onMergeQuestions(result.questions)
          : 0;

      setUnitOnlineFeedback((prev) => ({
        ...prev,
        [unitKey]: {
          summaryNote: result.summaryNote,
          sources: result.sources,
          addedCount: added,
        },
      }));
      if (added > 0) {
        setExpandedUnitKeys((prev) => ({ ...prev, [unitKey]: true }));
      }
    } catch (err) {
      setUnitSearchError((prev) => ({
        ...prev,
        [unitKey]:
          err instanceof Error
            ? err.message
            : 'Unable to complete online ESSLCE search.',
      }));
    } finally {
      setSearchingUnitKey(null);
    }
  };

  const toggleExpandUnit = (unitKey: string) => {
    setExpandedUnitKeys((prev) => ({
      ...prev,
      [unitKey]: !prev[unitKey],
    }));
  };

  const subjectQuestions = useMemo(
    () => bank.filter((q) => q.subject === subject),
    [bank, subject]
  );

  const filteredSubjectQuestions = useMemo(
    () =>
      subjectQuestions.filter((q) => {
        if (yearFilter !== 'All' && q.examYear !== yearFilter) return false;
        return true;
      }),
    [subjectQuestions, yearFilter]
  );

  const yearQuickGroups = useMemo(() => {
    const yearsToShow = yearFilter === 'All' ? ESSLCE_YEARS : [yearFilter];
    return yearsToShow
      .map((yr) => {
        const qs = sortBankQuestions(
          filteredSubjectQuestions.filter((q) => q.examYear === yr)
        );
        return {
          key: makeRoundProgressKey(subject, yr, 'All Questions'),
          examYear: yr,
          questions: qs,
        };
      })
      .filter((g) => g.questions.length > 0);
  }, [filteredSubjectQuestions, subject, yearFilter]);

  const activeGradeQuestions = sortBankQuestions(
    filteredSubjectQuestions.filter((q) => q.grade === grade)
  );
  const trimmedSearch = searchQuery.trim().toLowerCase();
  const matchingGradeQuestions = useMemo(() => {
    if (!trimmedSearch) return activeGradeQuestions;
    return activeGradeQuestions.filter((q) => {
      const qNo = q.source?.originalQuestionNumber?.toLowerCase() ?? '';
      return (
        q.question.toLowerCase().includes(trimmedSearch) ||
        q.unitTitle.toLowerCase().includes(trimmedSearch) ||
        `q#${qNo}`.includes(trimmedSearch) ||
        qNo === trimmedSearch ||
        Object.values(q.options).some((opt) =>
          opt.toLowerCase().includes(trimmedSearch)
        )
      );
    });
  }, [activeGradeQuestions, trimmedSearch]);

  const pausedSubjectSessions = useMemo(
    () =>
      Object.values(inProgressSessions)
        .filter((s) => s.sessionKey.includes(`::${subject}::`))
        .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
        .slice(0, 3),
    [inProgressSessions, subject]
  );

  const units = ETHIOPIAN_CURRICULUM[subject][grade];
  const dismissedForActiveSubject = hasDismissedForSubject?.(subject) ?? false;

  const countBySubject = (subj: EsslceSubject) =>
    bank.filter((q) => q.subject === subj).length;

  const countByGrade = (g: EsslceGrade) =>
    filteredSubjectQuestions.filter((q) => q.grade === g).length;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Top Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <GraduationCap className="h-6 w-6 text-ui-accent-text" />
            <h1 className="font-display text-2xl font-bold tracking-tight text-ui-text sm:text-3xl">
              2016–2018 E.C. Entrance Exam Bank
            </h1>
          </div>
          <p className="mt-1 text-sm text-ui-muted">
            Official ESSLCE entrance exam bank for Grades 9–12.
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToHome}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-ui-border bg-ui-card px-3.5 text-sm font-medium text-ui-text transition-colors hover:border-ui-accent"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Setup
        </button>
      </div>

      {isLoadingBuiltin ? (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-ui-border bg-ui-card px-4 py-2.5 text-xs font-medium text-ui-muted">
          <Loader2 className="h-4 w-4 animate-spin text-ui-accent-text" />
          <span>Loading 2016–2018 E.C. History, Geography &amp; Economics exam bank...</span>
        </div>
      ) : null}

      {dismissedForActiveSubject && onRestoreBuiltinSubject ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ui-accent bg-ui-accent-soft px-4 py-2.5 text-xs text-ui-text">
          <span>
            Some pre-loaded 2016–2018 E.C. {subject} questions were removed from your bank.
          </span>
          <button
            type="button"
            onClick={() => onRestoreBuiltinSubject(subject)}
            className="rounded-lg bg-ui-accent px-3 py-1.5 text-xs font-semibold text-ui-accent-fg hover:bg-ui-accent-hover"
          >
            Restore 2016–2018 {subject} Papers
          </button>
        </div>
      ) : null}

      {/* Subject Tabs + Year / Round Filters */}
      <div className="mb-5 space-y-4 rounded-2xl border border-ui-border bg-ui-card p-4 shadow-xs backdrop-blur-md sm:p-5">
        <div className="grid grid-cols-3 gap-2">
          {ESSLCE_SUBJECTS.map((subj) => {
            const active = subject === subj;
            const total = countBySubject(subj);
            return (
              <button
                key={subj}
                type="button"
                onClick={() => {
                  setSubject(subj);
                  setConfirmClearSubject(false);
                }}
                className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl border px-2 py-2 text-center transition-colors sm:flex-row sm:gap-2 ${
                  active
                    ? 'border-ui-accent bg-ui-accent text-ui-accent-fg shadow-xs'
                    : 'border-ui-border bg-ui-subtle text-ui-text hover:border-ui-accent'
                }`}
              >
                <span className="text-sm font-semibold">{subj}</span>
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular-nums ${
                    active
                      ? 'bg-black/20 text-ui-accent-fg'
                      : 'bg-ui-card text-ui-muted'
                  }`}
                >
                  {total} Qs
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ui-border pt-3.5">
          {/* Year Filter Only (Includes All Rounds) */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-ui-muted">
              Year:
            </span>
            {(['All', ...ESSLCE_YEARS] as const).map((yr) => {
              const active = yearFilter === yr;
              const yrCount =
                yr === 'All'
                  ? subjectQuestions.length
                  : subjectQuestions.filter((q) => q.examYear === yr).length;
              return (
                <button
                  key={yr}
                  type="button"
                  onClick={() => setYearFilter(yr)}
                  className={`min-h-[34px] rounded-lg border px-2.5 text-xs font-semibold tabular-nums transition-colors ${
                    active
                      ? 'border-ui-accent bg-ui-accent-soft text-ui-accent-text'
                      : 'border-ui-border bg-ui-subtle text-ui-muted hover:text-ui-text'
                  }`}
                >
                  {yr === 'All'
                    ? `All Years (${yrCount})`
                    : `${yr} (${yrCount})`}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Year Quick-Practice Cards (All Rounds Combined per Year) */}
      {yearQuickGroups.length > 0 ? (
        <section className="mb-6 rounded-2xl border border-ui-border bg-ui-card p-4 shadow-xs backdrop-blur-md sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display flex items-center gap-2 text-base font-bold text-ui-text sm:text-lg">
                <Play className="h-4 w-4 text-ui-accent-text" />
                <span>
                  Practice by Year ({subject} · All Rounds Included)
                </span>
              </h2>
              <p className="mt-0.5 text-xs text-ui-muted">
                Every year includes all exam rounds together with instant
                scoring &amp; explanations, or scroll down for Grade 9–12 Units.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {yearQuickGroups.map((group) => {
              const prog = roundProgress[group.key];
              const ySessionKey = makeRoundSessionKey(
                subject,
                group.examYear,
                'All Questions',
                'instant'
              );
              const savedYear = inProgressSessions[ySessionKey];
              const launchYear = (forceRestart = false) => {
                if (onLaunchRoundQuiz) {
                  onLaunchRoundQuiz({
                    title: `${subject} · ${group.examYear} Full Exam`,
                    questions: group.questions,
                    subject,
                    examYear: group.examYear,
                    examRound: 'All Questions',
                    sessionKey: ySessionKey,
                    forceRestart,
                  });
                } else {
                  onLaunchUnitQuiz(
                    `${subject} · ${group.examYear} Full Exam`,
                    group.questions,
                    { sessionKey: ySessionKey, forceRestart }
                  );
                }
              };
              return (
                <div
                  key={group.key}
                  className="flex flex-col justify-between rounded-xl border border-ui-border bg-ui-subtle p-3.5 text-left transition-colors hover:border-ui-accent"
                >
                  <button
                    type="button"
                    onClick={() => launchYear(false)}
                    className="flex flex-1 flex-col justify-between text-left"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="text-sm font-bold text-ui-accent-text">
                        {group.examYear}
                      </span>
                      <span className="font-mono text-xs font-semibold text-ui-muted tabular-nums">
                        {group.questions.length} Qs
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-medium text-ui-text">
                      All {group.examYear} {subject} questions
                    </p>
                    {savedYear ? (
                      <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-ui-accent-text tabular-nums">
                        <Play className="h-3 w-3 shrink-0" />
                        Continue (Q#{savedYear.currentIndex + 1}/
                        {group.questions.length})
                      </span>
                    ) : prog ? (
                      <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
                        <Award className="h-3 w-3 shrink-0" />
                        Best: {prog.bestScore}/{prog.total}
                      </span>
                    ) : (
                      <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-ui-accent-text">
                        <Play className="h-3 w-3 shrink-0" />
                        Start {group.examYear}
                      </span>
                    )}
                  </button>
                  {savedYear ? (
                    <div className="mt-2 flex items-center justify-between gap-2 border-t border-ui-border pt-2">
                      <span className="text-[11px] text-ui-muted tabular-nums">
                        {savedYear.answeredCount} answered
                      </span>
                      <div className="flex items-center gap-2.5">
                        {onResetSavedSession ? (
                          <button
                            type="button"
                            onClick={() => onResetSavedSession(ySessionKey)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-ui-muted hover:text-rose-500"
                          >
                            <Trash2 className="h-3 w-3" />
                            Reset
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => launchYear(true)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-ui-muted hover:text-ui-accent-text"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Restart
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Multi-Round PDF Import & Auto-Classify Panel */}
      <section className="mb-6 rounded-2xl border border-ui-border bg-ui-card p-4 shadow-xs backdrop-blur-md sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display flex items-center gap-2 text-base font-bold text-ui-text sm:text-lg">
              <Upload className="h-5 w-5 text-ui-accent-text" />
              Import &amp; Merge {subject} Exam PDFs (2016–2018 E.C. All Rounds)
            </h2>
            <p className="mt-1 text-xs text-ui-muted sm:text-sm">
              Upload exam PDFs to classify and merge into Grades 9–12 units.
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            multiple
            onChange={handleFilesSelected}
            className="hidden"
          />

          <button
            type="button"
            disabled={isClassifying}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl border border-ui-accent bg-ui-accent-soft px-3.5 text-sm font-semibold text-ui-accent-text transition-colors hover:bg-ui-accent hover:text-ui-accent-fg disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Add Exam PDFs
          </button>
        </div>

        {queuedPdfs.length > 0 ? (
          <div className="mt-4 space-y-2.5">
            {queuedPdfs.map((item, idx) => (
              <div
                key={`${item.file.name}::${item.file.size}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ui-border bg-ui-subtle p-2.5 sm:px-3"
              >
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <FileText className="h-4 w-4 shrink-0 text-ui-accent-text" />
                  <span className="truncate text-xs font-medium text-ui-text sm:text-sm">
                    {item.file.name}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label={`Exam year for ${item.file.name}`}
                    value={item.year}
                    onChange={(e) =>
                      handleUpdateQueuedMeta(idx, {
                        year: e.target.value as EsslceYear | 'Auto',
                      })
                    }
                    disabled={isClassifying}
                    className="min-h-[34px] rounded-lg border border-ui-border bg-ui-card px-2 text-xs font-medium text-ui-text"
                  >
                    <option value="Auto">Auto Year</option>
                    {ESSLCE_YEARS.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label={`Exam round for ${item.file.name}`}
                    value={item.round}
                    onChange={(e) =>
                      handleUpdateQueuedMeta(idx, {
                        round: e.target.value as EsslceRound | 'Auto',
                      })
                    }
                    disabled={isClassifying}
                    className="min-h-[34px] rounded-lg border border-ui-border bg-ui-card px-2 text-xs font-medium text-ui-text"
                  >
                    <option value="Auto">Auto Round</option>
                    {ESSLCE_ROUNDS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    disabled={isClassifying}
                    onClick={() => handleRemoveQueuedPdf(idx)}
                    aria-label={`Remove ${item.file.name}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ui-muted hover:bg-ui-card hover:text-ui-accent-text disabled:opacity-40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                disabled={isClassifying}
                onClick={handleClassifyAndMerge}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-ui-accent px-4 text-sm font-semibold text-ui-accent-fg shadow-xs transition-colors hover:bg-ui-accent-hover disabled:opacity-60"
              >
                {isClassifying ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>
                      {classifyProgress
                        ? `Classifying ${classifyProgress.currentFileName} (${classifyProgress.completedSteps}/${classifyProgress.totalSteps}) · ${classifyProgress.foundSoFar} Qs`
                        : 'Classifying into Grades 9–12...'}
                    </span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>
                      Merge &amp; Classify {queuedPdfs.length} PDF
                      {queuedPdfs.length > 1 ? 's' : ''} into Grades 9–12
                    </span>
                  </>
                )}
              </button>

              {!isClassifying ? (
                <button
                  type="button"
                  onClick={() => setQueuedPdfs([])}
                  className="text-xs font-medium text-ui-muted hover:text-ui-text"
                >
                  Clear Queue
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        {importStatus ? (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-ui-accent bg-ui-accent-soft p-3 text-xs font-medium text-ui-text sm:text-sm">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ui-accent-text" />
            <span>{importStatus}</span>
          </div>
        ) : null}

        {importError ? (
          <div className="mt-3 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs font-medium text-red-400 sm:text-sm">
            {importError}
          </div>
        ) : null}
      </section>

      {/* Paused Sessions Quick Resume for Subject */}
      {pausedSubjectSessions.length > 0 ? (
        <div className="mb-4 rounded-2xl border border-ui-accent bg-ui-accent-soft p-3.5 sm:p-4">
          <p className="text-[11px] font-bold uppercase tracking-wide text-ui-accent-text">
            Unfinished {subject} Sessions
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {pausedSubjectSessions.map((sess) => {
              // Match the right question list by session key prefix
              let targetQuestions: BankedExamQuestion[] | null = null;
              if (sess.sessionKey.startsWith('unit::')) {
                const parts = sess.sessionKey.split('::');
                const gNum = Number(parts[2]?.replace('g', ''));
                const uNum = Number(parts[3]?.replace('u', ''));
                const yrF = parts[4] as EsslceYear | 'All';
                targetQuestions = sortBankQuestions(
                  subjectQuestions.filter(
                    (q) =>
                      q.grade === gNum &&
                      q.unitNumber === uNum &&
                      (yrF === 'All' || q.examYear === yrF)
                  )
                );
              } else if (sess.sessionKey.startsWith('grade::')) {
                const parts = sess.sessionKey.split('::');
                const gNum = Number(parts[2]?.replace('g', ''));
                const yrF = parts[3] as EsslceYear | 'All';
                targetQuestions = sortBankQuestions(
                  subjectQuestions.filter(
                    (q) =>
                      q.grade === gNum &&
                      (yrF === 'All' || q.examYear === yrF)
                  )
                );
              } else if (sess.sessionKey.startsWith('round::instant::')) {
                const parts = sess.sessionKey.split('::');
                const yr = parts[3] as EsslceYear;
                targetQuestions = sortBankQuestions(
                  subjectQuestions.filter((q) => q.examYear === yr)
                );
              }
              if (!targetQuestions || targetQuestions.length === 0) return null;
              return (
                <div
                  key={sess.sessionKey}
                  className="inline-flex min-h-[38px] items-center overflow-hidden rounded-xl border border-ui-accent bg-ui-card"
                >
                  <button
                    type="button"
                    onClick={() =>
                      onLaunchUnitQuiz(sess.title, targetQuestions!, {
                        sessionKey: sess.sessionKey,
                      })
                    }
                    className="inline-flex min-h-[38px] items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-ui-text transition-colors hover:bg-ui-accent hover:text-ui-accent-fg tabular-nums"
                  >
                    <Play className="h-3.5 w-3.5 shrink-0" />
                    <span className="max-w-[180px] truncate">{sess.title}</span>
                    <span className="font-mono text-[11px] text-ui-accent-text">
                      Q#{sess.currentIndex + 1}/{targetQuestions.length}
                    </span>
                  </button>
                  {onResetSavedSession ? (
                    <button
                      type="button"
                      onClick={() => onResetSavedSession(sess.sessionKey)}
                      aria-label={`Reset saved progress for ${sess.title}`}
                      title="Reset saved memory"
                      className="inline-flex min-h-[38px] items-center justify-center border-l border-ui-border px-2.5 text-ui-muted transition-colors hover:bg-rose-500/10 hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Grade 9-12 Selector */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="grid flex-1 grid-cols-4 gap-2">
          {ESSLCE_GRADES.map((g) => {
            const active = grade === g;
            const gCount = countByGrade(g);
            return (
              <button
                key={g}
                type="button"
                onClick={() => setGrade(g)}
                className={`flex min-h-[46px] flex-col items-center justify-center rounded-xl border px-2 py-1.5 transition-colors sm:flex-row sm:gap-2 ${
                  active
                    ? 'border-ui-accent bg-ui-accent text-ui-accent-fg shadow-xs'
                    : 'border-ui-border bg-ui-card text-ui-text hover:border-ui-accent'
                }`}
              >
                <span className="text-xs font-bold sm:text-sm">Grade {g}</span>
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold tabular-nums sm:text-xs ${
                    active
                      ? 'bg-black/20 text-ui-accent-fg'
                      : 'bg-ui-subtle text-ui-muted'
                  }`}
                >
                  {gCount}
                </span>
              </button>
            );
          })}
        </div>

        {activeGradeQuestions.length > 0 ? (() => {
          const gradeSessionKey = makeGradeSessionKey(subject, grade, yearFilter);
          const savedGrade = inProgressSessions[gradeSessionKey];
          const gradeTitle = `${subject} · Grade ${grade} All Units (${yearFilter === 'All' ? '2016–2018 E.C.' : yearFilter})`;
          return (
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onLaunchUnitQuiz(gradeTitle, activeGradeQuestions, {
                    sessionKey: gradeSessionKey,
                  })
                }
                className="inline-flex min-h-[46px] shrink-0 items-center gap-2 rounded-xl bg-ui-accent px-4 text-xs font-semibold text-ui-accent-fg shadow-xs transition-colors hover:bg-ui-accent-hover sm:text-sm"
              >
                <Play className="h-4 w-4" />
                {savedGrade
                  ? `Continue Grade ${grade} (Q#${savedGrade.currentIndex + 1}/${activeGradeQuestions.length})`
                  : `Practice Grade ${grade} (${activeGradeQuestions.length})`}
              </button>
              {savedGrade ? (
                <button
                  type="button"
                  onClick={() =>
                    onLaunchUnitQuiz(gradeTitle, activeGradeQuestions, {
                      sessionKey: gradeSessionKey,
                      forceRestart: true,
                    })
                  }
                  aria-label={`Restart Grade ${grade}`}
                  className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border border-ui-border bg-ui-card px-3 text-xs font-semibold text-ui-text transition-colors hover:border-ui-accent"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Restart</span>
                </button>
              ) : null}
            </div>
          );
        })() : null}
      </div>

      {/* Quick Keyword / Q# Search Bar */}
      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-ui-border bg-ui-card p-2.5 px-3.5">
        <Search className="h-4 w-4 shrink-0 text-ui-muted" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={`Search Grade ${grade} ${subject} topics, keywords, or Q#...`}
          aria-label={`Search Grade ${grade} ${subject} questions`}
          className="min-w-0 flex-1 bg-transparent text-sm text-ui-text placeholder:text-ui-muted focus:outline-none"
        />
        {trimmedSearch ? (
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-ui-muted tabular-nums">
              {matchingGradeQuestions.length} match
              {matchingGradeQuestions.length === 1 ? '' : 'es'}
            </span>
            {matchingGradeQuestions.length > 0 ? (
              <button
                type="button"
                onClick={() =>
                  onLaunchUnitQuiz(
                    `${subject} · Grade ${grade} Search: "${searchQuery.trim()}"`,
                    matchingGradeQuestions
                  )
                }
                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-ui-accent px-2.5 text-xs font-semibold text-ui-accent-fg hover:bg-ui-accent-hover"
              >
                <Play className="h-3 w-3" />
                Practice Matches
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Unit List for Selected Subject & Grade */}
      <div className="space-y-3.5">
        {units.map((unit) => {
          const unitKey = `${subject}::${grade}::${unit.unitNumber}`;
          const unitQuestions = (
            trimmedSearch ? matchingGradeQuestions : activeGradeQuestions
          ).filter((q) => q.unitNumber === unit.unitNumber);
          const unitSessionKey = makeUnitSessionKey(
            subject,
            grade,
            unit.unitNumber,
            yearFilter
          );
          const savedUnit = inProgressSessions[unitSessionKey];
          const unitQuizTitle = `${subject} Grade ${grade} Unit ${unit.unitNumber}: ${unit.title}`;
          const isSearchingThisUnit = searchingUnitKey === unitKey;
          const isExpanded = Boolean(expandedUnitKeys[unitKey]);
          const feedback = unitOnlineFeedback[unitKey];
          const searchErr = unitSearchError[unitKey];

          // Group counts by Year + Round so student immediately sees multi-round coverage
          const roundYearBreakdown = new Map<string, number>();
          for (const q of unitQuestions) {
            const label = `${q.examYear} · ${q.examRound}`;
            roundYearBreakdown.set(
              label,
              (roundYearBreakdown.get(label) ?? 0) + 1
            );
          }

          return (
            <article
              key={unitKey}
              className="rounded-2xl border border-ui-border bg-ui-card p-4 shadow-xs backdrop-blur-md sm:p-5"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-ui-accent-soft px-2 py-0.5 text-xs font-bold text-ui-accent-text">
                      Grade {grade} · Unit {unit.unitNumber}
                    </span>
                    <span className="rounded-lg border border-ui-border bg-ui-subtle px-2 py-0.5 text-xs font-semibold tabular-nums text-ui-text">
                      {unitQuestions.length} Saved Q
                      {unitQuestions.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  <h3 className="font-display mt-2 text-base font-bold text-ui-text sm:text-lg">
                    {unit.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-ui-muted sm:text-sm">
                    {unit.summary}
                  </p>
                  {savedUnit ? (
                    <p className="mt-1.5 text-xs font-semibold text-ui-accent-text tabular-nums">
                      Stopped at Q#{savedUnit.currentIndex + 1} of{' '}
                      {unitQuestions.length} · {savedUnit.answeredCount} answered
                    </p>
                  ) : null}

                </div>

                {/* Unit Action Buttons */}
                <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={unitQuestions.length === 0}
                      onClick={() =>
                        onLaunchUnitQuiz(unitQuizTitle, unitQuestions, {
                          sessionKey: unitSessionKey,
                        })
                      }
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-ui-accent px-3.5 text-xs font-semibold text-ui-accent-fg shadow-xs transition-colors hover:bg-ui-accent-hover disabled:cursor-not-allowed disabled:opacity-40 sm:text-sm"
                    >
                      <Play className="h-3.5 w-3.5" />
                      {savedUnit
                        ? `Continue (Q#${savedUnit.currentIndex + 1})`
                        : `Practice Unit (${unitQuestions.length})`}
                    </button>

                    {savedUnit && unitQuestions.length > 0 ? (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            onLaunchUnitQuiz(unitQuizTitle, unitQuestions, {
                              sessionKey: unitSessionKey,
                              forceRestart: true,
                            })
                          }
                          className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-ui-border bg-ui-subtle px-3 text-xs font-semibold text-ui-text transition-colors hover:border-ui-accent"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Restart</span>
                        </button>
                        {onResetSavedSession ? (
                          <button
                            type="button"
                            onClick={() => onResetSavedSession(unitSessionKey)}
                            aria-label={`Reset memory for ${unitQuizTitle}`}
                            title="Reset saved progress"
                            className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-ui-border bg-ui-subtle px-2.5 text-xs font-semibold text-ui-muted transition-colors hover:border-rose-500 hover:text-rose-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Reset</span>
                          </button>
                        ) : null}
                      </>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    disabled={Boolean(searchingUnitKey)}
                    onClick={() => handleFindOnlineForUnit(unit)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-ui-border bg-ui-subtle px-3 text-xs font-semibold text-ui-text transition-colors hover:border-ui-accent disabled:opacity-50"
                  >
                    {isSearchingThisUnit ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-ui-accent-text" />
                        <span>Searching Web...</span>
                      </>
                    ) : (
                      <>
                        <Globe className="h-3.5 w-3.5 text-ui-accent-text" />
                        <span>Find Online (2016–2018)</span>
                      </>
                    )}
                  </button>

                  {unitQuestions.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => toggleExpandUnit(unitKey)}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2 text-xs font-medium text-ui-accent-text hover:bg-ui-accent-soft"
                    >
                      {isExpanded ? (
                        <>
                          <ChevronUp className="h-3.5 w-3.5" />
                          Hide Questions
                        </>
                      ) : (
                        <>
                          <ChevronDown className="h-3.5 w-3.5" />
                          Inspect Questions
                        </>
                      )}
                    </button>
                  ) : null}
                </div>
              </div>

              {/* Online Search Grounded Result & Portal Links */}
              {searchErr ? (
                <div className="mt-3 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-400">
                  {searchErr}
                </div>
              ) : null}

              {feedback ? (
                <div className="mt-3 space-y-2 rounded-xl border border-ui-border bg-ui-subtle p-3 text-xs">
                  <div className="flex items-center justify-between gap-2 font-semibold text-ui-text">
                    <span className="flex items-center gap-1.5">
                      <Search className="h-3.5 w-3.5 text-ui-accent-text" />
                      Online 2016–2018 E.C. Grounded Search
                    </span>
                    {feedback.addedCount > 0 ? (
                      <span className="rounded bg-ui-accent-soft px-2 py-0.5 text-ui-accent-text">
                        +{feedback.addedCount} added to bank
                      </span>
                    ) : null}
                  </div>
                  {feedback.summaryNote ? (
                    <p className="leading-relaxed text-ui-muted">
                      {feedback.summaryNote}
                    </p>
                  ) : null}
                  {feedback.sources.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {feedback.sources.map((src) => (
                        <a
                          key={src.uri}
                          href={src.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-ui-border bg-ui-card px-2 py-1 text-[11px] font-medium text-ui-accent-text transition-colors hover:border-ui-accent"
                        >
                          <ExternalLink className="h-3 w-3 shrink-0" />
                          <span className="max-w-[200px] truncate">
                            {src.title}
                          </span>
                        </a>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}

              {/* Expanded Unit Questions List */}
              {isExpanded && unitQuestions.length > 0 ? (
                <div className="mt-4 space-y-2.5 border-t border-ui-border pt-3.5">
                  {unitQuestions.map((q) => {
                    const saved = isQuestionSaved(q);
                    return (
                      <div
                        key={q.bankId}
                        className="rounded-xl border border-ui-border bg-ui-subtle p-3"
                      >
                        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded bg-ui-accent-soft px-2 py-0.5 text-[11px] font-bold text-ui-accent-text">
                              {q.examYear} · {q.examRound}
                            </span>
                            <span className="rounded border border-ui-border bg-ui-card px-2 py-0.5 text-[11px] font-semibold text-ui-text">
                              Q#{q.source.originalQuestionNumber} · P.
                              {q.source.pageNumber}
                            </span>
                            {q.source.sourceUrl ? (
                              <a
                                href={q.source.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-ui-accent-text underline"
                              >
                                <ExternalLink className="h-3 w-3" />
                                {q.source.fileName || 'Source'}
                              </a>
                            ) : q.source.fileName ? (
                              <span className="max-w-[220px] truncate text-[11px] text-ui-muted">
                                {q.source.fileName}
                              </span>
                            ) : null}
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onToggleSaveFlashcard(q)}
                              aria-label={
                                saved
                                  ? 'Remove from flashcards'
                                  : 'Save to flashcards'
                              }
                              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                                saved
                                  ? 'border-ui-accent bg-ui-accent-soft text-ui-accent-text'
                                  : 'border-ui-border bg-ui-card text-ui-muted hover:text-ui-text'
                              }`}
                            >
                              <Bookmark
                                className="h-3.5 w-3.5"
                                fill={saved ? 'currentColor' : 'none'}
                              />
                            </button>

                            <button
                              type="button"
                              onClick={() => onDeleteBankQuestion(q.bankId)}
                              aria-label="Delete question from bank"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-ui-border bg-ui-card text-ui-muted transition-colors hover:border-red-500/40 hover:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <p className="text-xs font-medium leading-relaxed text-ui-text sm:text-sm">
                          {q.question}
                        </p>
                        <p className="mt-1.5 text-[11px] text-ui-muted">
                          Answer:{' '}
                          <strong className="text-ui-accent-text">
                            {q.correctOption}) {q.correctOptionText}
                          </strong>
                        </p>
                        <InlineQuestionAsk
                          question={q}
                          questionIdentity={q.bankId}
                          compact
                        />
                      </div>
                    );
                  })}
                </div>
              ) : null}
            </article>
          );
        })}
      </div>

      {/* Subject Bank Management Footer */}
      {subjectQuestions.length > 0 ? (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ui-border bg-ui-card p-4 text-xs text-ui-muted">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-ui-accent-text" />
            <span>
              Total saved in <strong>{subject}</strong>:{' '}
              {subjectQuestions.length} classified entrance exam questions.
            </span>
          </div>

          {confirmClearSubject ? (
            <div className="flex items-center gap-2">
              <span className="font-medium text-ui-text">
                Clear all {subject} questions?
              </span>
              <button
                type="button"
                onClick={() => {
                  onClearSubjectBank(subject);
                  setConfirmClearSubject(false);
                }}
                className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearSubject(false)}
                className="rounded-lg border border-ui-border px-2.5 py-1 text-xs font-medium text-ui-text"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClearSubject(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-ui-border bg-ui-subtle px-2.5 py-1.5 text-xs font-medium text-ui-muted hover:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear {subject} Bank
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}
