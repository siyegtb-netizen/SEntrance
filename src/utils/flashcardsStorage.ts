import type {
  Flashcard,
  FlashcardCategory,
  QuizQuestion,
} from '../types/quiz';
import { formatQuestionSource } from './formatSource';

const FLASHCARDS_STORAGE_KEY = 's-entrance-quiz-flashcards-v1';

export function loadFlashcards(): Flashcard[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(FLASHCARDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is Flashcard =>
        Boolean(
          item &&
            typeof item === 'object' &&
            typeof item.id === 'string' &&
            typeof item.question === 'string' &&
            typeof item.answer === 'string'
        )
    );
  } catch {
    return [];
  }
}

export function saveFlashcards(cards: Flashcard[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(FLASHCARDS_STORAGE_KEY, JSON.stringify(cards));
  } catch {
    // Ignore storage write errors
  }
}

export function normalizeCardQuestionKey(questionText: string): string {
  return questionText.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function isQuestionInFlashcards(
  cards: Flashcard[],
  questionText: string
): boolean {
  const key = normalizeCardQuestionKey(questionText);
  return cards.some((card) => normalizeCardQuestionKey(card.question) === key);
}

export function getFlashcardCategory(card: Flashcard): FlashcardCategory {
  if (
    card.category === 'question' ||
    card.category === 'ai' ||
    card.category === 'manual'
  ) {
    return card.category;
  }
  const topic = (card.topic || '').trim().toLowerCase();
  const source = (card.sourceLabel || '').trim().toLowerCase();
  if (
    topic === 'ask ai tutor' ||
    topic === 'custom pdf q&a' ||
    source.includes('ai response') ||
    source.includes('ai tutor') ||
    source.includes('ai pdf')
  ) {
    return 'ai';
  }
  if (card.sourceLabel || /^[A-D]\.\s/.test(card.answer.trim())) {
    return 'question';
  }
  return 'manual';
}

function stripMarkdownFormatting(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/^\s*#{1,6}\s+/gm, '')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/\r?\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatConciseAiFlashcard(rawAnswer: string): {
  shortAnswer: string;
  extraNotes?: string;
} {
  const cleaned = stripMarkdownFormatting(rawAnswer);
  if (!cleaned) {
    return { shortAnswer: '' };
  }

  const maxShortLen = 180;
  if (cleaned.length <= maxShortLen) {
    return { shortAnswer: cleaned };
  }

  // Prefer breaking cleanly after 1-2 sentences within maxShortLen
  const sentenceMatches = cleaned.match(/[^.!?።]+[.!?።]+/g);
  let shortAnswer = '';
  if (sentenceMatches && sentenceMatches.length > 0) {
    for (const sentence of sentenceMatches) {
      const candidate = shortAnswer
        ? `${shortAnswer} ${sentence.trim()}`
        : sentence.trim();
      if (candidate.length <= maxShortLen) {
        shortAnswer = candidate;
      } else {
        break;
      }
    }
  }

  if (!shortAnswer || shortAnswer.length < 40) {
    const slice = cleaned.slice(0, maxShortLen);
    const lastSpace = slice.lastIndexOf(' ');
    shortAnswer = `${(lastSpace > 80 ? slice.slice(0, lastSpace) : slice).trim()}...`;
  }

  const trimmedFull = cleaned.slice(0, 700).trim();
  const extraNotes =
    trimmedFull.length > shortAnswer.length + 12
      ? cleaned.length > 700
        ? `${trimmedFull}...`
        : trimmedFull
      : undefined;

  return { shortAnswer, extraNotes };
}

export function createFlashcardFromQuestion(
  question: QuizQuestion,
  fallbackTopic: string
): Flashcard {
  const answerText =
    question.correctOptionText || question.options[question.correctOption];
  return {
    id: `card_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    question: question.question.trim(),
    answer: `${question.correctOption}. ${answerText}`,
    explanation: question.explanation?.trim() || undefined,
    topic: (question.subtopic || fallbackTopic || 'Saved Quiz').trim(),
    category: 'question',
    sourceLabel: formatQuestionSource(question.source),
    mastered: false,
    createdAt: Date.now(),
  };
}
