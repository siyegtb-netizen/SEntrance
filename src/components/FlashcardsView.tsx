import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Layers,
  PenLine,
  Plus,
  RotateCw,
  Shuffle,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { Flashcard, FlashcardCategory } from '../types/quiz';
import { getFlashcardCategory } from '../utils/flashcardsStorage';

interface FlashcardsViewProps {
  cards: Flashcard[];
  onAddCard: (input: {
    question: string;
    answer: string;
    explanation?: string;
    topic: string;
    category?: FlashcardCategory;
    sourceLabel?: string;
  }) => void;
  onToggleMastered: (id: string) => void;
  onDeleteCard: (id: string) => void;
  onBackToQuiz: () => void;
}

type CategoryFilter = 'all' | FlashcardCategory;

const CATEGORY_LABELS: Record<FlashcardCategory, string> = {
  question: 'From Question',
  ai: 'From AI',
  manual: 'Manual',
};

export function FlashcardsView({
  cards,
  onAddCard,
  onToggleMastered,
  onDeleteCard,
  onBackToQuiz,
}: FlashcardsViewProps) {
  const [filterCategory, setFilterCategory] = useState<CategoryFilter>('all');
  const [filterTopic, setFilterTopic] = useState<string>('all');
  const [onlyNeedsReview, setOnlyNeedsReview] = useState<boolean>(false);
  const [studyOrderIds, setStudyOrderIds] = useState<string[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isFlipped, setIsFlipped] = useState<boolean>(false);

  const [newQuestion, setNewQuestion] = useState<string>('');
  const [newAnswer, setNewAnswer] = useState<string>('');
  const [newTopic, setNewTopic] = useState<string>('');
  const [newExplanation, setNewExplanation] = useState<string>('');

  const categoryCounts = useMemo(() => {
    const counts = { all: cards.length, question: 0, ai: 0, manual: 0 };
    for (const card of cards) {
      counts[getFlashcardCategory(card)] += 1;
    }
    return counts;
  }, [cards]);

  const categoryFilteredCards = useMemo(() => {
    if (filterCategory === 'all') return cards;
    return cards.filter(
      (card) => getFlashcardCategory(card) === filterCategory
    );
  }, [cards, filterCategory]);

  const topics = useMemo(() => {
    const set = new Set<string>();
    for (const card of categoryFilteredCards) {
      if (card.topic.trim()) set.add(card.topic.trim());
    }
    return Array.from(set);
  }, [categoryFilteredCards]);

  const filteredCards = useMemo(() => {
    const base = categoryFilteredCards.filter((card) => {
      if (onlyNeedsReview && card.mastered) return false;
      if (filterTopic !== 'all' && card.topic.trim() !== filterTopic) {
        return false;
      }
      return true;
    });

    if (studyOrderIds.length === 0) return base;

    const orderIndex = new Map(studyOrderIds.map((id, idx) => [id, idx]));
    return [...base].sort((a, b) => {
      const idxA = orderIndex.get(a.id) ?? Number.MAX_SAFE_INTEGER;
      const idxB = orderIndex.get(b.id) ?? Number.MAX_SAFE_INTEGER;
      return idxA - idxB;
    });
  }, [categoryFilteredCards, filterTopic, onlyNeedsReview, studyOrderIds]);

  const safeIndex =
    filteredCards.length > 0
      ? Math.min(currentIndex, filteredCards.length - 1)
      : 0;
  const activeCard = filteredCards[safeIndex] ?? null;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (!activeCard) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsFlipped((prev) => !prev);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setIsFlipped(false);
        setCurrentIndex((prev) =>
          filteredCards.length > 0 ? (prev + 1) % filteredCards.length : 0
        );
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setIsFlipped(false);
        setCurrentIndex((prev) =>
          filteredCards.length > 0
            ? (prev - 1 + filteredCards.length) % filteredCards.length
            : 0
        );
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeCard, filteredCards.length]);

  const handlePrev = () => {
    if (filteredCards.length === 0) return;
    setIsFlipped(false);
    setCurrentIndex(
      (safeIndex - 1 + filteredCards.length) % filteredCards.length
    );
  };

  const handleNext = () => {
    if (filteredCards.length === 0) return;
    setIsFlipped(false);
    setCurrentIndex((safeIndex + 1) % filteredCards.length);
  };

  const handleShuffle = () => {
    if (filteredCards.length < 2) return;
    const ids = filteredCards.map((c) => c.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    setStudyOrderIds(ids);
    setCurrentIndex(0);
    setIsFlipped(false);
  };

  const handleCreateCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuestion.trim() || !newAnswer.trim()) return;

    onAddCard({
      question: newQuestion.trim(),
      answer: newAnswer.trim(),
      explanation: newExplanation.trim() || undefined,
      topic: newTopic.trim() || 'Custom Study Card',
      category: 'manual',
      sourceLabel: 'Added Manually',
    });

    setNewQuestion('');
    setNewAnswer('');
    setNewExplanation('');
    setFilterCategory((prev) => (prev === 'all' ? 'all' : 'manual'));
    setFilterTopic('all');
    setOnlyNeedsReview(false);
    setStudyOrderIds([]);
    setCurrentIndex(0);
    setIsFlipped(false);
  };

  const masteredCount = cards.filter((c) => c.mastered).length;
  const activeCardCategory = activeCard ? getFlashcardCategory(activeCard) : null;

  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-ui-border bg-ui-card p-5 backdrop-blur-md">
        <div>
          <p className="text-sm font-semibold text-ui-accent-text">
            Personal Study Deck
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ui-text sm:text-3xl">
            Flashcards
          </h1>
          <p className="mt-1 text-sm text-ui-muted tabular-nums">
            {cards.length} {cards.length === 1 ? 'card' : 'cards'} saved ·{' '}
            {masteredCount} mastered
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToQuiz}
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-ui-border bg-ui-subtle px-4 text-sm font-medium whitespace-nowrap text-ui-text transition-colors hover:border-ui-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent"
        >
          Back to Dashboard
        </button>
      </div>

      {/* Classification Selector: All / From Questions / From AI / Manual */}
      <div className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        {(
          [
            {
              key: 'all' as const,
              label: 'All Cards',
              count: categoryCounts.all,
              Icon: Layers,
            },
            {
              key: 'question' as const,
              label: 'From Questions',
              count: categoryCounts.question,
              Icon: BookOpen,
            },
            {
              key: 'ai' as const,
              label: 'From AI Responses',
              count: categoryCounts.ai,
              Icon: Sparkles,
            },
            {
              key: 'manual' as const,
              label: 'Added Manually',
              count: categoryCounts.manual,
              Icon: PenLine,
            },
          ] as const
        ).map(({ key, label, count, Icon }) => {
          const active = filterCategory === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                setFilterCategory(key);
                setFilterTopic('all');
                setCurrentIndex(0);
                setIsFlipped(false);
              }}
              aria-pressed={active}
              className={`flex min-h-[48px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                active
                  ? 'border-ui-accent bg-ui-accent text-ui-accent-fg shadow-xs'
                  : 'border-ui-border bg-ui-card text-ui-text hover:border-ui-accent'
              }`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? 'text-ui-accent-fg' : 'text-ui-accent-text'
                  }`}
                />
                <span className="truncate text-xs font-semibold sm:text-sm">
                  {label}
                </span>
              </span>
              <span
                className={`shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                  active
                    ? 'bg-black/20 text-ui-accent-fg'
                    : 'bg-ui-subtle text-ui-muted'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        {/* Left / Primary: Interactive Flip-Card Study Area */}
        <div className="space-y-4 lg:col-span-7">
          {categoryFilteredCards.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-ui-border bg-ui-card p-2 backdrop-blur-md">
              <button
                type="button"
                onClick={() => {
                  setFilterTopic('all');
                  setCurrentIndex(0);
                  setIsFlipped(false);
                }}
                className={`min-h-[40px] rounded-lg px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                  filterTopic === 'all'
                    ? 'bg-ui-accent text-ui-accent-fg'
                    : 'text-ui-muted hover:bg-ui-subtle hover:text-ui-text'
                }`}
              >
                All Topics
              </button>

              {topics.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setFilterTopic(t);
                    setCurrentIndex(0);
                    setIsFlipped(false);
                  }}
                  className={`min-h-[40px] max-w-[180px] truncate rounded-lg px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                    filterTopic === t
                      ? 'bg-ui-accent text-ui-accent-fg'
                      : 'text-ui-muted hover:bg-ui-subtle hover:text-ui-text'
                  }`}
                >
                  {t}
                </button>
              ))}

              <button
                type="button"
                onClick={() => {
                  setOnlyNeedsReview((prev) => !prev);
                  setCurrentIndex(0);
                  setIsFlipped(false);
                }}
                className={`ml-auto min-h-[40px] rounded-lg border px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                  onlyNeedsReview
                    ? 'border-ui-accent bg-ui-accent text-ui-accent-fg'
                    : 'border-ui-border text-ui-muted hover:border-ui-accent'
                }`}
              >
                Needs Review
              </button>
            </div>
          ) : null}

          {activeCard ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-ui-border bg-ui-card px-3 py-1.5 text-sm">
                <span className="font-medium text-ui-text tabular-nums">
                  Card {safeIndex + 1} of {filteredCards.length}
                </span>
                <button
                  type="button"
                  onClick={handleShuffle}
                  disabled={filteredCards.length < 2}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-ui-muted transition-colors hover:bg-ui-subtle hover:text-ui-text disabled:opacity-40"
                >
                  <Shuffle className="h-3.5 w-3.5 text-ui-accent-text" />
                  <span>Shuffle</span>
                </button>
              </div>

              <div
                role="button"
                tabIndex={0}
                onClick={() => setIsFlipped((prev) => !prev)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setIsFlipped((prev) => !prev);
                  }
                }}
                aria-label={
                  isFlipped
                    ? 'Flashcard showing answer. Tap to flip back to question.'
                    : 'Flashcard showing question. Tap to reveal answer.'
                }
                className="group relative flex min-h-[280px] cursor-pointer flex-col justify-between rounded-2xl border border-ui-border bg-ui-card p-6 shadow-xs backdrop-blur-md transition-colors hover:border-ui-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent sm:min-h-[320px] sm:p-8"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ui-muted">
                  <span className="font-mono font-semibold text-ui-accent-text">
                    {isFlipped ? 'Answer' : 'Question'} · {activeCard.topic}
                  </span>
                  <div className="flex items-center gap-2">
                    {activeCardCategory ? (
                      <span className="rounded-md border border-ui-border bg-ui-subtle px-2 py-0.5 text-[11px] font-semibold text-ui-text">
                        {CATEGORY_LABELS[activeCardCategory]}
                      </span>
                    ) : null}
                    {activeCard.mastered ? (
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Mastered</span>
                      </span>
                    ) : null}
                  </div>
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${activeCard.id}-${isFlipped ? 'back' : 'front'}`}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.12 }}
                    className="my-6 space-y-3"
                  >
                    {!isFlipped ? (
                      <p className="font-display text-lg leading-relaxed font-semibold text-balance text-ui-text sm:text-xl">
                        {activeCard.question}
                      </p>
                    ) : (
                      <>
                        <p className="font-display text-lg leading-relaxed font-semibold text-emerald-700 sm:text-xl dark:text-emerald-300">
                          {activeCard.answer}
                        </p>
                        {activeCard.explanation ? (
                          <p className="border-t border-ui-border pt-3 text-sm leading-relaxed text-ui-muted">
                            {activeCard.explanation}
                          </p>
                        ) : null}
                      </>
                    )}
                  </motion.div>
                </AnimatePresence>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ui-border pt-3 text-xs text-ui-muted">
                  <span className="truncate font-mono">
                    {activeCard.sourceLabel ||
                      (activeCardCategory
                        ? CATEGORY_LABELS[activeCardCategory]
                        : 'Custom Flashcard')}
                  </span>
                  <span className="font-medium text-ui-accent-text">
                    {isFlipped ? 'Tap to show question' : 'Tap to reveal answer'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={handlePrev}
                  className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-ui-border bg-ui-card px-3 text-sm font-medium whitespace-nowrap text-ui-text backdrop-blur-md transition-colors hover:border-ui-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Previous</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsFlipped((prev) => !prev)}
                  className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-ui-accent px-3 text-sm font-semibold whitespace-nowrap text-ui-accent-fg transition-colors hover:bg-ui-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent"
                >
                  <RotateCw className="h-4 w-4" />
                  <span>Flip</span>
                </button>

                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-ui-border bg-ui-card px-3 text-sm font-medium whitespace-nowrap text-ui-text backdrop-blur-md transition-colors hover:border-ui-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent"
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onToggleMastered(activeCard.id)}
                  className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-medium whitespace-nowrap transition-colors ${
                    activeCard.mastered
                      ? 'border-emerald-500 bg-emerald-50/95 text-emerald-900 dark:border-emerald-500/80 dark:bg-emerald-950/50 dark:text-emerald-200'
                      : 'border-ui-border bg-ui-card text-ui-text hover:border-ui-accent'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    {activeCard.mastered ? 'Mastered' : 'Mark as Mastered'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onDeleteCard(activeCard.id);
                    setIsFlipped(false);
                  }}
                  aria-label="Delete current flashcard"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-ui-border bg-ui-card px-3 text-ui-muted backdrop-blur-md transition-colors hover:border-rose-500 hover:text-rose-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex min-h-[280px] flex-col items-center justify-center rounded-2xl border border-ui-border bg-ui-card p-8 text-center backdrop-blur-md">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-ui-accent-soft text-ui-accent-text">
                <Layers className="h-6 w-6" />
              </div>
              <h2 className="font-display text-lg font-semibold text-ui-text">
                {cards.length === 0
                  ? 'No flashcards yet'
                  : 'No cards in this classification'}
              </h2>
              <p className="mt-1 max-w-sm text-sm text-ui-muted">
                {cards.length === 0
                  ? 'Add a card manually using the form, save an exam question, or save a short note from Ask AI.'
                  : 'Switch to All Cards or add cards from Questions, Ask AI, or the manual form.'}
              </p>
            </div>
          )}
        </div>

        {/* Right Column: Add Question Form + Saved Card List */}
        <div className="space-y-6 lg:col-span-5">
          <form
            onSubmit={handleCreateCard}
            className="space-y-4 rounded-2xl border border-ui-border bg-ui-card p-5 shadow-xs backdrop-blur-md"
          >
            <h2 className="font-display text-base font-semibold text-ui-text">
              Add Manual Flashcard
            </h2>

            <div className="space-y-1.5">
              <label
                htmlFor="fc-topic"
                className="block text-xs font-semibold text-ui-muted"
              >
                Topic or Unit
              </label>
              <input
                id="fc-topic"
                type="text"
                value={newTopic}
                onChange={(e) => setNewTopic(e.target.value)}
                placeholder="e.g., Grade 12 Unit 1"
                className="min-h-[44px] w-full rounded-xl border border-ui-border bg-ui-subtle px-3.5 py-2 text-sm text-ui-text placeholder:text-ui-muted/70 focus:border-ui-accent focus:ring-2 focus:ring-ui-accent/20 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="fc-question"
                className="block text-xs font-semibold text-ui-muted"
              >
                Question
              </label>
              <textarea
                id="fc-question"
                rows={3}
                required
                value={newQuestion}
                onChange={(e) => setNewQuestion(e.target.value)}
                placeholder="Type or paste the question you want to study..."
                className="w-full rounded-xl border border-ui-border bg-ui-subtle px-3.5 py-2.5 text-sm text-ui-text placeholder:text-ui-muted/70 focus:border-ui-accent focus:ring-2 focus:ring-ui-accent/20 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="fc-answer"
                className="block text-xs font-semibold text-ui-muted"
              >
                Short Answer
              </label>
              <textarea
                id="fc-answer"
                rows={2}
                required
                value={newAnswer}
                onChange={(e) => setNewAnswer(e.target.value)}
                placeholder="Write a concise answer or key takeaway..."
                className="w-full rounded-xl border border-ui-border bg-ui-subtle px-3.5 py-2.5 text-sm text-ui-text placeholder:text-ui-muted/70 focus:border-ui-accent focus:ring-2 focus:ring-ui-accent/20 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="fc-explanation"
                className="block text-xs font-semibold text-ui-muted"
              >
                Extra Note (Optional)
              </label>
              <textarea
                id="fc-explanation"
                rows={2}
                value={newExplanation}
                onChange={(e) => setNewExplanation(e.target.value)}
                placeholder="Add a brief note or solution hint..."
                className="w-full rounded-xl border border-ui-border bg-ui-subtle px-3.5 py-2.5 text-sm text-ui-text placeholder:text-ui-muted/70 focus:border-ui-accent focus:ring-2 focus:ring-ui-accent/20 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={!newQuestion.trim() || !newAnswer.trim()}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-ui-accent px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-ui-accent-fg transition-colors hover:bg-ui-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Plus className="h-4 w-4" />
              <span>Add Flashcard</span>
            </button>
          </form>

          {filteredCards.length > 0 ? (
            <div className="rounded-2xl border border-ui-border bg-ui-card p-5 shadow-xs backdrop-blur-md">
              <h2 className="font-display text-sm font-semibold text-ui-text">
                Deck Cards ({filteredCards.length})
              </h2>
              <div className="mt-3 max-h-[300px] divide-y divide-ui-border overflow-y-auto pr-1">
                {filteredCards.map((card, idx) => {
                  const isCurrent = idx === safeIndex;
                  const cat = getFlashcardCategory(card);
                  return (
                    <div
                      key={card.id}
                      className="flex items-center justify-between gap-2 py-2.5 first:pt-1 last:pb-1"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentIndex(idx);
                          setIsFlipped(false);
                        }}
                        className={`min-w-0 flex-1 text-left transition-colors ${
                          isCurrent
                            ? 'text-ui-accent-text'
                            : 'text-ui-text hover:text-ui-accent-text'
                        }`}
                      >
                        <p className="truncate text-sm font-medium">
                          {idx + 1}. {card.question}
                        </p>
                        <p className="truncate text-xs text-ui-muted">
                          {CATEGORY_LABELS[cat]} · {card.topic}
                          {card.mastered ? ' · Mastered' : ''}
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteCard(card.id)}
                        aria-label={`Remove flashcard ${idx + 1}`}
                        className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-ui-muted transition-colors hover:text-rose-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
