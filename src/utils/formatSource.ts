import type { QuestionSource } from '../types/quiz';

export function formatQuestionSource(source: QuestionSource): string {
  const rawYear = source.examYear?.trim();
  const yearPart = rawYear
    ? /^year\b|\bE\.C\.$/i.test(rawYear)
      ? rawYear
      : `${rawYear} E.C.`
    : '2018 E.C.';

  const roundPart = source.examRound?.trim() || 'Social Science Entrance Exam';
  const rawNum = source.originalQuestionNumber
    .trim()
    .replace(/^(original\s*)?(q\.?\s*#?|#)/i, '');
  const qNum = rawNum || '1';

  return `${yearPart} · ${roundPart} · Q:${qNum}`;
}


