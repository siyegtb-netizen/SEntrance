import type { EsslceGrade, EsslceSubject, StudyNoteItem } from '../types/quiz';

const STUDY_NOTES_STORAGE_KEY = 's-entrance-quiz-tutor-study-notes-v1';

const VALID_GRADES = new Set<EsslceGrade>([9, 10, 11, 12]);
const VALID_SUBJECTS = new Set<EsslceSubject>([
  'History',
  'Geography',
  'Economics',
]);

export function loadStudyNotes(): StudyNoteItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STUDY_NOTES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is StudyNoteItem => {
        if (!item || typeof item !== 'object') return false;
        const obj = item as Partial<StudyNoteItem>;
        return (
          typeof obj.id === 'string' &&
          obj.id.length > 0 &&
          VALID_GRADES.has(obj.grade as EsslceGrade) &&
          VALID_SUBJECTS.has(obj.subject as EsslceSubject) &&
          typeof obj.unitNumber === 'number' &&
          typeof obj.mainPoint === 'string' &&
          obj.mainPoint.trim().length > 0
        );
      })
      .map((item) => ({
        ...item,
        mainPoint: item.mainPoint.trim(),
        amharicExplanation:
          typeof item.amharicExplanation === 'string'
            ? item.amharicExplanation
            : '',
        completed: Boolean(item.completed),
        createdAt:
          typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
        updatedAt:
          typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
      }));
  } catch {
    return [];
  }
}

export function saveStudyNotes(notes: StudyNoteItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STUDY_NOTES_STORAGE_KEY, JSON.stringify(notes));
  } catch {
    // ignore storage quota errors
  }
}

export function createStudyNote(input: {
  grade: EsslceGrade;
  subject: EsslceSubject;
  unitNumber: number;
  mainPoint: string;
  amharicExplanation?: string;
}): StudyNoteItem {
  const now = Date.now();
  return {
    id: `sn_${now}_${Math.random().toString(36).slice(2, 7)}`,
    grade: input.grade,
    subject: input.subject,
    unitNumber: input.unitNumber,
    mainPoint: input.mainPoint.trim(),
    amharicExplanation: (input.amharicExplanation ?? '').trim(),
    completed: false,
    createdAt: now,
    updatedAt: now,
  };
}
