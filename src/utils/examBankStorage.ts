import builtinExamBankRaw from '../data/esslce-2016-2018.json';
import type {
  BankedExamQuestion,
  EsslceRound,
  EsslceSubject,
  EsslceYear,
  RoundProgressRecord,
} from '../types/quiz';

const CUSTOM_EXAM_BANK_KEY = 's-entrance-quiz-esslce-bank-v4';
const DISMISSED_BANK_IDS_KEY = 's-entrance-quiz-esslce-dismissed-v4';
const ROUND_PROGRESS_KEY = 's-entrance-quiz-round-progress-v4';


const ALLOWED_SUBJECTS = new Set<string>(['History', 'Geography', 'Economics']);

export const BUILTIN_EXAM_BANK: BankedExamQuestion[] = (
  builtinExamBankRaw as BankedExamQuestion[]
).filter((q) => ALLOWED_SUBJECTS.has(q.subject));

export function isBuiltinBankQuestion(bankId: string): boolean {
  return bankId.startsWith('esslce_');
}

export function loadCustomExamBank(): BankedExamQuestion[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CUSTOM_EXAM_BANK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as BankedExamQuestion[]).filter(
      (q) => !isBuiltinBankQuestion(q.bankId) && ALLOWED_SUBJECTS.has(q.subject)
    );
  } catch {
    return [];
  }
}

export function saveCustomExamBank(questions: BankedExamQuestion[]): void {
  if (typeof window === 'undefined') return;
  try {
    const customOnly = questions.filter(
      (q) => !isBuiltinBankQuestion(q.bankId) && ALLOWED_SUBJECTS.has(q.subject)
    );
    localStorage.setItem(CUSTOM_EXAM_BANK_KEY, JSON.stringify(customOnly));
  } catch {
    // Ignore quota or storage errors
  }
}

export function loadDismissedBankIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(DISMISSED_BANK_IDS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((v): v is string => typeof v === 'string'));
  } catch {
    return new Set();
  }
}

export function saveDismissedBankIds(ids: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      DISMISSED_BANK_IDS_KEY,
      JSON.stringify(Array.from(ids))
    );
  } catch {
    // Ignore storage errors
  }
}

export function makeRoundProgressKey(
  subject: EsslceSubject,
  examYear: EsslceYear,
  examRound: EsslceRound
): string {
  return `${subject}::${examYear}::${examRound}`;
}

export function loadRoundProgress(): Record<string, RoundProgressRecord> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(ROUND_PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    return parsed as Record<string, RoundProgressRecord>;
  } catch {
    return {};
  }
}

export function saveRoundProgress(
  records: Record<string, RoundProgressRecord>
): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(ROUND_PROGRESS_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage errors
  }
}

export function buildExamBankDedupeKey(q: BankedExamQuestion): string {
  const stem = q.question.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 90);
  return `${q.subject}::${q.examYear}::${q.examRound}::${q.source.originalQuestionNumber}::${stem}`;
}

export function mergeIntoExamBank(
  existing: BankedExamQuestion[],
  incoming: BankedExamQuestion[]
): { merged: BankedExamQuestion[]; addedCount: number } {
  const seen = new Set(existing.map(buildExamBankDedupeKey));
  const added: BankedExamQuestion[] = [];

  for (const item of incoming) {
    if (!ALLOWED_SUBJECTS.has(item.subject)) continue;
    const key = buildExamBankDedupeKey(item);
    if (seen.has(key)) continue;
    seen.add(key);
    added.push(item);
  }

  return {
    merged: [...added, ...existing],
    addedCount: added.length,
  };
}

export function filterDismissedBuiltinForSubject(
  dismissedIds: Set<string>,
  builtinAll: BankedExamQuestion[],
  subject: EsslceSubject
): Set<string> {
  const subjectIds = new Set(
    builtinAll.filter((q) => q.subject === subject).map((q) => q.bankId)
  );
  const next = new Set<string>();
  for (const id of dismissedIds) {
    if (!subjectIds.has(id)) {
      next.add(id);
    }
  }
  return next;
}
