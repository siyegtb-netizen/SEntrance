import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  Globe2,
  Home,
  Landmark,
  Layers,
  MessageSquare,
  NotebookPen,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
  ESSLCE_GRADES,
  ESSLCE_SUBJECTS,
  ETHIOPIAN_CURRICULUM,
} from '../data/ethiopianCurriculum';
import type { EsslceGrade, EsslceSubject, StudyNoteItem } from '../types/quiz';
import {
  createStudyNote,
  loadStudyNotes,
  saveStudyNotes,
} from '../utils/studyNotesStorage';
import { SocialNoteAiView } from './SocialNoteAiView';

interface StudyNotesCompanionViewProps {
  onOpenAiChat?: () => void;
  onNotesCountChange?: (total: number) => void;
}

type CompanionTab = 'home' | 'subjects' | 'notes-library' | 'ai-chat';
type CompanionViewMode = CompanionTab | 'units' | 'unit-notes';

const SUBJECT_ICONS: Record<EsslceSubject, LucideIcon> = {
  History: Landmark,
  Geography: Globe2,
  Economics: TrendingUp,
};

export function StudyNotesCompanionView({
  onNotesCountChange,
}: StudyNotesCompanionViewProps) {
  const [notes, setNotes] = useState<StudyNoteItem[]>(loadStudyNotes);
  const [viewMode, setViewMode] = useState<CompanionViewMode>('home');
  const [selectedGrade, setSelectedGrade] = useState<EsslceGrade>(11);
  const [selectedSubject, setSelectedSubject] =
    useState<EsslceSubject>('History');
  const [selectedUnitNumber, setSelectedUnitNumber] = useState<number>(1);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [pendingAiPrompt, setPendingAiPrompt] = useState<string | null>(null);

  // Add / Edit Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [draftMainPoint, setDraftMainPoint] = useState('');
  const [draftAmharic, setDraftAmharic] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const mainPointInputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    saveStudyNotes(notes);
    onNotesCountChange?.(notes.length);
  }, [notes, onNotesCountChange]);

  useEffect(() => {
    if (!isModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    const timer = window.setTimeout(() => {
      mainPointInputRef.current?.focus();
    }, 40);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(timer);
    };
  }, [isModalOpen]);

  const currentUnits = ETHIOPIAN_CURRICULUM[selectedSubject][selectedGrade];
  const currentUnitObj =
    currentUnits.find((u) => u.unitNumber === selectedUnitNumber) ??
    currentUnits[0];

  const unitNotes = useMemo(
    () =>
      notes
        .filter(
          (n) =>
            n.grade === selectedGrade &&
            n.subject === selectedSubject &&
            n.unitNumber === selectedUnitNumber
        )
        .sort((a, b) => a.createdAt - b.createdAt),
    [notes, selectedGrade, selectedSubject, selectedUnitNumber]
  );

  const filteredLibraryNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const sorted = [...notes].sort((a, b) => b.updatedAt - a.updatedAt);
    if (!q) return sorted;
    return sorted.filter(
      (n) =>
        n.mainPoint.toLowerCase().includes(q) ||
        n.amharicExplanation.toLowerCase().includes(q) ||
        n.subject.toLowerCase().includes(q) ||
        `grade ${n.grade}`.includes(q) ||
        `unit ${n.unitNumber}`.includes(q)
    );
  }, [notes, searchQuery]);

  const totalNotesForGrade = useMemo(
    () => notes.filter((n) => n.grade === selectedGrade).length,
    [notes, selectedGrade]
  );

  const countNotesForSubject = (subj: EsslceSubject) => {
    const list = notes.filter(
      (n) => n.grade === selectedGrade && n.subject === subj
    );
    return {
      total: list.length,
      done: list.filter((n) => n.completed).length,
    };
  };

  const countNotesForUnit = (unitNum: number) => {
    const list = notes.filter(
      (n) =>
        n.grade === selectedGrade &&
        n.subject === selectedSubject &&
        n.unitNumber === unitNum
    );
    return {
      total: list.length,
      done: list.filter((n) => n.completed).length,
    };
  };

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleCompleted = (id: string) => {
    setNotes((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, completed: !item.completed, updatedAt: Date.now() }
          : item
      )
    );
  };

  const handleOpenAddModal = () => {
    setEditingNoteId(null);
    setDraftMainPoint('');
    setDraftAmharic('');
    setModalError(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (note: StudyNoteItem) => {
    setEditingNoteId(note.id);
    setDraftMainPoint(note.mainPoint);
    setDraftAmharic(note.amharicExplanation);
    setModalError(null);
    setIsModalOpen(true);
  };

  const handleSaveModal = () => {
    const cleanMain = draftMainPoint.trim();
    if (!cleanMain) {
      setModalError('Please enter the main point in English first.');
      mainPointInputRef.current?.focus();
      return;
    }

    const cleanAmharic = draftAmharic.trim();

    if (editingNoteId) {
      setNotes((prev) =>
        prev.map((item) =>
          item.id === editingNoteId
            ? {
                ...item,
                mainPoint: cleanMain,
                amharicExplanation: cleanAmharic,
                updatedAt: Date.now(),
              }
            : item
        )
      );
    } else {
      const created = createStudyNote({
        grade: selectedGrade,
        subject: selectedSubject,
        unitNumber: selectedUnitNumber,
        mainPoint: cleanMain,
        amharicExplanation: cleanAmharic,
      });
      setNotes((prev) => [...prev, created]);
    }

    setIsModalOpen(false);
    setEditingNoteId(null);
    setDraftMainPoint('');
    setDraftAmharic('');
    setModalError(null);
  };

  const handleDeleteNote = (id: string) => {
    setNotes((prev) => prev.filter((item) => item.id !== id));
    setConfirmDeleteId((prev) => (prev === id ? null : prev));
  };

  const renderNoteRow = (
    note: StudyNoteItem,
    displayNumber: number,
    showOriginBadge = false
  ) => {
    const isExpanded = Boolean(expandedIds[note.id]);
    const isConfirmingDelete = confirmDeleteId === note.id;

    return (
      <article key={note.id} className="group">
        {/* Continuous Bible-Verse Style Line (no card box separating notes) */}
        <div className="flex items-start gap-2">
          <button
            type="button"
            onClick={() => toggleExpand(note.id)}
            className="min-w-0 flex-1 text-left"
          >
            {showOriginBadge ? (
              <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                Grade {note.grade} · {note.subject} · Unit {note.unitNumber}
              </span>
            ) : null}
            <p
              className={`text-[15px] leading-[1.7] break-words sm:text-base ${
                note.completed ? 'text-emerald-100/85' : 'text-slate-100'
              }`}
            >
              <span
                className={`mr-1.5 font-semibold tabular-nums ${
                  note.completed ? 'text-emerald-400' : 'text-slate-200'
                }`}
              >
                {displayNumber} :
              </span>
              {note.mainPoint}
            </p>
          </button>

          {/* Quiet Right-Side Tick & Explanation Toggle (preserves reading flow) */}
          <div className="mt-1 flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={() => toggleCompleted(note.id)}
              aria-pressed={note.completed}
              aria-label={
                note.completed
                  ? `Mark note ${displayNumber} as not finished`
                  : `Confirm note ${displayNumber} finished`
              }
              title={note.completed ? 'Finished' : 'Mark finished'}
              className={`inline-flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                note.completed
                  ? 'text-emerald-400 hover:bg-emerald-500/15'
                  : 'text-slate-500/75 hover:bg-white/10 hover:text-emerald-300'
              }`}
            >
              <Check className="h-3.5 w-3.5 stroke-[2.5]" />
            </button>

            <button
              type="button"
              onClick={() => toggleExpand(note.id)}
              aria-expanded={isExpanded}
              aria-label={
                isExpanded
                  ? `Collapse note ${displayNumber}`
                  : `Show Amharic explanation for note ${displayNumber}`
              }
              title="Explanation"
              className={`inline-flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                isExpanded
                  ? 'text-[#EF4444] hover:bg-white/10'
                  : 'text-slate-500/75 hover:bg-white/10 hover:text-slate-200'
              }`}
            >
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                  isExpanded ? 'rotate-180' : ''
                }`}
              />
            </button>
          </div>
        </div>

        {/* Inline Expanded Amharic Explanation (seamless, no boxed separation) */}
        {isExpanded ? (
          <div className="mt-2 ml-4 border-l-2 border-[#EF4444]/60 pl-3.5 py-1 space-y-2.5">
            {note.amharicExplanation.trim() ? (
              <p className="whitespace-pre-wrap text-sm leading-[1.7] text-slate-200/95">
                {note.amharicExplanation}
              </p>
            ) : (
              <p className="text-xs italic text-slate-400">
                No Amharic explanation added yet. Tap Edit to add one.
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <button
                type="button"
                onClick={() => toggleCompleted(note.id)}
                className={`inline-flex items-center gap-1 font-semibold transition-colors ${
                  note.completed
                    ? 'text-emerald-400'
                    : 'text-slate-400 hover:text-emerald-300'
                }`}
              >
                <Check className="h-3.5 w-3.5" />
                <span>{note.completed ? 'Completed' : 'Mark Done'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenEditModal(note)}
                className="inline-flex items-center gap-1 font-semibold text-slate-400 transition-colors hover:text-white"
              >
                <Pencil className="h-3 w-3" />
                <span>Edit</span>
              </button>

              {!isConfirmingDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(note.id)}
                  className="inline-flex items-center gap-1 font-semibold text-slate-400 transition-colors hover:text-rose-400"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Delete</span>
                </button>
              ) : (
                <span className="inline-flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDeleteNote(note.id)}
                    className="rounded-md bg-rose-600 px-2 py-0.5 font-semibold text-white hover:bg-rose-700"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="font-semibold text-slate-300 hover:text-white"
                  >
                    Cancel
                  </button>
                </span>
              )}
            </div>
          </div>
        ) : null}
      </article>
    );
  };

  const completedInUnit = unitNotes.filter((n) => n.completed).length;

  const handleSaveAiNote = (input: {
    grade: EsslceGrade;
    subject: EsslceSubject;
    unitNumber: number;
    mainPoint: string;
    amharicExplanation: string;
  }) => {
    const created = createStudyNote(input);
    setNotes((prev) => [...prev, created]);
  };

  return (
    <div
      className={`relative flex flex-col bg-[#12161F]/80 text-slate-100 ${
        viewMode === 'ai-chat'
          ? 'h-[calc(100dvh-3.5rem)] overflow-hidden pb-16'
          : 'flex-1'
      }`}
    >
      {/* Own Built-in AI Digital Teacher (Offline G9-12 + Online Deep Teach) */}
      {viewMode === 'ai-chat' ? (
        <SocialNoteAiView
          activeGrade={selectedGrade}
          activeSubject={selectedSubject}
          activeUnitNumber={selectedUnitNumber}
          activeUnitTitle={currentUnitObj?.title}
          studentNotes={notes}
          pendingPrompt={pendingAiPrompt}
          onConsumePendingPrompt={() => setPendingAiPrompt(null)}
          onSaveAsStudyNote={handleSaveAiNote}
        />
      ) : (
      <section className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pt-4 pb-28 sm:px-6 sm:pt-6">
        {/* HOME SCREEN */}
        {viewMode === 'home' ? (
          <div className="flex flex-1 flex-col justify-center space-y-5">
            {/* Companion Header */}
            <div className="flex items-center justify-between gap-3">
              <div>
                <h1 className="font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
                  Social Note
                </h1>
                <p className="text-xs font-medium text-slate-300 sm:text-sm">
                  Grade {selectedGrade} Study Companion · English &amp; Amharic
                </p>
              </div>
              <span className="rounded-full border border-red-500/40 bg-red-500/15 px-3 py-1 text-xs font-bold text-red-300 tabular-nums">
                {notes.length} {notes.length === 1 ? 'Note' : 'Notes'}
              </span>
            </div>

            {/* Grade Switcher (Grades 9-12, default 11) */}
            <div className="grid grid-cols-4 gap-2">
              {ESSLCE_GRADES.map((g) => {
                const active = selectedGrade === g;
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setSelectedGrade(g)}
                    className={`min-h-[40px] rounded-full border text-xs font-bold transition-all sm:text-sm ${
                      active
                        ? 'border-[#EF4444] bg-[#EF4444] text-white shadow-[0_0_16px_rgba(239,68,68,0.45)]'
                        : 'border-white/10 bg-[#1E2430]/90 text-slate-300 hover:border-red-500/50 hover:text-white'
                    }`}
                  >
                    Grade {g}
                  </button>
                );
              })}
            </div>

            {/* Two Large Pill-Shaped Glassmorphism Cards */}
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setViewMode('subjects')}
                className="group flex w-full items-center gap-4 rounded-full border border-white/12 bg-[#1E2430]/90 p-3.5 pr-6 text-left shadow-lg backdrop-blur-md transition-all hover:border-[#EF4444]/70 hover:bg-[#232a38] active:scale-[0.985] sm:p-4 sm:pr-7"
              >
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#EF4444] font-display text-xl font-extrabold text-white shadow-[0_0_24px_rgba(239,68,68,0.65)] sm:h-16 sm:w-16 sm:text-2xl">
                  {selectedGrade}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-base font-bold text-white sm:text-lg">
                    Grade {selectedGrade}: History, Geography, Economics
                  </p>
                  <p className="mt-0.5 text-xs text-slate-300 sm:text-sm">
                    Numbered Bible-verse style notes · {totalNotesForGrade} saved
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setViewMode('ai-chat')}
                className="group flex w-full items-center gap-4 rounded-full border border-white/12 bg-[#1E2430]/90 p-3.5 pr-6 text-left shadow-lg backdrop-blur-md transition-all hover:border-[#EF4444]/70 hover:bg-[#232a38] active:scale-[0.985] sm:p-4 sm:pr-7"
              >
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#EF4444] font-display text-lg font-extrabold text-white shadow-[0_0_24px_rgba(239,68,68,0.65)] sm:h-16 sm:w-16 sm:text-xl">
                  AI
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-base font-bold text-white sm:text-lg">
                    AI Digital Teacher
                  </p>
                  <p className="mt-0.5 text-xs text-slate-300 sm:text-sm">
                    Offline Grades 9–12 · Deeper teaching online
                  </p>
                </div>
              </button>
            </div>
          </div>
        ) : null}

        {/* SUBJECTS SCREEN */}
        {viewMode === 'subjects' ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h1 className="font-display text-xl font-bold text-white sm:text-2xl">
                  Grade {selectedGrade} Subjects
                </h1>
                <p className="text-xs text-slate-300 sm:text-sm">
                  Choose a subject to open its numbered units
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewMode('home')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-white/12 bg-[#1E2430]/90 px-3 text-xs font-semibold text-slate-200 hover:border-[#EF4444]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Home</span>
              </button>
            </div>

            <div className="space-y-3.5">
              {ESSLCE_SUBJECTS.map((subj) => {
                const Icon = SUBJECT_ICONS[subj];
                const unitCount = ETHIOPIAN_CURRICULUM[subj][selectedGrade].length;
                const counts = countNotesForSubject(subj);
                return (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => {
                      setSelectedSubject(subj);
                      setViewMode('units');
                    }}
                    className="flex w-full items-center gap-4 rounded-full border border-white/12 bg-[#1E2430]/90 p-3 pr-5 text-left shadow-md backdrop-blur-md transition-all hover:border-[#EF4444]/70 hover:bg-[#232a38] active:scale-[0.985]"
                  >
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#EF4444] text-white shadow-[0_0_20px_rgba(239,68,68,0.55)] sm:h-14 sm:w-14">
                      <Icon className="h-5 w-5 sm:h-6 sm:w-6" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h2 className="font-display text-base font-bold text-white sm:text-lg">
                        {subj} — {unitCount} Units
                      </h2>
                      <p className="text-xs text-slate-300 tabular-nums sm:text-sm">
                        {counts.total === 0
                          ? 'No notes added yet'
                          : `${counts.done}/${counts.total} notes finished`}
                      </p>
                    </div>
                    <ChevronDown className="h-5 w-5 shrink-0 -rotate-90 text-slate-400" />
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* UNITS SCREEN */}
        {viewMode === 'units' ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-white/12 bg-[#1E2430]/90 p-4 shadow-md backdrop-blur-md sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h1 className="font-display text-lg font-bold text-white sm:text-xl">
                    {selectedSubject} — Units 1–{currentUnits.length}
                  </h1>
                  <p className="mt-0.5 text-xs text-slate-300 sm:text-sm">
                    Ethiopian Curriculum · Grade {selectedGrade}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setViewMode('subjects')}
                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full border border-white/12 bg-[#12161F]/70 px-3 text-xs font-semibold text-slate-200 hover:border-[#EF4444]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Subjects</span>
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {currentUnits.map((unit) => {
                const counts = countNotesForUnit(unit.unitNumber);
                return (
                  <button
                    key={unit.unitNumber}
                    type="button"
                    onClick={() => {
                      setSelectedUnitNumber(unit.unitNumber);
                      setConfirmDeleteId(null);
                      setViewMode('unit-notes');
                    }}
                    className="flex w-full items-center gap-3.5 rounded-2xl border border-white/10 bg-[#1E2430]/90 px-3.5 py-3 text-left transition-all hover:border-[#EF4444]/65 hover:bg-[#232a38] active:scale-[0.99]"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EF4444] text-sm font-bold text-white shadow-[0_0_14px_rgba(239,68,68,0.55)] tabular-nums">
                      {unit.unitNumber}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold leading-snug text-white">
                        {unit.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                        {counts.total === 0
                          ? 'Tap to add numbered notes'
                          : `${counts.done}/${counts.total} finished`}
                      </p>
                    </div>
                    <ChevronDown className="h-4 w-4 shrink-0 -rotate-90 text-slate-400" />
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* NUMBERED STUDY NOTES SCREEN (Continuous Bible-Verse Reading Flow) */}
        {viewMode === 'unit-notes' ? (
          <div className="space-y-3">
            {/* Compact Top Pill Navigation Bar */}
            <div className="flex items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => setViewMode('units')}
                className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full border border-white/12 bg-[#1E2430]/90 px-3 text-xs font-semibold text-slate-200 hover:border-[#EF4444]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Units</span>
              </button>

              <div className="min-w-0 truncate rounded-full border border-white/12 bg-[#1E2430]/90 px-3.5 py-1.5 text-center text-xs font-bold text-slate-100">
                {selectedSubject} {selectedUnitNumber} · Grade {selectedGrade}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPendingAiPrompt(
                      `Teach me Grade ${selectedGrade} ${selectedSubject} Unit ${selectedUnitNumber}: ${currentUnitObj?.title ?? ''} with clear examples.`
                    );
                    setViewMode('ai-chat');
                  }}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[#EF4444]/60 bg-[#EF4444]/15 px-2.5 text-[11px] font-bold text-red-200 transition-colors hover:bg-[#EF4444] hover:text-white"
                  title="Teach this unit offline or online"
                >
                  <Sparkles className="h-3 w-3" />
                  <span>Teach</span>
                </button>
                <span className="text-xs font-semibold text-slate-300 tabular-nums">
                  {completedInUnit}/{unitNotes.length}
                </span>
              </div>
            </div>

            {unitNotes.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-white/15 bg-[#12161F]/80 px-5 py-14 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#EF4444]/15 text-[#EF4444]">
                  <NotebookPen className="h-6 w-6" />
                </div>
                <p className="text-sm font-semibold text-white">
                  {currentUnitObj?.title ?? `Unit ${selectedUnitNumber}`}
                </p>
                <p className="mt-1.5 text-xs text-slate-400">
                  No notes yet. Tap the red + button at the bottom right to
                  start writing numbered notes.
                </p>
              </div>
            ) : (
              <div className="rounded-3xl bg-[#12161F]/92 px-4 py-6 shadow-xl sm:px-7 sm:py-8">
                {/* Centered Unit Heading matching Bible Chapter Style */}
                <h1 className="mb-6 text-center font-display text-lg font-bold leading-snug text-white sm:text-xl">
                  {currentUnitObj?.title ?? `Unit ${selectedUnitNumber}`}
                </h1>

                <div className="space-y-5">
                  {unitNotes.map((note, idx) => renderNoteRow(note, idx + 1))}
                </div>
              </div>
            )}
          </div>
        ) : null}

        {/* ALL NOTES LIBRARY TAB */}
        {viewMode === 'notes-library' ? (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h1 className="font-display text-xl font-bold text-white">
                  All Study Notes
                </h1>
                <p className="text-xs text-slate-300 tabular-nums">
                  {notes.filter((n) => n.completed).length}/{notes.length}{' '}
                  finished across all units
                </p>
              </div>
            </div>

            {notes.length > 0 ? (
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search English or Amharic notes..."
                  className="min-h-[42px] w-full rounded-xl border border-white/12 bg-[#1E2430]/90 pr-3.5 pl-10 text-sm text-white placeholder:text-slate-400 focus:border-[#EF4444] focus:outline-none"
                />
              </div>
            ) : null}

            {filteredLibraryNotes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/15 bg-[#1E2430]/55 px-5 py-12 text-center">
                <p className="text-sm font-semibold text-white">
                  {notes.length === 0
                    ? 'Your study notes library is empty'
                    : 'No notes match your search'}
                </p>
                {notes.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => setViewMode('subjects')}
                    className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#EF4444] px-4 text-xs font-semibold text-white shadow-[0_0_16px_rgba(239,68,68,0.45)]"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>Open Subjects</span>
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="rounded-3xl bg-[#12161F]/92 px-4 py-6 shadow-xl sm:px-7 sm:py-8">
                <div className="space-y-5">
                  {filteredLibraryNotes.map((note, idx) =>
                    renderNoteRow(note, idx + 1, true)
                  )}
                </div>
              </div>
            )}
          </div>
        ) : null}
      </section>
      )}

      {/* Floating Crimson + Button (Unit Notes screen) */}
      {viewMode === 'unit-notes' ? (
        <button
          type="button"
          onClick={handleOpenAddModal}
          aria-label="Add numbered study note"
          className="fixed right-5 bottom-20 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#EF4444] text-white shadow-[0_0_24px_rgba(239,68,68,0.75)] transition-transform hover:scale-105 active:scale-95"
        >
          <Plus className="h-7 w-7 stroke-[2.5]" />
        </button>
      ) : null}

      {/* Bottom Companion Navigation Bar */}
      <nav
        aria-label="Study companion navigation"
        className="fixed right-0 bottom-0 left-0 z-30 border-t border-white/10 bg-[#12161F]/95 backdrop-blur-md"
      >
        <div className="mx-auto grid h-16 max-w-2xl grid-cols-4 px-2">
          <button
            type="button"
            onClick={() => setViewMode('home')}
            className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
              viewMode === 'home'
                ? 'text-[#EF4444]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Home className="h-5 w-5" />
            <span>Home</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('subjects')}
            className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
              viewMode === 'subjects' ||
              viewMode === 'units' ||
              viewMode === 'unit-notes'
                ? 'text-[#EF4444]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Layers className="h-5 w-5" />
            <span>Subjects</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('notes-library')}
            className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
              viewMode === 'notes-library'
                ? 'text-[#EF4444]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <NotebookPen className="h-5 w-5" />
            <span>Notes</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('ai-chat')}
            className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
              viewMode === 'ai-chat'
                ? 'text-[#EF4444]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <MessageSquare className="h-5 w-5" />
            <span>AI Chat</span>
          </button>
        </div>
      </nav>

      {/* Add / Edit Note Modal (Portaled above Bottom Nav Bar) */}
      {isModalOpen
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="study-note-modal-title"
              onClick={() => setIsModalOpen(false)}
              className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 p-0 backdrop-blur-xs sm:items-center sm:p-4"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl border border-white/15 bg-[#1E2430] p-5 text-slate-100 shadow-2xl sm:max-w-lg sm:rounded-2xl sm:p-6"
              >
                {/* Header with ✓ Confirm Button + Close Button */}
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2
                      id="study-note-modal-title"
                      className="font-display text-lg font-bold text-white"
                    >
                      {editingNoteId
                        ? 'Edit Study Note'
                        : `Add Point #${unitNotes.length + 1}`}
                    </h2>
                    <p className="text-xs text-slate-400">
                      Grade {selectedGrade} · {selectedSubject} · Unit{' '}
                      {selectedUnitNumber}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSaveModal}
                      aria-label="Confirm and save note"
                      title="Save Point"
                      className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500 text-white shadow-[0_0_14px_rgba(16,185,129,0.5)] transition-colors hover:bg-emerald-400"
                    >
                      <Check className="h-5 w-5 stroke-[2.5]" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsModalOpen(false)}
                      aria-label="Close modal"
                      className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-200 transition-colors hover:bg-white/10"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                </div>

                {/* Form Fields */}
                <div className="mt-4 space-y-4">
                  <div>
                    <label
                      htmlFor="study-note-main-input"
                      className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-300"
                    >
                      Main Point (English)
                    </label>
                    <textarea
                      ref={mainPointInputRef}
                      id="study-note-main-input"
                      rows={3}
                      value={draftMainPoint}
                      onChange={(e) => {
                        setDraftMainPoint(e.target.value);
                        if (modalError && e.target.value.trim()) {
                          setModalError(null);
                        }
                      }}
                      placeholder="Write a concise definition or key exam point..."
                      className="w-full resize-none rounded-xl border border-white/15 bg-[#12161F] px-3.5 py-2.5 text-sm leading-relaxed text-white placeholder:text-slate-500 focus:border-[#EF4444] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="study-note-amharic-input"
                      className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-300"
                    >
                      Detailed Explanation in Amharic{' '}
                      <span className="font-normal normal-case text-slate-400">
                        (optional)
                      </span>
                    </label>
                    <textarea
                      id="study-note-amharic-input"
                      rows={4}
                      value={draftAmharic}
                      onChange={(e) => setDraftAmharic(e.target.value)}
                      placeholder="ዝርዝር ማብራሪያ በአማርኛ ይጻፉ... (ባዶ መተው ይችላሉ)"
                      className="w-full resize-none rounded-xl border border-white/15 bg-[#12161F] px-3.5 py-2.5 text-sm leading-relaxed text-white placeholder:text-slate-500 focus:border-[#EF4444] focus:outline-none"
                    />
                  </div>

                  {modalError ? (
                    <p
                      role="alert"
                      className="rounded-xl border border-rose-500/50 bg-rose-500/15 px-3 py-2 text-xs font-medium text-rose-200"
                    >
                      {modalError}
                    </p>
                  ) : null}

                  <div className="flex items-center justify-end gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsModalOpen(false)}
                      className="min-h-[42px] rounded-xl border border-white/15 bg-white/5 px-4 text-xs font-semibold text-slate-200 hover:bg-white/10"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveModal}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#EF4444] px-5 text-xs font-bold text-white shadow-[0_0_16px_rgba(239,68,68,0.45)] hover:bg-red-500"
                    >
                      <Check className="h-4 w-4" />
                      <span>Save Point</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>,
            document.body
          )
        : null}
    </div>
  );
}
