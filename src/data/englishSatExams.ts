import englishSatExamsRaw from './english-sat-exams.json';
import type {
  EnglishExamCategory,
  EnglishSatExamCategory,
  EnglishSatExamQuestion,
  EnglishSatProgressRecord,
  EnglishSatSubject,
  EsslceYear,
  SatExamCategory,
} from '../types/quiz';

const ENGLISH_SAT_PROGRESS_KEY = 's-entrance-quiz-english-sat-exams-v2';

export interface ExamCategoryMeta<T extends EnglishSatExamCategory = EnglishSatExamCategory> {
  id: T;
  title: T;
  description: string;
}

export const ENGLISH_SAT_SUBJECTS: EnglishSatSubject[] = ['English', 'SAT'];

export const ENGLISH_EXAM_CATEGORIES: ExamCategoryMeta<EnglishExamCategory>[] = [
  {
    id: 'Grammar & Usage',
    title: 'Grammar & Usage',
    description: 'Tenses, conditionals, passive voice, reported speech, modals, clauses & subject-verb agreement.',
  },
  {
    id: 'Vocabulary & Word Power',
    title: 'Vocabulary & Word Power',
    description: 'Contextual meaning, phrasal verbs, idioms, academic word precision & collocations.',
  },
  {
    id: 'Communicative Activities',
    title: 'Communicative Activities',
    description: 'Official ESSLCE dialogues: polite requests, advice, apologies, agreements & social register.',
  },
  {
    id: 'Reading Comprehension',
    title: 'Reading Comprehension',
    description: 'Passage main ideas, logical inference, pronoun reference, tone & vocabulary in context.',
  },
  {
    id: 'Writing & Mechanics',
    title: 'Writing & Mechanics',
    description: 'Jumbled paragraphs, topic sentences, essay genres, formal letters, spelling & punctuation.',
  },
];

export const SAT_EXAM_CATEGORIES: ExamCategoryMeta<SatExamCategory>[] = [
  {
    id: 'Verbal Analogies',
    title: 'Verbal Analogies',
    description: 'Function, part-to-whole, cause-effect, intensity, tool-user & antonym word relationships.',
  },
  {
    id: 'Synonyms & Antonyms',
    title: 'Synonyms & Antonyms',
    description: 'High-frequency Ethiopian University SAT vocabulary precision & opposite-meaning pairs.',
  },
  {
    id: 'Sentence Completion',
    title: 'Sentence Completion',
    description: 'Single- and double-blank contextual logic using contrast and support clue words.',
  },
  {
    id: 'Analytical & Reading Reasoning',
    title: 'Analytical & Reading Reasoning',
    description: 'Logical deductions, syllogisms, seating/order puzzles, argument evaluation & sequences.',
  },
  {
    id: 'Quantitative Reasoning',
    title: 'Quantitative Reasoning',
    description: 'Arithmetic, percentages, ratios, algebra, geometry, probability, sequences & word problems.',
  },
];

export const ENGLISH_SAT_QUESTIONS: EnglishSatExamQuestion[] =
  englishSatExamsRaw as EnglishSatExamQuestion[];

export function makeEnglishSatProgressKey(
  subject: EnglishSatSubject,
  examYear: EsslceYear | 'All Years',
  category: string
): string {
  return `${subject}::${examYear}::${category}`;
}

export function loadEnglishSatProgress(): Record<string, EnglishSatProgressRecord> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(ENGLISH_SAT_PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    return parsed as Record<string, EnglishSatProgressRecord>;
  } catch {
    return {};
  }
}

export function saveEnglishSatProgress(
  records: Record<string, EnglishSatProgressRecord>
): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(ENGLISH_SAT_PROGRESS_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage errors
  }
}
