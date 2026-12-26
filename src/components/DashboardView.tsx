import {
  BarChart3,
  BookA,
  BookOpen,
  HelpCircle,
  ImagePlus,
  Layers,
  MessageSquare,
  NotebookPen,
  Play,
  RotateCcw,
  Timer,
  TrendingUp,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { LastActiveQuizSnapshot } from '../types/quiz';

interface DashboardViewProps {
  examBankCount: number;
  predicted2019Count: number;
  flashcardCount: number;
  historyCount: number;
  englishSatTotalCount: number;
  englishSatCompletedCount: number;
  studyNotesCount: number;
  hasCustomBackground: boolean;
  lastActiveSession?: LastActiveQuizSnapshot | null;
  onResumeLastSession?: () => void;
  onDismissLastSession?: () => void;
  onOpenExamBank: () => void;
  onOpenAutoExam: () => void;
  onOpenQuickQuiz: () => void;
  onOpenAiChat: () => void;
  onOpenPredictor2019: () => void;
  onOpenFlashcards: () => void;
  onOpenEnglishSat: () => void;
  onOpenHistory: () => void;
  onOpenStudyNotes: () => void;
  onOpenBackgroundUpload: () => void;
}

interface DashboardCardItem {
  key: string;
  title: string;
  subtitle: string;
  detail: string;
  icon: LucideIcon;
  onClick: () => void;
}

export function DashboardView({
  examBankCount,
  predicted2019Count,
  flashcardCount,
  historyCount,
  englishSatTotalCount,
  englishSatCompletedCount,
  studyNotesCount,
  hasCustomBackground,
  lastActiveSession,
  onResumeLastSession,
  onDismissLastSession,
  onOpenExamBank,
  onOpenAutoExam,
  onOpenQuickQuiz,
  onOpenAiChat,
  onOpenPredictor2019,
  onOpenFlashcards,
  onOpenEnglishSat,
  onOpenHistory,
  onOpenStudyNotes,
  onOpenBackgroundUpload,
}: DashboardViewProps) {
  const cards: DashboardCardItem[] = [
    {
      key: 'exams',
      title: '2016-2018 Exams',
      subtitle: 'History, Geo, Econ',
      detail: `${examBankCount} sorted Qs & explanations`,
      icon: BookOpen,
      onClick: onOpenExamBank,
    },
    {
      key: 'auto-exam',
      title: 'Auto Full Exam',
      subtitle: 'Timed Mock Test',
      detail: 'Official full paper simulation',
      icon: Timer,
      onClick: onOpenAutoExam,
    },
    {
      key: 'quick-quiz',
      title: 'Quick Quiz',
      subtitle: 'Practice by Unit',
      detail: 'Customizable topics',
      icon: HelpCircle,
      onClick: onOpenQuickQuiz,
    },
    {
      key: 'ask-ai',
      title: 'Social Science AI',
      subtitle: '2019 E.C. Exam Coach',
      detail: 'Predictions, reading & advice',
      icon: MessageSquare,
      onClick: onOpenAiChat,
    },
    {
      key: 'predictor-2019',
      title: '2019 E.C. Predictor',
      subtitle: 'Predicted Entrance',
      detail:
        predicted2019Count > 0
          ? `${predicted2019Count.toLocaleString()} Qs · Offline Ready`
          : '40 Qs/unit offline forecast',
      icon: TrendingUp,
      onClick: onOpenPredictor2019,
    },
    {
      key: 'flashcards',
      title: 'Flashcards',
      subtitle: 'Quick Revision',
      detail:
        flashcardCount > 0
          ? `${flashcardCount} saved cards`
          : 'Key terms & concepts',
      icon: Layers,
      onClick: onOpenFlashcards,
    },
    {
      key: 'english-sat',
      title: 'English & SAT',
      subtitle: 'English & SAT Exams',
      detail:
        englishSatCompletedCount > 0
          ? `${englishSatCompletedCount} sets · ${englishSatTotalCount} Qs`
          : `${englishSatTotalCount} entrance Qs`,
      icon: BookA,
      onClick: onOpenEnglishSat,
    },
    {
      key: 'history',
      title: 'History & Stats',
      subtitle: 'Track Your Scores',
      detail:
        historyCount > 0
          ? `${historyCount} completed quizzes`
          : 'Detailed progress',
      icon: BarChart3,
      onClick: onOpenHistory,
    },
    {
      key: 'study-notes',
      title: 'Social Note',
      subtitle: 'Grade 9–12 Notes',
      detail:
        studyNotesCount > 0
          ? `${studyNotesCount} numbered notes`
          : 'Bible-verse style notes',
      icon: NotebookPen,
      onClick: onOpenStudyNotes,
    },
    {
      key: 'custom-background',
      title: 'Background',
      subtitle: 'Upload Your Photo',
      detail: hasCustomBackground
        ? 'Custom photo active'
        : 'Set any picture from device',
      icon: ImagePlus,
      onClick: onOpenBackgroundUpload,
    },
  ];

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-4 py-6 sm:px-6 sm:py-10">
      {lastActiveSession && onResumeLastSession ? (
        <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-ui-accent bg-ui-card p-4 shadow-xs backdrop-blur-md sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-xs font-bold uppercase tracking-wide text-ui-accent-text">
              Continue Where You Stopped
            </p>
            <h2 className="font-display truncate text-base font-bold text-ui-text sm:text-lg">
              {lastActiveSession.title}
            </h2>
            <p className="text-xs text-ui-muted tabular-nums sm:text-sm">
              Stopped at Question {lastActiveSession.currentIndex + 1} of{' '}
              {lastActiveSession.total} · {lastActiveSession.answeredCount}{' '}
              answered
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onResumeLastSession}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-ui-accent px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-ui-accent-fg transition-colors hover:bg-ui-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent"
            >
              <Play className="h-4 w-4" />
              <span>Continue (Q#{lastActiveSession.currentIndex + 1})</span>
            </button>
            {onDismissLastSession ? (
              <button
                type="button"
                onClick={onDismissLastSession}
                aria-label="Reset saved exam memory"
                title="Reset saved progress"
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-ui-border bg-ui-subtle px-3 text-xs font-semibold text-ui-muted transition-colors hover:border-rose-500 hover:text-rose-500"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3.5 sm:gap-5">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.key}
              type="button"
              onClick={card.onClick}
              className="group flex min-h-[144px] flex-col items-start justify-between rounded-2xl border border-ui-border bg-ui-card p-4 text-left shadow-xs backdrop-blur-md transition-all hover:border-ui-accent hover:bg-ui-accent-soft/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent active:scale-[0.985] sm:min-h-[164px] sm:p-5"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-ui-accent-soft text-ui-accent-text transition-colors group-hover:bg-ui-accent group-hover:text-ui-accent-fg">
                <Icon className="h-5 w-5" />
              </div>

              <div className="mt-4 w-full min-w-0 space-y-0.5">
                <h2 className="font-display truncate text-base font-bold tracking-tight text-ui-text sm:text-lg">
                  {card.title}
                </h2>
                <p className="truncate text-xs font-semibold text-ui-text/85 sm:text-sm">
                  {card.subtitle}
                </p>
                <p className="truncate text-xs text-ui-muted tabular-nums">
                  {card.detail}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
