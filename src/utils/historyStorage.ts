import type { QuizHistoryEntry } from '../types/quiz';

const HISTORY_STORAGE_KEY = 's-entrance-quiz-history-v1';

export function loadQuizHistory(): QuizHistoryEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is QuizHistoryEntry =>
        Boolean(
          item &&
            typeof item === 'object' &&
            typeof item.id === 'string' &&
            Array.isArray(item.questions) &&
            Array.isArray(item.answers)
        )
    );
  } catch {
    return [];
  }
}

export function saveQuizHistory(entries: QuizHistoryEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors
  }
}
