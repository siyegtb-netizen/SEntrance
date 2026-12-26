export type OptionKey = 'A' | 'B' | 'C' | 'D';

export interface QuestionSource {
  fileName?: string;
  examYear?: string;
  examRound?: string;
  sourceUrl?: string;
  pageNumber: string;
  originalQuestionNumber: string;
  sectionHeader: string;
}

export interface QuizQuestion {
  id: number;
  question: string;
  options: Record<OptionKey, string>;
  correctOption: OptionKey;
  correctOptionText: string;
  answerKeyReference?: string;
  explanation: string;
  subtopic?: string;
  source: QuestionSource;
}

export interface QuizAnswerRecord {
  questionId: number;
  selectedOption: OptionKey;
  isCorrect: boolean;
}

export type FlashcardCategory = 'question' | 'ai' | 'manual';

export interface Flashcard {
  id: string;
  question: string;
  answer: string;
  explanation?: string;
  topic: string;
  category?: FlashcardCategory;
  sourceLabel?: string;
  mastered: boolean;
  createdAt: number;
}

export interface QuizHistoryEntry {
  id: string;
  createdAt: number;
  topic: string;
  fileNames: string[];
  score: number;
  total: number;
  questions: QuizQuestion[];
  answers: QuizAnswerRecord[];
}

export interface ShortNotesSection {
  heading: string;
  points: string[];
}

export interface ShortNotesKeyTerm {
  term: string;
  definition: string;
}

export interface ShortNotesResult {
  title: string;
  scopeLabel: string;
  sourceFiles: string[];
  overview: string;
  sections: ShortNotesSection[];
  keyTerms: ShortNotesKeyTerm[];
  examTips: string[];
}

export interface CustomQuestionResult {
  prompt: string;
  answer: string;
  citations: string[];
  sourceFiles: string[];
}

export interface DailyTask {
  id: string;
  title: string;
  completed: boolean;
  reminderEnabled: boolean;
  reminderTime: string;
  createdAt: number;
}

export type EsslceSubject = 'History' | 'Geography' | 'Economics';
export type EsslceGrade = 9 | 10 | 11 | 12;
export type EsslceYear = '2016 E.C.' | '2017 E.C.' | '2018 E.C.';
export type EsslceRound =
  | 'Social Science Entrance Exam'
  | 'Social Science Entrance Exam - Round 2'
  | 'Model Exam'
  | 'Official MoE Model Exam'
  | 'Supplementary Exam'
  | 'Retake Entrance Exam'
  | 'All Questions';


export interface RoundProgressRecord {
  key: string;
  subject: EsslceSubject;
  examYear: EsslceYear;
  examRound: EsslceRound;
  bestScore: number;
  lastScore: number;
  total: number;
  completedAt: number;
}

export interface CurriculumUnit {
  unitNumber: number;
  title: string;
  summary: string;
}

export interface BankedExamQuestion extends QuizQuestion {
  bankId: string;
  subject: EsslceSubject;
  grade: EsslceGrade;
  unitNumber: number;
  unitTitle: string;
  examYear: EsslceYear;
  examRound: EsslceRound;
  importedAt: number;
}

export interface OnlineSearchSource {
  title: string;
  uri: string;
}

export interface OnlineExamSearchResult {
  questions: BankedExamQuestion[];
  summaryNote: string;
  sources: OnlineSearchSource[];
}

export type AnswerRevealMode = 'instant' | 'deferred';

export type EnglishSatSubject = 'English' | 'SAT';

export type EnglishExamCategory =
  | 'Grammar & Usage'
  | 'Vocabulary & Word Power'
  | 'Communicative Activities'
  | 'Reading Comprehension'
  | 'Writing & Mechanics';

export type SatExamCategory =
  | 'Verbal Analogies'
  | 'Synonyms & Antonyms'
  | 'Sentence Completion'
  | 'Analytical & Reading Reasoning'
  | 'Quantitative Reasoning';

export type EnglishSatExamCategory = EnglishExamCategory | SatExamCategory;

export interface EnglishSatExamQuestion extends QuizQuestion {
  examId: string;
  subject: EnglishSatSubject;
  examYear: EsslceYear;
  examCategory: EnglishSatExamCategory;
}

export interface EnglishSatProgressRecord {
  key: string;
  subject: EnglishSatSubject;
  examYear: EsslceYear | 'All Years';
  category: string;
  bestScore: number;
  lastScore: number;
  total: number;
  completedAt: number;
}

export interface PredictedExamQuestion extends QuizQuestion {
  predictId: string;
  subject: EsslceSubject;
  grade: EsslceGrade;
  unitNumber: number;
  unitTitle: string;
  trendBasis: string;
  createdAt: number;
}

export interface PredictedUnitMeta {
  unitKey: string;
  trendSummary: string;
  updatedAt: number;
}

export type AppScreen =
  | 'dashboard'
  | 'home'
  | 'full-pdf'
  | 'english-sat'
  | 'exam-bank'
  | 'predictor-2019'
  | 'ai-chat'
  | 'quiz'
  | 'summary'
  | 'flashcards'
  | 'history'
  | 'reminders'
  | 'notes'
  | 'study-notes'
  | 'ask';

export interface StudyNoteItem {
  id: string;
  grade: EsslceGrade;
  subject: EsslceSubject;
  unitNumber: number;
  mainPoint: string;
  amharicExplanation: string;
  completed: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  createdAt: number;
  sources?: OnlineSearchSource[];
}

export interface AiChatSession {
  id: string;
  title: string;
  messages: AiChatMessage[];
  focusSubject: SocialScienceFocusSubject;
  focusMode: SocialScienceChatMode;
  createdAt: number;
  updatedAt: number;
}

export type SocialScienceFocusSubject =
  | 'all'
  | 'History'
  | 'Geography'
  | 'Economics'
  | 'English & SAT';

export type SocialScienceChatMode =
  | 'general'
  | 'predict-2019'
  | 'question-style'
  | 'reading-guide'
  | 'exam-advice';

export interface AiChatSpecialistContext {
  focusSubject?: SocialScienceFocusSubject;
  focusMode?: SocialScienceChatMode;
}

export interface QuestionChatContext {
  question: string;
  options: Record<OptionKey, string>;
  subtopic?: string;
  sourceLabel?: string;
  selectedOption?: OptionKey | null;
  correctOption?: OptionKey;
  correctOptionText?: string;
  explanation?: string;
  revealAnswer?: boolean;
}

export type ThemeMode = 'light' | 'dark';

export type ColorThemeId =
  | 'black-red'
  | 'white-black'
  | 'blue-red'
  | 'only-blue'
  | 'brown'
  | 'white-red'
  | 'blue-pink'
  | 'only-pink'
  | 'pink-blue'
  | 'pink-red'
  | 'pink-black'
  | 'pink-black-frame'
  | 'blue-black';

export type QuizSessionMeta =
  | {
      kind: 'round';
      subject: EsslceSubject;
      examYear: EsslceYear;
      examRound: EsslceRound;
    }
  | {
      kind: 'english-sat';
      key: string;
      subject: EnglishSatSubject;
      examYear: EsslceYear | 'All Years';
      category: string;
    }
  | { kind: 'custom' };

export interface SavedQuizProgress {
  sessionKey: string;
  title: string;
  fileLabel: string;
  origin: AppScreen;
  answerMode: AnswerRevealMode;
  currentIndex: number;
  lastQuestionId?: number;
  lastBankId?: string;
  total: number;
  answeredCount: number;
  selectedAnswers: Record<number, OptionKey>;
  flaggedQuestionIds?: number[];
  remainingSeconds: number | null;
  initialDurationSeconds: number | null;
  elapsedSeconds: number;
  updatedAt: number;
  meta: QuizSessionMeta;
}

export interface LastActiveQuizSnapshot extends SavedQuizProgress {
  questions: QuizQuestion[];
}

