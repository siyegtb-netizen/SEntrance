import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  ChevronDown,
  ChevronUp,
  Play,
  RotateCcw,
  ShieldCheck,
  Target,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  ESSLCE_GRADES,
  ESSLCE_SUBJECTS,
  ETHIOPIAN_CURRICULUM,
} from '../data/ethiopianCurriculum';
import { BUILTIN_PREDICTED_2019 } from '../data/predicted2019Bank';
import type {
  BankedExamQuestion,
  EsslceGrade,
  EsslceSubject,
  PredictedExamQuestion,
  QuizQuestion,
  SavedQuizProgress,
} from '../types/quiz';
import { makePredictedUnitKey } from '../utils/predictorStorage';
import { InlineQuestionAsk } from './InlineQuestionAsk';

interface Predictor2019ViewProps {
  archiveBank: BankedExamQuestion[];
  predictedQuestions: PredictedExamQuestion[];
  inProgressSessions?: Record<string, SavedQuizProgress>;
  onRestoreUnitPredicted: (
    subject: EsslceSubject,
    grade: EsslceGrade,
    unitNumber: number
  ) => number;
  onDeletePredictedQuestion: (predictId: string) => void;
  onClearUnitPredicted: (
    subject: EsslceSubject,
    grade: EsslceGrade,
    unitNumber: number
  ) => void;
  onLaunchPredictedQuiz: (
    title: string,
    questions: PredictedExamQuestion[],
    options?: { sessionKey?: string; forceRestart?: boolean }
  ) => void;
  isQuestionSaved: (question: QuizQuestion) => boolean;
  onToggleSaveFlashcard: (question: QuizQuestion) => void;
  onResetSavedSession?: (sessionKey: string) => void;
  onBack: () => void;
}

export function makePred2019UnitSessionKey(
  subject: EsslceSubject,
  grade: EsslceGrade,
  unitNumber: number
): string {
  return `pred2019-unit::${subject}::g${grade}::u${unitNumber}`;
}

export function makePred2019GradeSessionKey(
  subject: EsslceSubject,
  grade: EsslceGrade
): string {
  return `pred2019-grade::${subject}::g${grade}`;
}

export function Predictor2019View({
  archiveBank,
  predictedQuestions,
  inProgressSessions = {},
  onRestoreUnitPredicted,
  onDeletePredictedQuestion,
  onClearUnitPredicted,
  onLaunchPredictedQuiz,
  isQuestionSaved,
  onToggleSaveFlashcard,
  onResetSavedSession,
  onBack,
}: Predictor2019ViewProps) {
  const [subject, setSubject] = useState<EsslceSubject>('History');
  const [grade, setGrade] = useState<EsslceGrade>(12);
  const [expandedUnitKeys, setExpandedUnitKeys] = useState<
    Record<string, boolean>
  >({});

  const units = ETHIOPIAN_CURRICULUM[subject][grade];

  const subjectPredicted = useMemo(
    () => predictedQuestions.filter((q) => q.subject === subject),
    [predictedQuestions, subject]
  );

  const activeGradePredicted = useMemo(
    () => subjectPredicted.filter((q) => q.grade === grade),
    [subjectPredicted, grade]
  );

  const builtinCountByUnit = useMemo(() => {
    const map = new Map<string, number>();
    for (const q of BUILTIN_PREDICTED_2019) {
      const key = makePredictedUnitKey(q.subject, q.grade, q.unitNumber);
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, []);

  const archiveStatsByUnit = useMemo(() => {
    const map = new Map<
      string,
      { y2016: number; y2017: number; y2018: number; total: number }
    >();
    for (const q of archiveBank) {
      const key = makePredictedUnitKey(q.subject, q.grade, q.unitNumber);
      const cur = map.get(key) ?? {
        y2016: 0,
        y2017: 0,
        y2018: 0,
        total: 0,
      };
      if (q.examYear === '2016 E.C.') cur.y2016 += 1;
      else if (q.examYear === '2017 E.C.') cur.y2017 += 1;
      else if (q.examYear === '2018 E.C.') cur.y2018 += 1;
      cur.total += 1;
      map.set(key, cur);
    }
    return map;
  }, [archiveBank]);

  const countPredictedBySubject = (subj: EsslceSubject) =>
    predictedQuestions.filter((q) => q.subject === subj).length;

  const countPredictedByGrade = (g: EsslceGrade) =>
    subjectPredicted.filter((q) => q.grade === g).length;

  const pausedPredictorSessions = useMemo(
    () =>
      Object.values(inProgressSessions).filter(
        (s) =>
          s.sessionKey.startsWith(`pred2019-unit::${subject}::`) ||
          s.sessionKey.startsWith(`pred2019-grade::${subject}::`)
      ),
    [inProgressSessions, subject]
  );

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-3.5 py-4 sm:px-6 sm:py-7">
      {/* Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ui-border bg-ui-card p-4 shadow-xs backdrop-blur-md sm:p-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ui-accent text-ui-accent-fg sm:h-11 sm:w-11">
            <TrendingUp className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-lg font-bold tracking-tight text-ui-text sm:text-2xl">
              2019 E.C. Predicting Entrance Exam
            </h1>
            <p className="text-xs text-ui-muted sm:text-sm">
              40+ English forecast questions per unit · Works 100% offline
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold whitespace-nowrap text-emerald-700 tabular-nums dark:text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            <span>{predictedQuestions.length.toLocaleString()} Qs Offline</span>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-ui-border bg-ui-subtle px-3 text-xs font-semibold whitespace-nowrap text-ui-text transition-colors hover:border-ui-accent"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Dashboard</span>
          </button>
        </div>
      </div>

      {/* Subject Tabs (Full-Width Equal Columns, Zero Overlap on Mobile) */}
      <div className="mb-3 grid w-full grid-cols-3 gap-2 sm:gap-3">
        {ESSLCE_SUBJECTS.map((subj) => {
          const active = subject === subj;
          const count = countPredictedBySubject(subj);
          return (
            <button
              key={subj}
              type="button"
              onClick={() => setSubject(subj)}
              className={`flex min-h-[52px] min-w-0 flex-col items-center justify-center gap-0.5 overflow-hidden rounded-xl border px-2 py-2 text-center transition-colors sm:flex-row sm:gap-2 sm:px-4 ${
                active
                  ? 'border-ui-accent bg-ui-accent text-ui-accent-fg shadow-xs'
                  : 'border-ui-border bg-ui-card text-ui-text hover:border-ui-accent'
              }`}
            >
              <span className="max-w-full truncate text-[12px] font-bold whitespace-nowrap sm:text-sm">
                {subj}
              </span>
              <span
                className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap tabular-nums sm:text-xs ${
                  active
                    ? 'bg-black/20 text-ui-accent-fg'
                    : 'bg-ui-subtle text-ui-muted'
                }`}
              >
                {count.toLocaleString()}
              </span>
            </button>
          );
        })}
      </div>

      {/* Resume Paused Predictor Exams */}
      {pausedPredictorSessions.length > 0 ? (
        <div className="mb-3 rounded-2xl border border-ui-accent/50 bg-ui-accent-soft/40 p-3.5 sm:p-4">
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-ui-accent-text">
            Resume Saved 2019 E.C. {subject} Exams
          </p>
          <div className="flex flex-wrap gap-2">
            {pausedPredictorSessions.map((sess) => {
              let targetQuestions: PredictedExamQuestion[] = [];
              if (sess.sessionKey.startsWith('pred2019-unit::')) {
                const parts = sess.sessionKey.split('::');
                const gNum = Number(parts[2]?.replace('g', ''));
                const uNum = Number(parts[3]?.replace('u', ''));
                targetQuestions = subjectPredicted.filter(
                  (q) => q.grade === gNum && q.unitNumber === uNum
                );
              } else if (sess.sessionKey.startsWith('pred2019-grade::')) {
                const parts = sess.sessionKey.split('::');
                const gNum = Number(parts[2]?.replace('g', ''));
                targetQuestions = subjectPredicted.filter(
                  (q) => q.grade === gNum
                );
              }
              if (targetQuestions.length === 0) return null;
              return (
                <div
                  key={sess.sessionKey}
                  className="inline-flex min-h-[38px] items-center overflow-hidden rounded-xl border border-ui-accent bg-ui-card"
                >
                  <button
                    type="button"
                    onClick={() =>
                      onLaunchPredictedQuiz(sess.title, targetQuestions, {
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

      {/* Grade 9-12 Selector (Own Full-Width Equal Row, Zero Clipping) */}
      <div className="mb-3 grid w-full grid-cols-4 gap-2 sm:gap-3">
        {ESSLCE_GRADES.map((g) => {
          const active = grade === g;
          const gCount = countPredictedByGrade(g);
          return (
            <button
              key={g}
              type="button"
              onClick={() => setGrade(g)}
              className={`flex min-h-[50px] min-w-0 flex-col items-center justify-center gap-0.5 overflow-hidden rounded-xl border px-1.5 py-2 text-center transition-colors sm:flex-row sm:gap-2 sm:px-3 ${
                active
                  ? 'border-ui-accent bg-ui-accent text-ui-accent-fg shadow-xs'
                  : 'border-ui-border bg-ui-card text-ui-text hover:border-ui-accent'
              }`}
            >
              <span className="text-[11px] font-bold whitespace-nowrap sm:text-sm">
                Grade {g}
              </span>
              <span
                className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap tabular-nums sm:text-xs ${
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

      {/* Practice Full Grade Row */}
      {activeGradePredicted.length > 0
        ? (() => {
            const gradeSessionKey = makePred2019GradeSessionKey(subject, grade);
            const savedGrade = inProgressSessions[gradeSessionKey];
            const gradeTitle = `2019 E.C. Predicted · ${subject} Grade ${grade} All Units`;
            return (
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onLaunchPredictedQuiz(gradeTitle, activeGradePredicted, {
                      sessionKey: gradeSessionKey,
                    })
                  }
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-ui-accent px-4 text-xs font-semibold whitespace-nowrap text-ui-accent-fg shadow-xs transition-colors hover:bg-ui-accent-hover sm:flex-initial sm:text-sm"
                >
                  <Play className="h-4 w-4 shrink-0" />
                  <span>
                    {savedGrade
                      ? `Continue Grade ${grade} (Q#${savedGrade.currentIndex + 1}/${activeGradePredicted.length})`
                      : `Practice Grade ${grade} (${activeGradePredicted.length})`}
                  </span>
                </button>
                {savedGrade ? (
                  <button
                    type="button"
                    onClick={() =>
                      onLaunchPredictedQuiz(gradeTitle, activeGradePredicted, {
                        sessionKey: gradeSessionKey,
                        forceRestart: true,
                      })
                    }
                    aria-label={`Restart Grade ${grade} predicted exam`}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-ui-border bg-ui-card px-3 text-xs font-semibold whitespace-nowrap text-ui-text transition-colors hover:border-ui-accent"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Restart</span>
                  </button>
                ) : null}
              </div>
            );
          })()
        : null}

      {/* Units Classified by Subject & Grade */}
      <div className="space-y-3.5">
        {units.map((unit) => {
          const uKey = makePredictedUnitKey(subject, grade, unit.unitNumber);
          const unitQuestions = activeGradePredicted.filter(
            (q) => q.unitNumber === unit.unitNumber
          );
          const archiveStats = archiveStatsByUnit.get(uKey) ?? {
            y2016: 0,
            y2017: 0,
            y2018: 0,
            total: 0,
          };
          const unitSessionKey = makePred2019UnitSessionKey(
            subject,
            grade,
            unit.unitNumber
          );
          const savedUnit = inProgressSessions[unitSessionKey];
          const unitQuizTitle = `2019 E.C. Predicted · ${subject} G${grade} Unit ${unit.unitNumber}`;
          const isExpanded = Boolean(expandedUnitKeys[uKey]);
          const isHighPriority = archiveStats.total >= 15 || grade >= 11;
          const builtinUnitCount = builtinCountByUnit.get(uKey) ?? 0;

          return (
            <article
              key={uKey}
              className="rounded-2xl border border-ui-border bg-ui-card p-4 shadow-xs backdrop-blur-md sm:p-5"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-ui-accent-soft px-2 py-0.5 text-xs font-bold text-ui-accent-text">
                      Grade {grade} · Unit {unit.unitNumber}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
                        isHighPriority
                          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                          : 'bg-ui-subtle text-ui-muted'
                      }`}
                    >
                      <Target className="h-3 w-3" />
                      {isHighPriority
                        ? 'High 2019 E.C. Priority'
                        : 'Foundational Core'}
                    </span>
                    <span className="rounded-lg bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold text-emerald-700 tabular-nums dark:text-emerald-300">
                      {unitQuestions.length} Predicted · Offline
                    </span>
                  </div>

                  <h2 className="font-display text-base font-bold text-ui-text sm:text-lg">
                    {unit.title}
                  </h2>
                  <p className="text-xs text-ui-muted sm:text-sm">
                    {unit.summary}
                  </p>

                  {/* 2016-2018 E.C. Past Frequency Signal */}
                  <p className="text-[11px] font-medium text-ui-muted tabular-nums">
                    2016–2018 E.C. Base Frequency: 2016 ({archiveStats.y2016}) ·
                    2017 ({archiveStats.y2017}) · 2018 ({archiveStats.y2018})
                  </p>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                  {unitQuestions.length > 0 ? (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          onLaunchPredictedQuiz(unitQuizTitle, unitQuestions, {
                            sessionKey: unitSessionKey,
                          })
                        }
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-ui-accent bg-ui-accent-soft px-3.5 text-xs font-semibold whitespace-nowrap text-ui-accent-text transition-colors hover:bg-ui-accent hover:text-ui-accent-fg"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>
                          {savedUnit
                            ? `Continue Q#${savedUnit.currentIndex + 1}`
                            : `Practice (${unitQuestions.length})`}
                        </span>
                      </button>

                      {savedUnit ? (
                        <button
                          type="button"
                          onClick={() =>
                            onLaunchPredictedQuiz(
                              unitQuizTitle,
                              unitQuestions,
                              {
                                sessionKey: unitSessionKey,
                                forceRestart: true,
                              }
                            )
                          }
                          title="Restart unit predicted exam"
                          aria-label={`Restart Grade ${grade} Unit ${unit.unitNumber} exam`}
                          className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-ui-border bg-ui-subtle px-2.5 text-xs font-semibold text-ui-text transition-colors hover:border-ui-accent"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                      ) : null}

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedUnitKeys((prev) => ({
                            ...prev,
                            [uKey]: !prev[uKey],
                          }))
                        }
                        className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-ui-border bg-ui-subtle px-3 text-xs font-semibold whitespace-nowrap text-ui-text transition-colors hover:border-ui-accent"
                      >
                        {isExpanded ? (
                          <>
                            <ChevronUp className="h-3.5 w-3.5" />
                            <span>Hide</span>
                          </>
                        ) : (
                          <>
                            <ChevronDown className="h-3.5 w-3.5" />
                            <span>View ({unitQuestions.length})</span>
                          </>
                        )}
                      </button>
                    </>
                  ) : builtinUnitCount > 0 ? (
                    <button
                      type="button"
                      onClick={() =>
                        onRestoreUnitPredicted(subject, grade, unit.unitNumber)
                      }
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-ui-border bg-ui-subtle px-3.5 text-xs font-semibold whitespace-nowrap text-ui-text transition-colors hover:border-ui-accent hover:text-ui-accent-text"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Restore ({builtinUnitCount})</span>
                    </button>
                  ) : null}
                </div>
              </div>

              {/* Expanded Unit Predicted Questions */}
              {isExpanded && unitQuestions.length > 0 ? (
                <div className="mt-4 space-y-3 border-t border-ui-border pt-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-ui-muted">
                      Predicted 2019 E.C. Questions (All in English · Offline
                      Ready)
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        onClearUnitPredicted(subject, grade, unit.unitNumber)
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline dark:text-rose-400"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Clear Unit</span>
                    </button>
                  </div>

                  {unitQuestions.map((q, idx) => {
                    const saved = isQuestionSaved(q);
                    return (
                      <div
                        key={q.predictId}
                        className="space-y-2 rounded-xl border border-ui-border bg-ui-subtle/50 p-3.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className="rounded bg-ui-accent-soft px-1.5 py-0.5 font-bold text-ui-accent-text">
                              2019 E.C. Forecast #{idx + 1}
                            </span>
                            <span className="rounded border border-ui-border bg-ui-card px-1.5 py-0.5 font-medium text-ui-muted">
                              {q.trendBasis}
                            </span>
                            {q.subtopic ? (
                              <span className="text-ui-muted">
                                · {q.subtopic}
                              </span>
                            ) : null}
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
                              className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-xs font-medium transition-colors ${
                                saved
                                  ? 'border-ui-accent bg-ui-accent-soft text-ui-accent-text'
                                  : 'border-ui-border bg-ui-card text-ui-muted hover:border-ui-accent hover:text-ui-text'
                              }`}
                            >
                              <Bookmark
                                className={`h-3.5 w-3.5 ${saved ? 'fill-current' : ''}`}
                              />
                              <span>{saved ? 'Saved' : 'Card'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onDeletePredictedQuestion(q.predictId)
                              }
                              aria-label="Delete predicted question"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-ui-border bg-ui-card text-ui-muted transition-colors hover:border-rose-400 hover:text-rose-500"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <p className="text-sm font-medium text-ui-text">
                          {q.question}
                        </p>

                        <div className="grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2">
                          {(['A', 'B', 'C', 'D'] as const).map((opt) => {
                            const isCorrect = q.correctOption === opt;
                            return (
                              <div
                                key={opt}
                                className={`rounded-lg border px-2.5 py-1.5 ${
                                  isCorrect
                                    ? 'border-emerald-500/60 bg-emerald-500/10 font-semibold text-ui-text'
                                    : 'border-ui-border bg-ui-card text-ui-muted'
                                }`}
                              >
                                <span className="font-bold">{opt})</span>{' '}
                                {q.options[opt]}
                              </div>
                            );
                          })}
                        </div>

                        {q.explanation ? (
                          <p className="text-xs leading-relaxed text-ui-muted">
                            <span className="font-semibold text-ui-text">
                              Why &amp; Distractor Analysis:{' '}
                            </span>
                            {q.explanation}
                          </p>
                        ) : null}

                        <InlineQuestionAsk
                          question={q}
                          revealAnswer
                          questionIdentity={`pred_${q.predictId}`}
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
    </section>
  );
}
