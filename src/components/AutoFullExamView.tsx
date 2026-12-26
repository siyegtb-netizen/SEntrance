import { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  FileCheck2,
  GraduationCap,
  Layers,
  Play,
  RotateCcw,
  Timer,
  Trash2,
  WifiOff,
} from 'lucide-react';
import {
  ESSLCE_SUBJECTS,
  ESSLCE_YEARS,
  getRoundSortOrder,
} from '../data/ethiopianCurriculum';
import type {
  BankedExamQuestion,
  EsslceRound,
  EsslceSubject,
  EsslceYear,
  RoundProgressRecord,
  SavedQuizProgress,
} from '../types/quiz';
import { makeRoundProgressKey } from '../utils/examBankStorage';
import { makeRoundSessionKey } from '../utils/quizSessionStorage';

interface AutoFullExamViewProps {
  bank: BankedExamQuestion[];
  roundProgress: Record<string, RoundProgressRecord>;
  inProgressSessions?: Record<string, SavedQuizProgress>;
  onLaunchAutoExam: (params: {
    title: string;
    questions: BankedExamQuestion[];
    mode: 'deferred';
    durationSeconds: number;
    forceRestart?: boolean;
    roundMeta: {
      subject: EsslceSubject;
      examYear: EsslceYear;
      examRound: EsslceRound;
    };
  }) => void;
  onOpenClassifiedBank: (subject: EsslceSubject) => void;
  onResetSavedSession?: (sessionKey: string) => void;
  onBack: () => void;
}

function formatMinutesLabel(totalSeconds: number): string {
  const mins = Math.round(totalSeconds / 60);
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const rem = mins % 60;
    return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h 00m`;
  }
  return `${mins} min`;
}

export function AutoFullExamView({
  bank,
  roundProgress,
  inProgressSessions = {},
  onLaunchAutoExam,
  onOpenClassifiedBank,
  onResetSavedSession,
}: AutoFullExamViewProps) {
  const [subject, setSubject] = useState<EsslceSubject>('History');
  const [selectedYear, setSelectedYear] = useState<EsslceYear>('2018 E.C.');
  const [selectedRound, setSelectedRound] = useState<EsslceRound>(
    'Social Science Entrance Exam'
  );

  const subjectQuestions = useMemo(
    () => bank.filter((q) => q.subject === subject),
    [bank, subject]
  );

  // Ordered deterministically by official paper sequence — zero random shuffling
  const orderedYearQuestions = useMemo(() => {
    return subjectQuestions
      .filter((q) => q.examYear === selectedYear)
      .sort((a, b) => {
        const rDiff =
          getRoundSortOrder(a.examRound) - getRoundSortOrder(b.examRound);
        if (rDiff !== 0) return rDiff;
        const qA = Number.parseInt(a.source.originalQuestionNumber, 10) || 9999;
        const qB = Number.parseInt(b.source.originalQuestionNumber, 10) || 9999;
        return qA - qB;
      });
  }, [subjectQuestions, selectedYear]);

  // Group into actual official papers present for the selected year
  const officialPapers = useMemo(() => {
    const groups = new Map<EsslceRound, BankedExamQuestion[]>();
    for (const q of orderedYearQuestions) {
      const list = groups.get(q.examRound) ?? [];
      list.push(q);
      groups.set(q.examRound, list);
    }

    return Array.from(groups.entries())
      .sort((a, b) => getRoundSortOrder(a[0]) - getRoundSortOrder(b[0]))
      .map(([roundSlot, questions]) => {
        const durationSeconds = Math.max(
          25 * 60,
          Math.round(questions.length * 72)
        );
        const key = makeRoundProgressKey(subject, selectedYear, roundSlot);
        const sessionKey = makeRoundSessionKey(
          subject,
          selectedYear,
          roundSlot,
          'deferred'
        );
        const gradesCovered = Array.from(
          new Set(questions.map((q) => `Grade ${q.grade}`))
        )
          .sort()
          .join(' · ');

        return {
          roundSlot,
          paperTitle: roundSlot,
          questions,
          durationSeconds,
          key,
          sessionKey,
          savedProgress: inProgressSessions[sessionKey],
          progress: roundProgress[key],
          gradesCovered,
        };
      });
  }, [orderedYearQuestions, subject, selectedYear, roundProgress, inProgressSessions]);

  const activePaper =
    officialPapers.find((p) => p.roundSlot === selectedRound) ??
    officialPapers[0];

  const countBySubject = (subj: EsslceSubject) =>
    bank.filter((q) => q.subject === subj).length;

  return (
    <section className="mx-auto w-full max-w-4xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-ui-border pb-5">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <Timer className="h-6 w-6 text-ui-accent-text" />
            <h1 className="font-display text-2xl font-bold tracking-tight text-balance text-ui-text sm:text-3xl">
              Auto Full Exam Simulator
            </h1>
          </div>
          <p className="text-sm text-ui-muted">
            Simulate official Grade 12 ESSLCE exam rounds (2016–2018 E.C.) in
            exact paper order with a countdown timer and full score review at
            the end.
          </p>
          <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            <WifiOff className="h-3.5 w-3.5 shrink-0" />
            <span>100% Offline · No Random Mixing</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenClassifiedBank(subject)}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-ui-border bg-ui-card px-3.5 text-xs font-semibold text-ui-accent-text transition-colors hover:border-ui-accent sm:text-sm"
        >
          <Layers className="h-4 w-4" />
          <span>Browse Grade 9–12 Units</span>
        </button>
      </div>

      {/* Step 1 & Step 2: Select Subject & Year */}
      <div className="space-y-5 rounded-2xl border border-ui-border bg-ui-card p-5 shadow-xs backdrop-blur-md">
        <div>
          <p className="mb-2.5 text-xs font-semibold text-ui-muted">
            Step 1. Select Subject
          </p>
          <div className="grid grid-cols-3 gap-2.5">
            {ESSLCE_SUBJECTS.map((subj) => {
              const active = subject === subj;
              const total = countBySubject(subj);
              return (
                <button
                  key={subj}
                  type="button"
                  onClick={() => setSubject(subj)}
                  className={`flex min-h-[52px] flex-col items-center justify-center rounded-xl border px-3 py-2 text-center transition-colors sm:flex-row sm:gap-2 ${
                    active
                      ? 'border-ui-accent bg-ui-accent text-ui-accent-fg shadow-xs'
                      : 'border-ui-border bg-ui-subtle text-ui-text hover:border-ui-accent'
                  }`}
                >
                  <span className="text-sm font-bold">{subj}</span>
                  <span
                    className={`text-xs font-medium tabular-nums ${
                      active ? 'text-ui-accent-fg/85' : 'text-ui-muted'
                    }`}
                  >
                    {total} Qs
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t border-ui-border pt-4">
          <p className="mb-2.5 text-xs font-semibold text-ui-muted">
            Step 2. Select Exam Year (Ethiopian Calendar)
          </p>
          <div className="grid grid-cols-3 gap-2.5">
            {ESSLCE_YEARS.map((yr) => {
              const active = selectedYear === yr;
              const yrCount = subjectQuestions.filter(
                (q) => q.examYear === yr
              ).length;
              return (
                <button
                  key={yr}
                  type="button"
                  onClick={() => setSelectedYear(yr)}
                  className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl border px-3 py-2 text-center transition-colors sm:flex-row sm:gap-2 ${
                    active
                      ? 'border-ui-accent bg-ui-accent-soft text-ui-accent-text'
                      : 'border-ui-border bg-ui-subtle text-ui-text hover:border-ui-accent'
                  }`}
                >
                  <span className="text-sm font-bold">{yr}</span>
                  <span className="text-xs text-ui-muted tabular-nums">
                    {yrCount} Qs
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Step 3: Choose Official Exam Round Paper */}
      <div className="space-y-3">
        <p className="px-1 text-xs font-semibold text-ui-muted">
          Step 3. Choose Official Exam Paper ({subject} · {selectedYear})
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {officialPapers.map((paper) => {
            const isSelected = paper.roundSlot === selectedRound;
            return (
              <button
                key={paper.key}
                type="button"
                onClick={() => setSelectedRound(paper.roundSlot)}
                aria-pressed={isSelected}
                className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent ${
                  isSelected
                    ? 'border-ui-accent bg-ui-accent-soft shadow-xs'
                    : 'border-ui-border bg-ui-card hover:border-ui-accent'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-base font-bold text-ui-text">
                      {paper.paperTitle}
                    </span>
                    {isSelected ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-ui-accent-text" />
                    ) : (
                      <FileCheck2 className="h-4 w-4 shrink-0 text-ui-muted" />
                    )}
                  </div>

                  <p className="mt-1.5 text-xs text-ui-muted tabular-nums">
                    {paper.questions.length} sequential questions ·{' '}
                    {formatMinutesLabel(paper.durationSeconds)} timer
                  </p>
                </div>

                {paper.savedProgress ? (
                  <p className="mt-3 text-xs font-semibold text-ui-accent-text tabular-nums">
                    Stopped at Q#{paper.savedProgress.currentIndex + 1}/
                    {paper.questions.length} ·{' '}
                    {paper.savedProgress.answeredCount} answered
                  </p>
                ) : paper.progress ? (
                  <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
                    <Award className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Best: {paper.progress.bestScore}/{paper.progress.total} (
                      {Math.round(
                        (paper.progress.bestScore /
                          Math.max(paper.progress.total, 1)) *
                          100
                      )}
                      %)
                    </span>
                  </p>
                ) : (
                  <p className="mt-3 text-xs font-medium text-ui-accent-text">
                    {isSelected ? 'Selected paper' : 'Select paper'}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Exam Paper Launch Card */}
      {activePaper ? (
        <div className="rounded-2xl border border-ui-border bg-ui-card p-5 shadow-xs backdrop-blur-md sm:p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <GraduationCap className="h-5 w-5 text-ui-accent-text" />
                <h2 className="font-display text-lg font-bold text-ui-text sm:text-xl">
                  {subject} · {selectedYear} {activePaper.paperTitle}
                </h2>
              </div>
              <p className="text-sm text-ui-muted tabular-nums">
                {activePaper.questions.length} official sequential questions ·{' '}
                <span className="inline-flex items-center gap-1 font-semibold text-ui-text">
                  <Clock className="h-3.5 w-3.5 text-ui-accent-text" />
                  {formatMinutesLabel(activePaper.durationSeconds)} real exam
                  countdown
                </span>
              </p>
              {activePaper.savedProgress ? (
                <p className="text-xs font-semibold text-ui-accent-text tabular-nums">
                  Saved progress: Stopped at Question{' '}
                  {activePaper.savedProgress.currentIndex + 1} of{' '}
                  {activePaper.questions.length} ·{' '}
                  {activePaper.savedProgress.answeredCount} answered
                </p>
              ) : null}
              <p className="text-xs text-ui-muted">
                Scope: {activePaper.gradesCovered} · Answers and full score
                breakdown are revealed when you submit or when the timer ends.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={activePaper.questions.length === 0}
                onClick={() =>
                  onLaunchAutoExam({
                    title: `${subject} · ${selectedYear} ${activePaper.paperTitle}`,
                    questions: activePaper.questions,
                    mode: 'deferred',
                    durationSeconds: activePaper.durationSeconds,
                    roundMeta: {
                      subject,
                      examYear: selectedYear,
                      examRound: activePaper.roundSlot,
                    },
                  })
                }
                className="inline-flex min-h-[50px] shrink-0 items-center justify-center gap-2 rounded-xl bg-ui-accent px-6 py-3 text-sm font-semibold whitespace-nowrap text-ui-accent-fg shadow-xs transition-colors hover:bg-ui-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent disabled:opacity-45"
              >
                <Play className="h-4 w-4" />
                <span>
                  {activePaper.savedProgress
                    ? `Continue from Q#${activePaper.savedProgress.currentIndex + 1}`
                    : `Start ${activePaper.roundSlot} (${activePaper.questions.length} Qs)`}
                </span>
              </button>

              {activePaper.savedProgress ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      onLaunchAutoExam({
                        title: `${subject} · ${selectedYear} ${activePaper.paperTitle}`,
                        questions: activePaper.questions,
                        mode: 'deferred',
                        durationSeconds: activePaper.durationSeconds,
                        forceRestart: true,
                        roundMeta: {
                          subject,
                          examYear: selectedYear,
                          examRound: activePaper.roundSlot,
                        },
                      })
                    }
                    className="inline-flex min-h-[50px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-ui-border bg-ui-subtle px-4 py-3 text-sm font-semibold text-ui-text transition-colors hover:border-ui-accent"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>Start Over</span>
                  </button>

                  {onResetSavedSession ? (
                    <button
                      type="button"
                      onClick={() => onResetSavedSession(activePaper.sessionKey)}
                      className="inline-flex min-h-[50px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-ui-border bg-ui-subtle px-4 py-3 text-sm font-semibold text-ui-muted transition-colors hover:border-rose-500 hover:text-rose-500"
                    >
                      <Trash2 className="h-4 w-4" />
                      <span>Reset Memory</span>
                    </button>
                  ) : null}
                </>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
