import { useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Loader2,
  Send,
} from 'lucide-react';
import type { CustomQuestionResult, FlashcardCategory } from '../types/quiz';
import { formatConciseAiFlashcard } from '../utils/flashcardsStorage';

interface AskAnswerViewProps {
  result: CustomQuestionResult;
  isAsking: boolean;
  errorMessage: string | null;
  onAskFollowUp: (prompt: string) => void;
  onSaveToFlashcards: (input: {
    question: string;
    answer: string;
    explanation?: string;
    topic: string;
    category?: FlashcardCategory;
    sourceLabel?: string;
  }) => void;
  onBack: () => void;
}

export function AskAnswerView({
  result,
  isAsking,
  errorMessage,
  onAskFollowUp,
  onSaveToFlashcards,
  onBack,
}: AskAnswerViewProps) {
  const [followUp, setFollowUp] = useState('');
  const [saved, setSaved] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!followUp.trim() || isAsking) return;
    setSaved(false);
    onAskFollowUp(followUp.trim());
    setFollowUp('');
  };

  return (
    <section className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-10">
      <div className="rounded-2xl border border-ui-border bg-ui-card p-6 shadow-xs backdrop-blur-md sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-semibold text-ui-accent-text">
            PDF Answer · {result.sourceFiles.join(' · ')}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saved}
              onClick={() => {
                const { shortAnswer, extraNotes } = formatConciseAiFlashcard(
                  result.answer
                );
                const citationNote =
                  result.citations.length > 0
                    ? `Sources: ${result.citations.join(' | ')}`
                    : '';
                const combinedExplanation = [extraNotes, citationNote]
                  .filter(Boolean)
                  .join(' · ');
                onSaveToFlashcards({
                  question: result.prompt,
                  answer: shortAnswer || result.answer.slice(0, 180),
                  explanation: combinedExplanation || undefined,
                  topic: 'Custom PDF Q&A',
                  category: 'ai',
                  sourceLabel: 'AI PDF Answer',
                });
                setSaved(true);
              }}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
                saved
                  ? 'border-ui-accent bg-ui-accent text-ui-accent-fg'
                  : 'border-ui-border bg-ui-subtle text-ui-text hover:border-ui-accent'
              }`}
            >
              {saved ? (
                <>
                  <BookmarkCheck className="h-4 w-4" />
                  <span>Saved to Cards</span>
                </>
              ) : (
                <>
                  <Bookmark className="h-4 w-4" />
                  <span>Save Card</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onBack}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-ui-accent px-4 text-xs font-semibold whitespace-nowrap text-ui-accent-fg transition-colors hover:bg-ui-accent-hover"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>
          </div>
        </div>

        <h1 className="mt-4 font-display text-lg font-bold text-balance text-ui-text sm:text-xl">
          {result.prompt}
        </h1>

        <div className="mt-4 border-t border-ui-border pt-4 text-base leading-relaxed whitespace-pre-line text-ui-text">
          {result.answer}
        </div>

        {result.citations.length > 0 ? (
          <div className="mt-5 rounded-xl border border-ui-border bg-ui-subtle p-3.5">
            <p className="text-xs font-semibold text-ui-accent-text">
              References Found
            </p>
            <ul className="mt-1.5 space-y-1 font-mono text-xs text-ui-muted">
              {result.citations.map((cite, idx) => (
                <li key={idx}>· {cite}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      {/* Follow-up Question Form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-3 rounded-2xl border border-ui-border bg-ui-card p-5 shadow-xs backdrop-blur-md"
      >
        <label
          htmlFor="followup-input"
          className="block text-sm font-semibold text-ui-text"
        >
          Ask Another Question from Your PDF
        </label>
        <textarea
          id="followup-input"
          rows={3}
          value={followUp}
          disabled={isAsking}
          onChange={(e) => setFollowUp(e.target.value)}
          placeholder="Ask any exact question, page lookup, or explanation..."
          className="w-full rounded-xl border border-ui-border bg-ui-subtle px-4 py-2.5 text-sm text-ui-text placeholder:text-ui-muted/70 focus:border-ui-accent focus:ring-2 focus:ring-ui-accent/20 focus:outline-none"
        />
        {errorMessage ? (
          <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
            {errorMessage}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={!followUp.trim() || isAsking}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-ui-accent px-5 text-sm font-semibold whitespace-nowrap text-ui-accent-fg transition-colors hover:bg-ui-accent-hover disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto"
        >
          {isAsking ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Processing your request...</span>
            </>
          ) : (
            <>
              <Send className="h-4 w-4" />
              <span>Ask PDF</span>
            </>
          )}
        </button>
      </form>
    </section>
  );
}
