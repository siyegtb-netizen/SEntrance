import type {
  EsslceGrade,
  EsslceSubject,
  PredictedExamQuestion,
  PredictedUnitMeta,
} from '../types/quiz';

const PREDICTED_2019_QUESTIONS_KEY = 's-entrance-quiz-predicted-2019-v1';
const PREDICTED_2019_META_KEY = 's-entrance-quiz-predicted-2019-meta-v1';
const PREDICTED_2019_DISMISSED_KEY = 's-entrance-quiz-predicted-2019-dismissed-v1';

export function makePredictedUnitKey(
  subject: EsslceSubject,
  grade: EsslceGrade,
  unitNumber: number
): string {
  return `${subject}::${grade}::${unitNumber}`;
}

export function isBuiltinPredictedQuestion(predictId: string): boolean {
  return predictId.startsWith('p2019_');
}

export function loadPredicted2019Questions(): PredictedExamQuestion[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(PREDICTED_2019_QUESTIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as PredictedExamQuestion[]).filter(
      (q) =>
        Boolean(q) &&
        typeof q.predictId === 'string' &&
        !isBuiltinPredictedQuestion(q.predictId) &&
        typeof q.question === 'string' &&
        (q.subject === 'History' ||
          q.subject === 'Geography' ||
          q.subject === 'Economics')
    );
  } catch {
    return [];
  }
}

export function savePredicted2019Questions(
  questions: PredictedExamQuestion[]
): void {
  if (typeof window === 'undefined') return;
  try {
    const customOnly = questions.filter(
      (q) => !isBuiltinPredictedQuestion(q.predictId)
    );
    localStorage.setItem(
      PREDICTED_2019_QUESTIONS_KEY,
      JSON.stringify(customOnly)
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function loadDismissedPredictedIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(PREDICTED_2019_DISMISSED_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((v): v is string => typeof v === 'string'));
  } catch {
    return new Set();
  }
}

export function saveDismissedPredictedIds(ids: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      PREDICTED_2019_DISMISSED_KEY,
      JSON.stringify(Array.from(ids))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function filterDismissedPredictedForUnit(
  dismissedIds: Set<string>,
  builtinAll: PredictedExamQuestion[],
  subject: EsslceSubject,
  grade: EsslceGrade,
  unitNumber: number
): Set<string> {
  const unitIds = new Set(
    builtinAll
      .filter(
        (q) =>
          q.subject === subject &&
          q.grade === grade &&
          q.unitNumber === unitNumber
      )
      .map((q) => q.predictId)
  );
  const next = new Set<string>();
  for (const id of dismissedIds) {
    if (!unitIds.has(id)) {
      next.add(id);
    }
  }
  return next;
}

export function loadPredicted2019Meta(): Record<string, PredictedUnitMeta> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(PREDICTED_2019_META_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    return parsed as Record<string, PredictedUnitMeta>;
  } catch {
    return {};
  }
}

export function savePredicted2019Meta(
  meta: Record<string, PredictedUnitMeta>
): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PREDICTED_2019_META_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage quota errors
  }
}

export function mergePredicted2019Questions(
  existing: PredictedExamQuestion[],
  incoming: PredictedExamQuestion[]
): { merged: PredictedExamQuestion[]; addedCount: number } {
  const seen = new Set(
    existing.map(
      (q) =>
        `${q.subject}::${q.grade}::${q.unitNumber}::${q.question
          .trim()
          .toLowerCase()
          .replace(/\s+/g, ' ')
          .slice(0, 90)}`
    )
  );
  const added: PredictedExamQuestion[] = [];
  for (const item of incoming) {
    const key = `${item.subject}::${item.grade}::${item.unitNumber}::${item.question
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .slice(0, 90)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    added.push(item);
  }
  return {
    merged: [...added, ...existing],
    addedCount: added.length,
  };
}
