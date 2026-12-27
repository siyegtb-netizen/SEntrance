import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, X } from 'lucide-react';
import enhancedBgImage from './assets/images/enhanced_app_background_1795788658222.jpg';
import { AiChatView } from './components/AiChatView';
import { AskAnswerView } from './components/AskAnswerView';
import { AutoFullExamView } from './components/AutoFullExamView';
import { BackgroundUploadModal } from './components/BackgroundUploadModal';
import { ColorThemeModal } from './components/ColorThemeModal';
import { DashboardView } from './components/DashboardView';
import { DeveloperFeedback } from './components/DeveloperFeedback';
import { EnglishSatView } from './components/EnglishSatView';
import { ExamBankView } from './components/ExamBankView';
import { FlashcardsView } from './components/FlashcardsView';
import { HistoryView } from './components/HistoryView';
import { HomeSetup } from './components/HomeSetup';
import { OfflineIndicator } from './components/OfflineIndicator';
import { Predictor2019View } from './components/Predictor2019View';
import { QuizSlide } from './components/QuizSlide';
import { QuizSummary } from './components/QuizSummary';
import { RemindersView } from './components/RemindersView';
import { ShortNotesView } from './components/ShortNotesView';
import { StudyNotesCompanionView } from './components/StudyNotesCompanionView';
import { TopNav } from './components/TopNav';
import { UpdateChecker } from './components/UpdateChecker';
import {
  ENGLISH_SAT_QUESTIONS,
  loadEnglishSatProgress,
  saveEnglishSatProgress,
} from './data/englishSatExams';
import { getRoundSortOrder } from './data/ethiopianCurriculum';
import { BUILTIN_PREDICTED_2019 } from './data/predicted2019Bank';
import {
  askQuestionFromPdfs,
  generateQuizFromPdf,
  generateShortNotesFromPdfs,
  preloadPdfText,
} from './services/geminiQuiz';
import type {
  AiChatMessage,
  AiChatSession,
  AnswerRevealMode,
  AppScreen,
  BankedExamQuestion,
  ColorThemeId,
  CustomQuestionResult,
  EnglishSatProgressRecord,
  EnglishSatSubject,
  EsslceRound,
  EsslceSubject,
  EsslceYear,
  Flashcard,
  FlashcardCategory,
  LastActiveQuizSnapshot,
  OptionKey,
  PredictedExamQuestion,
  QuizAnswerRecord,
  QuizHistoryEntry,
  QuizQuestion,
  QuizSessionMeta,
  RoundProgressRecord,
  SavedQuizProgress,
  ShortNotesResult,
  SocialScienceChatMode,
  SocialScienceFocusSubject,
  ThemeMode,
} from './types/quiz';
import {
  createEmptyChatSession,
  deriveChatTitle,
  loadAiChatState,
  saveActiveAiChatSessionId,
  saveAiChatSessions,
} from './utils/aiChatStorage';
import {
  COLOR_THEME_STORAGE_KEY,
  isDarkColorTheme,
} from './utils/colorThemes';
import {
  clearCustomBackground,
  loadCustomBackground,
  loadCustomBackgroundDim,
  saveCustomBackground,
  saveCustomBackgroundDim,
} from './utils/customBackgroundStorage';
import { registerAndroidBackHandler } from './utils/androidBridge';
import { loadStudyNotes } from './utils/studyNotesStorage';
import {
  BUILTIN_EXAM_BANK,
  filterDismissedBuiltinForSubject,
  isBuiltinBankQuestion,
  loadCustomExamBank,
  loadDismissedBankIds,
  loadRoundProgress,
  makeRoundProgressKey,
  mergeIntoExamBank,
  saveCustomExamBank,
  saveDismissedBankIds,
  saveRoundProgress,
} from './utils/examBankStorage';
import {
  createFlashcardFromQuestion,
  isQuestionInFlashcards,
  loadFlashcards,
  normalizeCardQuestionKey,
  saveFlashcards,
} from './utils/flashcardsStorage';
import { loadQuizHistory, saveQuizHistory } from './utils/historyStorage';
import {
  filterDismissedPredictedForUnit,
  isBuiltinPredictedQuestion,
  loadDismissedPredictedIds,
  loadPredicted2019Questions,
  saveDismissedPredictedIds,
  savePredicted2019Questions,
} from './utils/predictorStorage';
import { isAnswerCorrect } from './utils/quizGrading';
import {
  getQuestionStableKey,
  loadInProgressSessions,
  loadLastActiveSession,
  makeCustomSessionKey,
  makeEnglishSatSessionKey,
  makeRoundSessionKey,
  persistSingleInProgressSessionSync,
  resolveResumeIndex,
  saveInProgressSessions,
  saveLastActiveSession,
} from './utils/quizSessionStorage';
import { useMotivationScheduler } from './utils/useMotivationScheduler';

export default function App() {
  // Theme & Color Palette state
  const [colorTheme, setColorTheme] = useState<ColorThemeId>(() => {
    try {
      const saved = localStorage.getItem(COLOR_THEME_STORAGE_KEY) as ColorThemeId | null;
      if (saved) return saved;
      const savedMode = localStorage.getItem('s-entrance-quiz-theme');
      const prefersDark =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-color-scheme: dark)').matches;
      return savedMode === 'dark' || (!savedMode && prefersDark)
        ? 'black-red'
        : 'white-red';
    } catch {
      return 'black-red';
    }
  });
  const [showColorModal, setShowColorModal] = useState(false);
  const [showBackgroundModal, setShowBackgroundModal] = useState(false);
  const [customBackground, setCustomBackground] = useState<string | null>(
    loadCustomBackground
  );
  const [customBgDim, setCustomBgDim] = useState<number>(loadCustomBackgroundDim);
  const [studyNotesCount, setStudyNotesCount] = useState<number>(
    () => loadStudyNotes().length
  );
  const [bgImageFailed, setBgImageFailed] = useState(false);

  const theme: ThemeMode = isDarkColorTheme(colorTheme) ? 'dark' : 'light';

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-color-theme', colorTheme);
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(COLOR_THEME_STORAGE_KEY, colorTheme);
      localStorage.setItem('s-entrance-quiz-theme', theme);
    } catch {
      // ignore storage failure
    }
  }, [colorTheme, theme]);

  const handleToggleTheme = () => {
    setColorTheme((prev) => (isDarkColorTheme(prev) ? 'white-red' : 'black-red'));
  };

  // Screen navigation
  const [screen, setScreen] = useState<AppScreen>('dashboard');
  const [quizOrigin, setQuizOrigin] = useState<AppScreen>('dashboard');
  const [examBankInitialSubject, setExamBankInitialSubject] =
    useState<EsslceSubject>('History');

  // Exam Bank & Progress
  const [customBank, setCustomBank] = useState<BankedExamQuestion[]>(loadCustomExamBank);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(loadDismissedBankIds);
  const [roundProgress, setRoundProgress] =
    useState<Record<string, RoundProgressRecord>>(loadRoundProgress);
  const [englishSatProgress, setEnglishSatProgress] = useState<
    Record<string, EnglishSatProgressRecord>
  >(loadEnglishSatProgress);

  const combinedExamBank = useMemo(() => {
    const visibleBuiltin = BUILTIN_EXAM_BANK.filter(
      (q) => !dismissedIds.has(q.bankId)
    );
    return [...customBank, ...visibleBuiltin];
  }, [customBank, dismissedIds]);

  const englishSatCompletedCount = useMemo(
    () => Object.keys(englishSatProgress).length,
    [englishSatProgress]
  );

  // Flashcards & History
  const [flashcards, setFlashcards] = useState<Flashcard[]>(loadFlashcards);
  const [history, setHistory] = useState<QuizHistoryEntry[]>(loadQuizHistory);

  useEffect(() => {
    saveFlashcards(flashcards);
  }, [flashcards]);

  useEffect(() => {
    saveQuizHistory(history);
  }, [history]);

  useEffect(() => {
    saveCustomExamBank(customBank);
  }, [customBank]);

  useEffect(() => {
    saveDismissedBankIds(dismissedIds);
  }, [dismissedIds]);

  useEffect(() => {
    saveRoundProgress(roundProgress);
  }, [roundProgress]);

  useEffect(() => {
    saveEnglishSatProgress(englishSatProgress);
  }, [englishSatProgress]);

  // 2019 E.C. Predictor State (Built-in offline 40/unit + custom saved extras)
  const [predicted2019Questions, setPredicted2019Questions] = useState<
    PredictedExamQuestion[]
  >(loadPredicted2019Questions);
  const [dismissedPredictedIds, setDismissedPredictedIds] = useState<Set<string>>(
    loadDismissedPredictedIds
  );

  useEffect(() => {
    savePredicted2019Questions(predicted2019Questions);
  }, [predicted2019Questions]);

  useEffect(() => {
    saveDismissedPredictedIds(dismissedPredictedIds);
  }, [dismissedPredictedIds]);

  const combinedPredicted2019 = useMemo(() => {
    const visibleBuiltin = BUILTIN_PREDICTED_2019.filter(
      (q) => !dismissedPredictedIds.has(q.predictId)
    );
    return [...predicted2019Questions, ...visibleBuiltin];
  }, [predicted2019Questions, dismissedPredictedIds]);

  // Motivation & Daily Study Tasks
  const scheduler = useMotivationScheduler();

  // Persistent Multi-Session AI Chat State (auto-restores exact last active session)
  const initialAiChatState = useMemo(() => loadAiChatState(), []);
  const [aiSessions, setAiSessions] = useState<AiChatSession[]>(
    initialAiChatState.sessions
  );
  const [activeAiSessionId, setActiveAiSessionId] = useState<string>(
    initialAiChatState.activeSessionId
  );
  const [pendingAiPrompt, setPendingAiPrompt] = useState<string | null>(null);

  useEffect(() => {
    saveAiChatSessions(aiSessions);
  }, [aiSessions]);

  useEffect(() => {
    saveActiveAiChatSessionId(activeAiSessionId);
  }, [activeAiSessionId]);

  const handleUpdateAiSessionMessages = useCallback(
    (
      sessionId: string,
      updater: (prev: AiChatMessage[]) => AiChatMessage[]
    ) => {
      setAiSessions((prev) =>
        prev.map((sess) => {
          if (sess.id !== sessionId) return sess;
          const nextMessages = updater(sess.messages);
          return {
            ...sess,
            messages: nextMessages,
            title: deriveChatTitle(nextMessages),
            updatedAt: Date.now(),
          };
        })
      );
    },
    []
  );

  const handleUpdateAiSessionSettings = useCallback(
    (
      sessionId: string,
      patch: {
        focusSubject?: SocialScienceFocusSubject;
        focusMode?: SocialScienceChatMode;
      }
    ) => {
      setAiSessions((prev) =>
        prev.map((sess) =>
          sess.id === sessionId
            ? {
                ...sess,
                focusSubject: patch.focusSubject ?? sess.focusSubject,
                focusMode: patch.focusMode ?? sess.focusMode,
              }
            : sess
        )
      );
    },
    []
  );

  const handleCreateNewAiChat = useCallback(() => {
    const current = aiSessions.find((s) => s.id === activeAiSessionId);
    if (current && current.messages.length === 0) {
      return;
    }
    const nextSession = createEmptyChatSession({
      focusSubject: current?.focusSubject,
      focusMode: current?.focusMode,
    });
    setAiSessions((prev) => [nextSession, ...prev]);
    setActiveAiSessionId(nextSession.id);
  }, [aiSessions, activeAiSessionId]);

  const handleSelectAiSession = useCallback((sessionId: string) => {
    setActiveAiSessionId(sessionId);
  }, []);

  const handleDeleteAiSession = useCallback(
    (sessionId: string) => {
      const remaining = aiSessions.filter((s) => s.id !== sessionId);
      if (remaining.length === 0) {
        const fresh = createEmptyChatSession();
        setAiSessions([fresh]);
        setActiveAiSessionId(fresh.id);
        return;
      }
      setAiSessions(remaining);
      if (activeAiSessionId === sessionId) {
        const sorted = [...remaining].sort(
          (a, b) => b.updatedAt - a.updatedAt
        );
        setActiveAiSessionId(sorted[0].id);
      }
    },
    [aiSessions, activeAiSessionId]
  );

  // Quick PDF Setup State
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [topic, setTopic] = useState('');
  const [questionCount, setQuestionCount] = useState(5);
  const [customQuestion, setCustomQuestion] = useState('');
  const [activeAction, setActiveAction] = useState<'quiz' | 'notes' | 'ask' | null>(null);
  const [setupError, setSetupError] = useState<string | null>(null);

  const [shortNotes, setShortNotes] = useState<ShortNotesResult | null>(null);
  const [askResult, setAskResult] = useState<CustomQuestionResult | null>(null);
  const [askError, setAskError] = useState<string | null>(null);

  // Active Quiz Session State
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [quizTitle, setQuizTitle] = useState('');
  const [quizFileLabel, setQuizFileLabel] = useState('');
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizAnswerMode, setQuizAnswerMode] = useState<AnswerRevealMode>('instant');
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, OptionKey>>({});
  const [flaggedQuestionIds, setFlaggedQuestionIds] = useState<number[]>([]);
  const [isStreamingQuiz, setIsStreamingQuiz] = useState(false);
  const [quizMeta, setQuizMeta] = useState<QuizSessionMeta>({ kind: 'custom' });
  const [activeSessionKey, setActiveSessionKey] = useState<string>('');
  const [inProgressSessions, setInProgressSessions] = useState<
    Record<string, SavedQuizProgress>
  >(loadInProgressSessions);
  const [lastActiveSession, setLastActiveSession] =
    useState<LastActiveQuizSnapshot | null>(loadLastActiveSession);
  const [accumulatedElapsedSeconds, setAccumulatedElapsedSeconds] = useState(0);

  // Timer state for timed mock exams
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [initialDurationSeconds, setInitialDurationSeconds] = useState<number | null>(null);
  const quizStartTimeRef = useRef<number | null>(null);
  const [timeSpentSeconds, setTimeSpentSeconds] = useState<number | null>(null);

  useEffect(() => {
    saveInProgressSessions(inProgressSessions);
  }, [inProgressSessions]);

  const clearSavedSession = useCallback((sessionKey: string) => {
    if (!sessionKey) return;
    setInProgressSessions((prev) => {
      if (!prev[sessionKey]) return prev;
      const next = { ...prev };
      delete next[sessionKey];
      return next;
    });
    setLastActiveSession((prev) => {
      if (prev?.sessionKey === sessionKey) {
        saveLastActiveSession(null);
        return null;
      }
      return prev;
    });
  }, []);

  const clearAllSavedSessions = useCallback(() => {
    setInProgressSessions({});
    setLastActiveSession(null);
    saveLastActiveSession(null);
  }, []);

  const dismissLastSessionBanner = useCallback(() => {
    setLastActiveSession((prev) => {
      if (prev?.sessionKey) {
        setInProgressSessions((sessions) => {
          if (!sessions[prev.sessionKey]) return sessions;
          const next = { ...sessions };
          delete next[prev.sessionKey];
          return next;
        });
      }
      saveLastActiveSession(null);
      return null;
    });
  }, []);

  const finalizeQuizSession = useCallback(
    (
      finalQuestions: QuizQuestion[],
      finalSelected: Record<number, OptionKey>,
      title: string,
      fileLabel: string,
      meta: QuizSessionMeta,
      startTimeMs: number | null
    ) => {
      const records: QuizAnswerRecord[] = finalQuestions.map((q) => {
        const chosen = finalSelected[q.id];
        if (!chosen) {
          return {
            questionId: q.id,
            selectedOption: 'A',
            isCorrect: false,
          };
        }
        return {
          questionId: q.id,
          selectedOption: chosen,
          isCorrect: isAnswerCorrect(q, chosen),
        };
      });

      const answeredRecords: QuizAnswerRecord[] = finalQuestions
        .filter((q) => Boolean(finalSelected[q.id]))
        .map((q) => {
          const chosen = finalSelected[q.id];
          return {
            questionId: q.id,
            selectedOption: chosen,
            isCorrect: isAnswerCorrect(q, chosen),
          };
        });

      const correctCount = answeredRecords.filter((r) => r.isCorrect).length;
      const total = finalQuestions.length;

      if (startTimeMs !== null) {
        const sessionSecs = Math.max(1, Math.round((Date.now() - startTimeMs) / 1000));
        setTimeSpentSeconds(accumulatedElapsedSeconds + sessionSecs);
      } else {
        setTimeSpentSeconds(accumulatedElapsedSeconds > 0 ? accumulatedElapsedSeconds : null);
      }

      // Save History
      if (total > 0) {
        const entry: QuizHistoryEntry = {
          id: `hist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          createdAt: Date.now(),
          topic: title,
          fileNames: [fileLabel],
          score: correctCount,
          total,
          questions: finalQuestions,
          answers: records,
        };
        setHistory((prev) => [entry, ...prev].slice(0, 50));
      }

      // Save Round Progress
      if (meta.kind === 'round' && total > 0) {
        const key = makeRoundProgressKey(meta.subject, meta.examYear, meta.examRound);
        setRoundProgress((prev) => {
          const existing = prev[key];
          return {
            ...prev,
            [key]: {
              key,
              subject: meta.subject,
              examYear: meta.examYear,
              examRound: meta.examRound,
              bestScore: Math.max(existing?.bestScore ?? 0, correctCount),
              lastScore: correctCount,
              total,
              completedAt: Date.now(),
            },
          };
        });
      }

      // Save English & SAT Progress
      if (meta.kind === 'english-sat' && total > 0) {
        setEnglishSatProgress((prev) => {
          const existing = prev[meta.key];
          return {
            ...prev,
            [meta.key]: {
              key: meta.key,
              subject: meta.subject,
              examYear: meta.examYear,
              category: meta.category,
              bestScore: Math.max(existing?.bestScore ?? 0, correctCount),
              lastScore: correctCount,
              total,
              completedAt: Date.now(),
            },
          };
        });
      }

      clearSavedSession(activeSessionKey);
      setRemainingSeconds(null);
      setScreen('summary');
    },
    [accumulatedElapsedSeconds, activeSessionKey, clearSavedSession]
  );

  // Countdown tick for timed exams
  useEffect(() => {
    if (screen !== 'quiz' || remainingSeconds === null) return;
    if (remainingSeconds <= 0) {
      finalizeQuizSession(
        quizQuestions,
        selectedAnswers,
        quizTitle,
        quizFileLabel,
        quizMeta,
        quizStartTimeRef.current
      );
      return;
    }
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => (prev !== null ? Math.max(0, prev - 1) : null));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [
    finalizeQuizSession,
    quizFileLabel,
    quizMeta,
    quizQuestions,
    quizTitle,
    remainingSeconds,
    screen,
    selectedAnswers,
  ]);

  // Flashcard helpers
  const isQuestionSaved = useCallback(
    (q: QuizQuestion) => isQuestionInFlashcards(flashcards, q.question),
    [flashcards]
  );

  const handleToggleSaveFlashcard = useCallback(
    (q: QuizQuestion) => {
      const key = normalizeCardQuestionKey(q.question);
      setFlashcards((prev) => {
        const exists = prev.some(
          (c) => normalizeCardQuestionKey(c.question) === key
        );
        if (exists) {
          return prev.filter(
            (c) => normalizeCardQuestionKey(c.question) !== key
          );
        }
        return [createFlashcardFromQuestion(q, quizTitle || 'Saved Quiz'), ...prev];
      });
    },
    [quizTitle]
  );

  const handleSaveMissedToFlashcards = useCallback(
    (missedQuestions: QuizQuestion[]): number => {
      const existingKeys = new Set(
        flashcards.map((c) => normalizeCardQuestionKey(c.question))
      );
      const additions: Flashcard[] = [];
      for (const q of missedQuestions) {
        const key = normalizeCardQuestionKey(q.question);
        if (!existingKeys.has(key)) {
          existingKeys.add(key);
          additions.push(createFlashcardFromQuestion(q, quizTitle || 'Missed Review'));
        }
      }
      if (additions.length > 0) {
        setFlashcards((prev) => {
          const prevKeys = new Set(prev.map((c) => normalizeCardQuestionKey(c.question)));
          const safeNew = additions.filter(
            (a) => !prevKeys.has(normalizeCardQuestionKey(a.question))
          );
          return safeNew.length > 0 ? [...safeNew, ...prev] : prev;
        });
      }
      return additions.length;
    },
    [flashcards, quizTitle]
  );

  const handleAddCustomFlashcard = useCallback(
    (input: {
      question: string;
      answer: string;
      explanation?: string;
      topic: string;
      category?: FlashcardCategory;
      sourceLabel?: string;
    }) => {
      const resolvedCategory: FlashcardCategory = input.category ?? 'manual';
      const card: Flashcard = {
        id: `card_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        question: input.question.trim(),
        answer: input.answer.trim(),
        explanation: input.explanation?.trim() || undefined,
        topic: input.topic.trim() || 'Study Note',
        category: resolvedCategory,
        sourceLabel:
          input.sourceLabel ||
          (resolvedCategory === 'ai'
            ? 'Ask AI Response'
            : resolvedCategory === 'question'
              ? 'Exam Question'
              : 'Added Manually'),
        mastered: false,
        createdAt: Date.now(),
      };
      setFlashcards((prev) => [card, ...prev]);
    },
    []
  );

  // Exam Bank handlers
  const hasDismissedForSubject = useCallback(
    (subject: EsslceSubject) =>
      BUILTIN_EXAM_BANK.some(
        (q) => q.subject === subject && dismissedIds.has(q.bankId)
      ),
    [dismissedIds]
  );

  const handleRestoreBuiltinSubject = useCallback((subject: EsslceSubject) => {
    setDismissedIds((prev) =>
      filterDismissedBuiltinForSubject(prev, BUILTIN_EXAM_BANK, subject)
    );
  }, []);

  const handleMergeExamQuestions = useCallback((incoming: BankedExamQuestion[]) => {
    let added = 0;
    setCustomBank((prev) => {
      const result = mergeIntoExamBank(prev, incoming);
      added = result.addedCount;
      return result.merged;
    });
    return added;
  }, []);

  const handleDeleteBankQuestion = useCallback((bankId: string) => {
    if (isBuiltinBankQuestion(bankId)) {
      setDismissedIds((prev) => {
        const next = new Set(prev);
        next.add(bankId);
        return next;
      });
    } else {
      setCustomBank((prev) => prev.filter((q) => q.bankId !== bankId));
    }
  }, []);

  const handleClearSubjectBank = useCallback((subject: EsslceSubject) => {
    setCustomBank((prev) => prev.filter((q) => q.subject !== subject));
    setDismissedIds((prev) => {
      const next = new Set(prev);
      for (const q of BUILTIN_EXAM_BANK) {
        if (q.subject === subject) {
          next.add(q.bankId);
        }
      }
      return next;
    });
  }, []);

  const handleDeletePredictedQuestion = useCallback((predictId: string) => {
    if (isBuiltinPredictedQuestion(predictId)) {
      setDismissedPredictedIds((prev) => {
        const next = new Set(prev);
        next.add(predictId);
        return next;
      });
    } else {
      setPredicted2019Questions((prev) =>
        prev.filter((q) => q.predictId !== predictId)
      );
    }
  }, []);

  const handleClearUnitPredicted = useCallback(
    (subject: EsslceSubject, grade: number, unitNumber: number) => {
      setPredicted2019Questions((prev) =>
        prev.filter(
          (q) =>
            !(
              q.subject === subject &&
              q.grade === grade &&
              q.unitNumber === unitNumber
            )
        )
      );
      setDismissedPredictedIds((prev) => {
        const next = new Set(prev);
        for (const q of BUILTIN_PREDICTED_2019) {
          if (
            q.subject === subject &&
            q.grade === grade &&
            q.unitNumber === unitNumber
          ) {
            next.add(q.predictId);
          }
        }
        return next;
      });
    },
    []
  );

  const handleRestoreUnitPredicted = useCallback(
    (subject: EsslceSubject, grade: 9 | 10 | 11 | 12, unitNumber: number) => {
      const unitCount = BUILTIN_PREDICTED_2019.filter(
        (q) =>
          q.subject === subject &&
          q.grade === grade &&
          q.unitNumber === unitNumber
      ).length;
      setDismissedPredictedIds((prev) =>
        filterDismissedPredictedForUnit(
          prev,
          BUILTIN_PREDICTED_2019,
          subject,
          grade,
          unitNumber
        )
      );
      return unitCount;
    },
    []
  );

  // Launch Quiz from various sources (automatically resumes where student stopped unless forceRestart=true)
  const startQuizSession = (params: {
    sessionKey?: string;
    forceRestart?: boolean;
    title: string;
    fileLabel: string;
    questions: QuizQuestion[];
    answerMode: AnswerRevealMode;
    durationSeconds?: number | null;
    origin: AppScreen;
    meta: QuizSessionMeta;
  }) => {
    const resolvedKey =
      params.sessionKey || makeCustomSessionKey(params.origin, params.title);
    const saved = !params.forceRestart ? inProgressSessions[resolvedKey] : undefined;

    if (params.forceRestart) {
      clearSavedSession(resolvedKey);
    }

    const dur = params.durationSeconds ?? null;

    if (saved && params.questions.length > 0) {
      const resumeIdx = resolveResumeIndex(params.questions, saved);
      setQuizOrigin(params.origin);
      setQuizTitle(params.title);
      setQuizFileLabel(params.fileLabel);
      setQuizQuestions(params.questions);
      setQuizIndex(resumeIdx);
      setSelectedAnswers(saved.selectedAnswers ?? {});
      setFlaggedQuestionIds(saved.flaggedQuestionIds ?? []);
      setQuizAnswerMode(params.answerMode);
      setIsStreamingQuiz(false);
      setQuizMeta(params.meta);
      setActiveSessionKey(resolvedKey);
      setRemainingSeconds(
        dur !== null
          ? saved.remainingSeconds !== null && saved.remainingSeconds > 0
            ? saved.remainingSeconds
            : dur
          : null
      );
      setInitialDurationSeconds(dur);
      setAccumulatedElapsedSeconds(saved.elapsedSeconds ?? 0);
      quizStartTimeRef.current = Date.now();
      setTimeSpentSeconds(null);
      setScreen('quiz');
      return;
    }

    setQuizOrigin(params.origin);
    setQuizTitle(params.title);
    setQuizFileLabel(params.fileLabel);
    setQuizQuestions(params.questions);
    setQuizIndex(0);
    setSelectedAnswers({});
    setFlaggedQuestionIds([]);
    setQuizAnswerMode(params.answerMode);
    setIsStreamingQuiz(false);
    setQuizMeta(params.meta);
    setActiveSessionKey(resolvedKey);
    setRemainingSeconds(dur);
    setInitialDurationSeconds(dur);
    setAccumulatedElapsedSeconds(0);
    quizStartTimeRef.current = Date.now();
    setTimeSpentSeconds(null);
    setScreen('quiz');
  };

  const handleResumeLastSession = () => {
    if (!lastActiveSession || lastActiveSession.questions.length === 0) return;
    const latest = inProgressSessions[lastActiveSession.sessionKey] ?? lastActiveSession;
    const resumeIdx = resolveResumeIndex(lastActiveSession.questions, latest);
    const dur = latest.initialDurationSeconds ?? null;
    setQuizOrigin(lastActiveSession.origin || 'dashboard');
    setQuizTitle(lastActiveSession.title);
    setQuizFileLabel(lastActiveSession.fileLabel);
    setQuizQuestions(lastActiveSession.questions);
    setQuizIndex(resumeIdx);
    setSelectedAnswers(latest.selectedAnswers ?? {});
    setFlaggedQuestionIds(latest.flaggedQuestionIds ?? []);
    setQuizAnswerMode(lastActiveSession.answerMode);
    setIsStreamingQuiz(false);
    setQuizMeta(lastActiveSession.meta);
    setActiveSessionKey(lastActiveSession.sessionKey);
    setRemainingSeconds(
      dur !== null
        ? latest.remainingSeconds !== null && latest.remainingSeconds > 0
          ? latest.remainingSeconds
          : dur
        : null
    );
    setInitialDurationSeconds(dur);
    setAccumulatedElapsedSeconds(latest.elapsedSeconds ?? 0);
    quizStartTimeRef.current = Date.now();
    setTimeSpentSeconds(null);
    setScreen('quiz');
  };

  const resumeSavedSessionByKey = (sessionKey: string) => {
    if (lastActiveSession?.sessionKey === sessionKey) {
      handleResumeLastSession();
      return;
    }
    const saved = inProgressSessions[sessionKey];
    if (!saved) return;

    const sortBank = (list: BankedExamQuestion[]) =>
      [...list].sort((a, b) => {
        const rDiff = getRoundSortOrder(a.examRound) - getRoundSortOrder(b.examRound);
        if (rDiff !== 0) return rDiff;
        const qA = Number.parseInt(a.source.originalQuestionNumber, 10) || 9999;
        const qB = Number.parseInt(b.source.originalQuestionNumber, 10) || 9999;
        return qA - qB;
      });

    let matchedQuestions: QuizQuestion[] = [];
    if (sessionKey.startsWith('unit::')) {
      const parts = sessionKey.split('::');
      const subj = parts[1] as EsslceSubject;
      const gNum = Number(parts[2]?.replace('g', ''));
      const uNum = Number(parts[3]?.replace('u', ''));
      const yrF = parts[4] as EsslceYear | 'All';
      matchedQuestions = sortBank(
        combinedExamBank.filter(
          (q) =>
            q.subject === subj &&
            q.grade === gNum &&
            q.unitNumber === uNum &&
            (yrF === 'All' || q.examYear === yrF)
        )
      );
    } else if (sessionKey.startsWith('grade::')) {
      const parts = sessionKey.split('::');
      const subj = parts[1] as EsslceSubject;
      const gNum = Number(parts[2]?.replace('g', ''));
      const yrF = parts[3] as EsslceYear | 'All';
      matchedQuestions = sortBank(
        combinedExamBank.filter(
          (q) =>
            q.subject === subj &&
            q.grade === gNum &&
            (yrF === 'All' || q.examYear === yrF)
        )
      );
    } else if (sessionKey.startsWith('round::')) {
      const parts = sessionKey.split('::');
      const subj = parts[2] as EsslceSubject;
      const yr = parts[3] as EsslceYear;
      const round = parts[4] as EsslceRound;
      matchedQuestions = sortBank(
        combinedExamBank.filter(
          (q) =>
            q.subject === subj &&
            q.examYear === yr &&
            (round === 'All Questions' || q.examRound === round)
        )
      );
    } else if (sessionKey.startsWith('pred2019-unit::')) {
      const parts = sessionKey.split('::');
      const subj = parts[1] as EsslceSubject;
      const gNum = Number(parts[2]?.replace('g', ''));
      const uNum = Number(parts[3]?.replace('u', ''));
      matchedQuestions = combinedPredicted2019.filter(
        (q) => q.subject === subj && q.grade === gNum && q.unitNumber === uNum
      );
    } else if (sessionKey.startsWith('pred2019-grade::')) {
      const parts = sessionKey.split('::');
      const subj = parts[1] as EsslceSubject;
      const gNum = Number(parts[2]?.replace('g', ''));
      matchedQuestions = combinedPredicted2019.filter(
        (q) => q.subject === subj && q.grade === gNum
      );
    } else if (sessionKey.startsWith('engsat::') && saved.meta.kind === 'english-sat') {
      const meta = saved.meta;
      matchedQuestions = ENGLISH_SAT_QUESTIONS.filter(
        (q) =>
          q.subject === meta.subject &&
          (meta.examYear === 'All Years' || q.examYear === meta.examYear) &&
          (meta.category === 'Full Exam Paper' ||
            meta.category.startsWith('Combined') ||
            q.examCategory === meta.category)
      );
    }

    if (matchedQuestions.length === 0) return;

    startQuizSession({
      sessionKey: saved.sessionKey,
      title: saved.title,
      fileLabel: saved.fileLabel,
      questions: matchedQuestions,
      answerMode: saved.answerMode,
      durationSeconds: saved.initialDurationSeconds,
      origin: saved.origin,
      meta: saved.meta,
    });
  };

  // PDF Quick Quiz / Short Notes / Ask PDF handlers
  const handleSelectPdfFile = (file: File | null) => {
    setPdfFile(file);
    setSetupError(null);
    if (file) {
      preloadPdfText(file);
    }
  };

  const handleGeneratePdfQuiz = async () => {
    if (!pdfFile) return;
    setSetupError(null);
    setActiveAction('quiz');
    setQuizOrigin('home');
    setQuizTitle(topic.trim() || pdfFile.name);
    setQuizFileLabel(pdfFile.name);
    setQuizQuestions([]);
    setQuizIndex(0);
    setSelectedAnswers({});
    setFlaggedQuestionIds([]);
    setQuizAnswerMode('instant');
    setQuizMeta({ kind: 'custom' });
    setRemainingSeconds(null);
    setInitialDurationSeconds(null);
    quizStartTimeRef.current = Date.now();
    setTimeSpentSeconds(null);
    setIsStreamingQuiz(true);

    let openedSlide = false;
    try {
      const questions = await generateQuizFromPdf({
        files: [pdfFile],
        topic: topic.trim(),
        questionCount,
        onQuestion: (q) => {
          setQuizQuestions((prev) => [...prev, q]);
          if (!openedSlide) {
            openedSlide = true;
            setScreen('quiz');
          }
        },
      });
      if (!openedSlide && questions.length > 0) {
        setQuizQuestions(questions);
        setScreen('quiz');
      }
    } catch (err) {
      setSetupError(
        err instanceof Error ? err.message : 'Unable to generate quiz from PDF.'
      );
      setScreen('home');
    } finally {
      setIsStreamingQuiz(false);
      setActiveAction(null);
    }
  };

  const handleGenerateShortNotes = async () => {
    if (!pdfFile) return;
    setSetupError(null);
    setActiveAction('notes');
    try {
      const notes = await generateShortNotesFromPdfs({
        files: [pdfFile],
        topic: topic.trim(),
      });
      setShortNotes(notes);
      setQuizOrigin('home');
      setScreen('notes');
    } catch (err) {
      setSetupError(
        err instanceof Error ? err.message : 'Unable to build short notes.'
      );
    } finally {
      setActiveAction(null);
    }
  };

  const handleAskPdfQuestion = async (overridePrompt?: string) => {
    if (!pdfFile) return;
    const promptToAsk = (overridePrompt ?? customQuestion).trim();
    if (!promptToAsk) return;

    setSetupError(null);
    setAskError(null);
    setActiveAction('ask');
    try {
      const result = await askQuestionFromPdfs({
        files: [pdfFile],
        userQuestion: promptToAsk,
      });
      setAskResult(result);
      setQuizOrigin('home');
      setScreen('ask');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to answer question from PDF.';
      if (screen === 'ask') {
        setAskError(msg);
      } else {
        setSetupError(msg);
      }
    } finally {
      setActiveAction(null);
    }
  };

  // Derived active quiz stats
  const currentQuestion = quizQuestions[quizIndex];
  const currentSelectedOption = currentQuestion
    ? (selectedAnswers[currentQuestion.id] ?? null)
    : null;
  const instantScore = useMemo(
    () =>
      quizQuestions.reduce((acc, q) => {
        const chosen = selectedAnswers[q.id];
        if (!chosen) return acc;
        return acc + (isAnswerCorrect(q, chosen) ? 1 : 0);
      }, 0),
    [quizQuestions, selectedAnswers]
  );
  const answeredCount = useMemo(
    () =>
      quizQuestions.filter((q) => Boolean(selectedAnswers[q.id])).length,
    [quizQuestions, selectedAnswers]
  );

  const summaryAnswers: QuizAnswerRecord[] = useMemo(
    () =>
      quizQuestions
        .filter((q) => Boolean(selectedAnswers[q.id]))
        .map((q) => {
          const chosen = selectedAnswers[q.id];
          return {
            questionId: q.id,
            selectedOption: chosen,
            isCorrect: isAnswerCorrect(q, chosen),
          };
        }),
    [quizQuestions, selectedAnswers]
  );

  // Live ref for saving exam memory reliably when navigating away, closing, or backgrounding the APK
  const liveQuizRef = useRef({
    screen,
    activeSessionKey,
    quizQuestions,
    quizIndex,
    selectedAnswers,
    flaggedQuestionIds,
    answeredCount,
    quizTitle,
    quizFileLabel,
    quizOrigin,
    quizAnswerMode,
    remainingSeconds,
    initialDurationSeconds,
    accumulatedElapsedSeconds,
    quizMeta,
    isStreamingQuiz,
  });
  liveQuizRef.current = {
    screen,
    activeSessionKey,
    quizQuestions,
    quizIndex,
    selectedAnswers,
    flaggedQuestionIds,
    answeredCount,
    quizTitle,
    quizFileLabel,
    quizOrigin,
    quizAnswerMode,
    remainingSeconds,
    initialDurationSeconds,
    accumulatedElapsedSeconds,
    quizMeta,
    isStreamingQuiz,
  };

  const persistLiveQuizProgress = useCallback(() => {
    const s = liveQuizRef.current;
    if (
      s.screen !== 'quiz' ||
      !s.activeSessionKey ||
      s.quizQuestions.length === 0 ||
      s.isStreamingQuiz
    ) {
      return;
    }
    if (s.quizIndex === 0 && s.answeredCount === 0 && s.flaggedQuestionIds.length === 0) {
      return;
    }
    const currentQ = s.quizQuestions[s.quizIndex];
    const elapsedNow =
      quizStartTimeRef.current !== null
        ? s.accumulatedElapsedSeconds +
          Math.max(0, Math.round((Date.now() - quizStartTimeRef.current) / 1000))
        : s.accumulatedElapsedSeconds;

    const progressRecord: SavedQuizProgress = {
      sessionKey: s.activeSessionKey,
      title: s.quizTitle,
      fileLabel: s.quizFileLabel,
      origin: s.quizOrigin,
      answerMode: s.quizAnswerMode,
      currentIndex: s.quizIndex,
      lastQuestionId: currentQ?.id,
      lastBankId: currentQ ? getQuestionStableKey(currentQ) : undefined,
      total: s.quizQuestions.length,
      answeredCount: s.answeredCount,
      selectedAnswers: s.selectedAnswers,
      flaggedQuestionIds: s.flaggedQuestionIds,
      remainingSeconds: s.remainingSeconds,
      initialDurationSeconds: s.initialDurationSeconds,
      elapsedSeconds: elapsedNow,
      updatedAt: Date.now(),
      meta: s.quizMeta,
    };

    const syncedSessions = persistSingleInProgressSessionSync(progressRecord);
    setInProgressSessions(syncedSessions);
    const fullSnapshot: LastActiveQuizSnapshot = {
      ...progressRecord,
      questions: s.quizQuestions,
    };
    setLastActiveSession(fullSnapshot);
    saveLastActiveSession(fullSnapshot);
  }, []);

  useEffect(() => {
    if (screen !== 'quiz' || isStreamingQuiz || !activeSessionKey || quizQuestions.length === 0) {
      return;
    }
    if (quizIndex > 0 || answeredCount > 0 || flaggedQuestionIds.length > 0) {
      persistLiveQuizProgress();
    }
  }, [
    screen,
    isStreamingQuiz,
    activeSessionKey,
    quizQuestions.length,
    quizIndex,
    answeredCount,
    flaggedQuestionIds.length,
    persistLiveQuizProgress,
  ]);

  useEffect(() => {
    const handleVisibilityOrHide = () => {
      if (document.visibilityState === 'hidden') {
        persistLiveQuizProgress();
      }
    };
    const handleFlushProgress = () => {
      persistLiveQuizProgress();
    };
    document.addEventListener('visibilitychange', handleVisibilityOrHide);
    window.addEventListener('pagehide', handleFlushProgress);
    window.addEventListener('beforeunload', handleFlushProgress);
    window.addEventListener('blur', handleFlushProgress);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityOrHide);
      window.removeEventListener('pagehide', handleFlushProgress);
      window.removeEventListener('beforeunload', handleFlushProgress);
      window.removeEventListener('blur', handleFlushProgress);
    };
  }, [persistLiveQuizProgress]);

  useEffect(() => {
    return registerAndroidBackHandler(() => {
      if (showBackgroundModal) {
        setShowBackgroundModal(false);
        return true;
      }
      if (showColorModal) {
        setShowColorModal(false);
        return true;
      }
      if (
        screen === 'quiz' ||
        screen === 'summary' ||
        screen === 'notes' ||
        screen === 'ask'
      ) {
        persistLiveQuizProgress();
        setScreen(quizOrigin);
        return true;
      }
      if (screen !== 'dashboard') {
        persistLiveQuizProgress();
        setScreen('dashboard');
        return true;
      }
      return false;
    });
  }, [
    showBackgroundModal,
    showColorModal,
    screen,
    quizOrigin,
    persistLiveQuizProgress,
  ]);

  const isLockedChatLayout = screen === 'ai-chat';

  return (
    <div
      className={`relative flex flex-col bg-ui-canvas text-ui-text transition-colors ${
        isLockedChatLayout ? 'h-dvh overflow-hidden' : 'min-h-screen'
      }`}
    >
      {/* Enhanced / Custom Uploaded Application Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
      >
        {customBackground ? (
          <>
            <img
              src={customBackground}
              alt=""
              className="h-full w-full object-cover object-[50%_20%]"
            />
            <div
              className="absolute inset-0 bg-[#0d1118]"
              style={{ opacity: customBgDim / 100 }}
            />
          </>
        ) : (
          <>
            {!bgImageFailed ? (
              <img
                src={enhancedBgImage}
                alt=""
                referrerPolicy="no-referrer"
                onError={() => setBgImageFailed(true)}
                className="h-full w-full object-cover object-[50%_18%]"
              />
            ) : null}
            <div className="absolute inset-0 bg-ui-scrim" />
          </>
        )}
      </div>

      <div
        className={`relative z-10 flex flex-col ${
          isLockedChatLayout ? 'min-h-0 flex-1 overflow-hidden' : 'min-h-screen'
        }`}
      >
        <TopNav
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onOpenColorPicker={() => setShowColorModal(true)}
        screen={screen}
        onOpenDashboard={() => {
          persistLiveQuizProgress();
          setScreen('dashboard');
        }}
        onBackOrigin={() => {
          persistLiveQuizProgress();
          setScreen(quizOrigin);
        }}
      />

      {scheduler.activeBannerMessage ? (
        <div
          role="status"
          className="mx-auto mt-3 flex w-full max-w-3xl items-center justify-between gap-3 rounded-xl border border-ui-accent bg-ui-accent-soft px-4 py-2.5 text-sm text-ui-text"
        >
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 shrink-0 text-ui-accent-text" />
            <span>{scheduler.activeBannerMessage}</span>
          </div>
          <button
            type="button"
            onClick={scheduler.dismissBanner}
            aria-label="Dismiss reminder banner"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ui-muted hover:bg-ui-card hover:text-ui-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      <main
        className={`flex flex-1 flex-col ${
          isLockedChatLayout
            ? 'min-h-0 overflow-hidden'
            : screen === 'study-notes'
              ? ''
              : 'pb-20'
        }`}
      >
        {screen === 'dashboard' ? (
          <DashboardView
            examBankCount={combinedExamBank.length}
            predicted2019Count={combinedPredicted2019.length}
            flashcardCount={flashcards.length}
            historyCount={history.length}
            englishSatTotalCount={ENGLISH_SAT_QUESTIONS.length}
            englishSatCompletedCount={englishSatCompletedCount}
            studyNotesCount={studyNotesCount}
            hasCustomBackground={Boolean(customBackground)}
            lastActiveSession={lastActiveSession}
            onResumeLastSession={handleResumeLastSession}
            onDismissLastSession={dismissLastSessionBanner}
            onOpenExamBank={() => {
              setExamBankInitialSubject('History');
              setScreen('exam-bank');
            }}
            onOpenAutoExam={() => setScreen('full-pdf')}
            onOpenQuickQuiz={() => setScreen('home')}
            onOpenAiChat={() => setScreen('ai-chat')}
            onOpenPredictor2019={() => setScreen('predictor-2019')}
            onOpenFlashcards={() => setScreen('flashcards')}
            onOpenEnglishSat={() => setScreen('english-sat')}
            onOpenHistory={() => setScreen('history')}
            onOpenStudyNotes={() => setScreen('study-notes')}
            onOpenBackgroundUpload={() => setShowBackgroundModal(true)}
          />
        ) : null}

        {screen === 'study-notes' ? (
          <StudyNotesCompanionView
            onOpenAiChat={() => setScreen('ai-chat')}
            onNotesCountChange={setStudyNotesCount}
          />
        ) : null}

        {screen === 'home' ? (
          <HomeSetup
            pdfFile={pdfFile}
            onSelectFile={handleSelectPdfFile}
            topic={topic}
            onTopicChange={setTopic}
            questionCount={questionCount}
            onQuestionCountChange={setQuestionCount}
            customQuestion={customQuestion}
            onCustomQuestionChange={setCustomQuestion}
            activeAction={activeAction}
            errorMessage={setupError}
            onGenerateQuiz={() => void handleGeneratePdfQuiz()}
            onGenerateShortNotes={() => void handleGenerateShortNotes()}
            onAskCustomQuestion={() => void handleAskPdfQuestion()}
          />
        ) : null}

        {screen === 'exam-bank' ? (
          <ExamBankView
            bank={combinedExamBank}
            initialSubject={examBankInitialSubject}
            roundProgress={roundProgress}
            inProgressSessions={inProgressSessions}
            hasDismissedForSubject={hasDismissedForSubject}
            onRestoreBuiltinSubject={handleRestoreBuiltinSubject}
            onMergeQuestions={handleMergeExamQuestions}
            onDeleteBankQuestion={handleDeleteBankQuestion}
            onClearSubjectBank={handleClearSubjectBank}
            onLaunchUnitQuiz={(title, questions, options) => {
              startQuizSession({
                sessionKey: options?.sessionKey,
                forceRestart: options?.forceRestart,
                title,
                fileLabel: '2016–2018 ESSLCE Bank',
                questions,
                answerMode: 'instant',
                origin: 'exam-bank',
                meta: { kind: 'custom' },
              });
            }}
            onLaunchRoundQuiz={({
              title,
              questions,
              subject,
              examYear,
              examRound,
              sessionKey,
              forceRestart,
            }) => {
              startQuizSession({
                sessionKey:
                  sessionKey ??
                  makeRoundSessionKey(subject, examYear, examRound, 'instant'),
                forceRestart,
                title,
                fileLabel: `${subject} · ${examYear} ${examRound}`,
                questions,
                answerMode: 'instant',
                origin: 'exam-bank',
                meta: { kind: 'round', subject, examYear, examRound },
              });
            }}
            isQuestionSaved={isQuestionSaved}
            onToggleSaveFlashcard={handleToggleSaveFlashcard}
            onResetSavedSession={clearSavedSession}
            onBackToHome={() => setScreen('dashboard')}
          />
        ) : null}

        {screen === 'full-pdf' ? (
          <AutoFullExamView
            bank={combinedExamBank}
            roundProgress={roundProgress}
            inProgressSessions={inProgressSessions}
            onLaunchAutoExam={({
              title,
              questions,
              mode,
              durationSeconds,
              forceRestart,
              roundMeta,
            }) => {
              startQuizSession({
                sessionKey: makeRoundSessionKey(
                  roundMeta.subject,
                  roundMeta.examYear,
                  roundMeta.examRound,
                  mode
                ),
                forceRestart,
                title,
                fileLabel: `${roundMeta.subject} · ${roundMeta.examYear} ${roundMeta.examRound}`,
                questions,
                answerMode: mode,
                durationSeconds,
                origin: 'full-pdf',
                meta: {
                  kind: 'round',
                  subject: roundMeta.subject,
                  examYear: roundMeta.examYear,
                  examRound: roundMeta.examRound,
                },
              });
            }}
            onOpenClassifiedBank={(subject) => {
              setExamBankInitialSubject(subject);
              setScreen('exam-bank');
            }}
            onResetSavedSession={clearSavedSession}
            onBack={() => setScreen('dashboard')}
          />
        ) : null}

        {screen === 'english-sat' ? (
          <EnglishSatView
            questions={ENGLISH_SAT_QUESTIONS}
            progress={englishSatProgress}
            inProgressSessions={inProgressSessions}
            isQuestionSaved={isQuestionSaved}
            onToggleSaveFlashcard={handleToggleSaveFlashcard}
            onLaunchExamSet={({
              title,
              questions,
              progressMeta,
              timedSeconds,
              sessionKey,
              forceRestart,
            }) => {
              const mode: AnswerRevealMode = timedSeconds ? 'deferred' : 'instant';
              startQuizSession({
                sessionKey:
                  sessionKey ??
                  makeEnglishSatSessionKey(progressMeta.key, mode),
                forceRestart,
                title,
                fileLabel: `${progressMeta.subject} · ${progressMeta.examYear}`,
                questions,
                answerMode: mode,
                durationSeconds: timedSeconds ?? null,
                origin: 'english-sat',
                meta: {
                  kind: 'english-sat',
                  key: progressMeta.key,
                  subject: progressMeta.subject,
                  examYear: progressMeta.examYear,
                  category: progressMeta.category,
                },
              });
            }}
            onResetSavedSession={clearSavedSession}
            onBack={() => setScreen('dashboard')}
          />
        ) : null}

        {screen === 'predictor-2019' ? (
          <Predictor2019View
            archiveBank={combinedExamBank}
            predictedQuestions={combinedPredicted2019}
            inProgressSessions={inProgressSessions}
            onRestoreUnitPredicted={handleRestoreUnitPredicted}
            onDeletePredictedQuestion={handleDeletePredictedQuestion}
            onClearUnitPredicted={handleClearUnitPredicted}
            onLaunchPredictedQuiz={(title, questions, options) => {
              startQuizSession({
                sessionKey: options?.sessionKey,
                forceRestart: options?.forceRestart,
                title,
                fileLabel: '2019 E.C. ESSLCE Predictor',
                questions,
                answerMode: 'instant',
                origin: 'predictor-2019',
                meta: { kind: 'custom' },
              });
            }}
            isQuestionSaved={isQuestionSaved}
            onToggleSaveFlashcard={handleToggleSaveFlashcard}
            onResetSavedSession={clearSavedSession}
            onBack={() => setScreen('dashboard')}
          />
        ) : null}

        {screen === 'ai-chat' ? (
          <AiChatView
            sessions={aiSessions}
            activeSessionId={activeAiSessionId}
            onUpdateSessionMessages={handleUpdateAiSessionMessages}
            onUpdateSessionSettings={handleUpdateAiSessionSettings}
            onCreateNewChat={handleCreateNewAiChat}
            onSelectSession={handleSelectAiSession}
            onDeleteSession={handleDeleteAiSession}
            pendingInitialPrompt={pendingAiPrompt}
            onConsumePendingPrompt={() => setPendingAiPrompt(null)}
            onSaveToFlashcards={handleAddCustomFlashcard}
            onBack={() => setScreen('dashboard')}
          />
        ) : null}

        {screen === 'reminders' ? (
          <RemindersView
            tasks={scheduler.tasks}
            remindersEnabled={scheduler.remindersEnabled}
            reminderTimes={scheduler.reminderTimes}
            permissionState={scheduler.permissionState}
            onAddDailyTask={scheduler.addDailyTask}
            onToggleTaskCompleted={scheduler.toggleTaskCompleted}
            onToggleTaskReminder={scheduler.toggleTaskReminder}
            onUpdateTaskReminderTime={scheduler.updateTaskReminderTime}
            onDeleteDailyTask={scheduler.deleteDailyTask}
            onClearCompletedTasks={scheduler.clearCompletedTasks}
            onToggleReminders={scheduler.toggleReminders}
            onAddReminderTime={scheduler.addReminderTime}
            onUpdateReminderTime={scheduler.updateReminderTime}
            onRemoveReminderTime={scheduler.removeReminderTime}
            onTestReminder={() => void scheduler.triggerTestNotification()}
            onBackToQuiz={() => setScreen('dashboard')}
          />
        ) : null}

        {screen === 'flashcards' ? (
          <FlashcardsView
            cards={flashcards}
            onAddCard={handleAddCustomFlashcard}
            onToggleMastered={(id) =>
              setFlashcards((prev) =>
                prev.map((c) =>
                  c.id === id ? { ...c, mastered: !c.mastered } : c
                )
              )
            }
            onDeleteCard={(id) =>
              setFlashcards((prev) => prev.filter((c) => c.id !== id))
            }
            onBackToQuiz={() => setScreen('dashboard')}
          />
        ) : null}

        {screen === 'history' ? (
          <HistoryView
            entries={history}
            savedSessions={Object.values(inProgressSessions).sort(
              (a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0)
            )}
            isQuestionSaved={isQuestionSaved}
            onToggleSaveFlashcard={handleToggleSaveFlashcard}
            onRetakeEntry={(entry) => {
              startQuizSession({
                title: entry.topic,
                fileLabel: entry.fileNames[0] || 'Retake Session',
                questions: entry.questions,
                answerMode: 'instant',
                origin: 'history',
                meta: { kind: 'custom' },
              });
            }}
            onDeleteEntry={(id) =>
              setHistory((prev) => prev.filter((e) => e.id !== id))
            }
            onClearAll={() => setHistory([])}
            onResumeSavedSession={resumeSavedSessionByKey}
            onResetSavedSession={clearSavedSession}
            onResetAllSavedSessions={clearAllSavedSessions}
            onBackToQuiz={() => setScreen('dashboard')}
          />
        ) : null}

        {screen === 'quiz' ? (
          <QuizSlide
            questions={quizQuestions}
            currentIndex={quizIndex}
            selectedOption={currentSelectedOption}
            selectedAnswers={selectedAnswers}
            flaggedQuestionIds={flaggedQuestionIds}
            score={instantScore}
            answeredCount={answeredCount}
            topic={quizTitle}
            answerMode={quizAnswerMode}
            remainingSeconds={remainingSeconds}
            isStreamingMore={isStreamingQuiz}
            isSavedToFlashcards={
              currentQuestion ? isQuestionSaved(currentQuestion) : false
            }
            onToggleSaveFlashcard={handleToggleSaveFlashcard}
            onToggleFlagQuestion={(qId) =>
              setFlaggedQuestionIds((prev) =>
                prev.includes(qId)
                  ? prev.filter((id) => id !== qId)
                  : [...prev, qId]
              )
            }
            onJumpToQuestion={(idx) =>
              setQuizIndex(Math.min(Math.max(0, idx), Math.max(0, quizQuestions.length - 1)))
            }
            onSelectOption={(option) => {
              if (!currentQuestion) return;
              setSelectedAnswers((prev) => ({
                ...prev,
                [currentQuestion.id]: option,
              }));
            }}
            onPrevious={() => setQuizIndex((i) => Math.max(0, i - 1))}
            onFinishExamEarly={() =>
              finalizeQuizSession(
                quizQuestions,
                selectedAnswers,
                quizTitle,
                quizFileLabel,
                quizMeta,
                quizStartTimeRef.current
              )
            }
            onNext={() => {
              if (quizIndex < quizQuestions.length - 1) {
                setQuizIndex((i) => i + 1);
              } else {
                finalizeQuizSession(
                  quizQuestions,
                  selectedAnswers,
                  quizTitle,
                  quizFileLabel,
                  quizMeta,
                  quizStartTimeRef.current
                );
              }
            }}
          />
        ) : null}

        {screen === 'summary' ? (
          <QuizSummary
            questions={quizQuestions}
            answers={summaryAnswers}
            topic={quizTitle}
            fileName={quizFileLabel}
            timeSpentSeconds={timeSpentSeconds}
            isQuestionSaved={isQuestionSaved}
            onToggleSaveFlashcard={handleToggleSaveFlashcard}
            onSaveMissedToFlashcards={handleSaveMissedToFlashcards}
            onPracticeMissed={(missed) => {
              startQuizSession({
                title: `${quizTitle} (Missed Review)`,
                fileLabel: quizFileLabel,
                questions: missed,
                answerMode: 'instant',
                origin: quizOrigin,
                meta: { kind: 'custom' },
                forceRestart: true,
              });
            }}
            onOpenFlashcards={() => setScreen('flashcards')}
            onRestart={() => {
              clearSavedSession(activeSessionKey);
              setQuizIndex(0);
              setSelectedAnswers({});
              setFlaggedQuestionIds([]);
              setRemainingSeconds(initialDurationSeconds);
              setAccumulatedElapsedSeconds(0);
              quizStartTimeRef.current = Date.now();
              setTimeSpentSeconds(null);
              setScreen('quiz');
            }}
            onTryAnotherTopic={() => setScreen(quizOrigin)}
          />
        ) : null}

        {screen === 'notes' && shortNotes ? (
          <ShortNotesView
            notes={shortNotes}
            onSaveTermToFlashcard={handleAddCustomFlashcard}
            onBack={() => setScreen('home')}
          />
        ) : null}

        {screen === 'ask' && askResult ? (
          <AskAnswerView
            result={askResult}
            isAsking={activeAction === 'ask'}
            errorMessage={askError}
            onAskFollowUp={(prompt) => void handleAskPdfQuestion(prompt)}
            onSaveToFlashcards={handleAddCustomFlashcard}
            onBack={() => setScreen('home')}
          />
        ) : null}
      </main>

      {showColorModal ? (
        <ColorThemeModal
          activeColorTheme={colorTheme}
          onSelectColorTheme={setColorTheme}
          onClose={() => setShowColorModal(false)}
        />
      ) : null}

      {showBackgroundModal ? (
        <BackgroundUploadModal
          defaultBackgroundSrc={enhancedBgImage}
          customBackground={customBackground}
          overlayDim={customBgDim}
          onSaveBackground={(dataUrl) => {
            const ok = saveCustomBackground(dataUrl);
            if (ok) setCustomBackground(dataUrl);
            return ok;
          }}
          onChangeOverlayDim={(dim) => {
            setCustomBgDim(dim);
            saveCustomBackgroundDim(dim);
          }}
          onResetBackground={() => {
            clearCustomBackground();
            setCustomBackground(null);
          }}
          onClose={() => setShowBackgroundModal(false)}
        />
      ) : null}

        <DeveloperFeedback currentScreen={screen} />
        <UpdateChecker />
        <OfflineIndicator />
      </div>
    </div>
  );
}
