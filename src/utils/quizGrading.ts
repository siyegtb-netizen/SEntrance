import type { OptionKey, QuizQuestion } from '../types/quiz';

export function normalizeAnswerText(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function isAnswerCorrect(
  question: QuizQuestion,
  selectedOption: OptionKey
): boolean {
  const letterMatches = selectedOption === question.correctOption;
  const selectedText = normalizeAnswerText(
    question.options[selectedOption] ?? ''
  );
  const expectedText = normalizeAnswerText(
    question.correctOptionText || question.options[question.correctOption] || ''
  );

  return letterMatches && selectedText.length > 0 && selectedText === expectedText;
}
