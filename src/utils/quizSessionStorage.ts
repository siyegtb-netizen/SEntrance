import type {
  AnswerRevealMode,
  AppScreen,
  BankedExamQuestion,
  EnglishSatExamQuestion,
  EsslceGrade,
  EsslceRound,
  EsslceSubject,
  EsslceYear,
  LastActiveQuizSnapshot,
  QuizQuestion,
  SavedQuizProgress,
} from '../types/quiz';

const IN_PROGRESS_SESSIONS_KEY = 's-entrance-quiz-in-progress-v1';
const LAST_ACTIVE_SESSION_KEY = 's-entrance-quiz-last-session-v1';

export function makeUnitSessionKey(
  subject: EsslceSubject,
  grade: EsslceGrade,
  unitNumber: number,
  yearFilter: EsslceYear | 'All'
): string {
  return `unit::${subject}::g${grade}::u${unitNumber}::${yearFilter}`;
}

export function makeGradeSessionKey(
  subject: EsslceSubject,
  grade: EsslceGrade,
  yearFilter: EsslceYear | 'All'
): string {
  return `grade::${subject}::g${grade}::${yearFilter}`;
}

export function makeRoundSessionKey(
  subject: EsslceSubject,
  examYear: EsslceYear,
  examRound: EsslceRound,
  answerMode: AnswerRevealMode
): string {
  return `round::${answerMode}::${subject}::${examYear}::${examRound}`;
}

export function makeEnglishSatSessionKey(
  progressKey: string,
  answerMode: AnswerRevealMode,
  variant?: string
): string {
  return `engsat::${answerMode}::${progressKey}${variant ? `::${variant}` : ''}`;
}

export function makeCustomSessionKey(origin: AppScreen, title: string): string {
  return `custom::${origin}::${title.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 90)}`;
}

export function getQuestionStableKey(q: QuizQuestion): string | undefined {
  const banked = q as Partial<BankedExamQuestion>;
  if (typeof banked.bankId === 'string' && banked.bankId) {
    return banked.bankId;
  }
  const engSat = q as Partial<EnglishSatExamQuestion>;
  if (typeof engSat.examId === 'string' && engSat.examId) {
    return engSat.examId;
  }
  return undefined;
}

export function resolveResumeIndex(
  questions: QuizQuestion[],
  saved: Pick<SavedQuizProgress, 'currentIndex' | 'lastBankId' | 'lastQuestionId'>
): number {
  if (questions.length === 0) return 0;
  if (saved.lastBankId) {
    const byStableKey = questions.findIndex(
      (q) => getQuestionStableKey(q) === saved.lastBankId
    );
    if (byStableKey >= 0) return byStableKey;
  }
  if (typeof saved.lastQuestionId === 'number') {
    const byId = questions.findIndex((q) => q.id === saved.lastQuestionId);
    if (byId >= 0) return byId;
  }
  return Math.min(Math.max(0, saved.currentIndex), questions.length - 1);
}

export function loadInProgressSessions(): Record<string, SavedQuizProgress> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(IN_PROGRESS_SESSIONS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    return parsed as Record<string, SavedQuizProgress>;
  } catch {
    return {};
  }
}

export function saveInProgressSessions(
  sessions: Record<string, SavedQuizProgress>
): void {
  if (typeof window === 'undefined') return;
  try {
    // Keep at most the 30 most recent unfinished exam sessions to avoid quota pressure
    const entries = Object.entries(sessions)
      .sort((a, b) => (b[1].updatedAt ?? 0) - (a[1].updatedAt ?? 0))
      .slice(0, 30);
    localStorage.setItem(
      IN_PROGRESS_SESSIONS_KEY,
      JSON.stringify(Object.fromEntries(entries))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function persistSingleInProgressSessionSync(
  record: SavedQuizProgress
): Record<string, SavedQuizProgress> {
  const existing = loadInProgressSessions();
  const updated = {
    ...existing,
    [record.sessionKey]: record,
  };
  saveInProgressSessions(updated);
  return updated;
}

export function loadLastActiveSession(): LastActiveQuizSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(LAST_ACTIVE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LastActiveQuizSnapshot;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !Array.isArray(parsed.questions) ||
      parsed.questions.length === 0
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveLastActiveSession(
  snapshot: LastActiveQuizSnapshot | null
): void {
  if (typeof window === 'undefined') return;
  try {
    if (!snapshot) {
      localStorage.removeItem(LAST_ACTIVE_SESSION_KEY);
    } else {
      localStorage.setItem(LAST_ACTIVE_SESSION_KEY, JSON.stringify(snapshot));
    }
  } catch {
    // Ignore storage quota errors
  }
}

const BANK_FILTER_KEY = 's-entrance-quiz-bank-filter-v1';

export function loadSavedExamBankGrade(): EsslceGrade {
  if (typeof window === 'undefined') return 12;
  try {
    const raw = localStorage.getItem(BANK_FILTER_KEY);
    if (!raw) return 12;
    const parsed = JSON.parse(raw) as { grade?: number };
    if (
      parsed.grade === 9 ||
      parsed.grade === 10 ||
      parsed.grade === 11 ||
      parsed.grade === 12
    ) {
      return parsed.grade;
    }
    return 12;
  } catch {
    return 12;
  }
}

export function saveExamBankGrade(grade: EsslceGrade): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(BANK_FILTER_KEY, JSON.stringify({ grade }));
  } catch {
    // Ignore storage errors
  }
}
