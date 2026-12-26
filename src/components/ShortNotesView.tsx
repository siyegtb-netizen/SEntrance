import { useState } from 'react';
import { ArrowLeft, Check, Copy, Layers } from 'lucide-react';
import type { FlashcardCategory, ShortNotesResult } from '../types/quiz';

interface ShortNotesViewProps {
  notes: ShortNotesResult;
  onSaveTermToFlashcard: (input: {
    question: string;
    answer: string;
    topic: string;
    category?: FlashcardCategory;
    sourceLabel?: string;
  }) => void;
  onBack: () => void;
}

export function ShortNotesView({
  notes,
  onSaveTermToFlashcard,
  onBack,
}: ShortNotesViewProps) {
  const [copied, setCopied] = useState(false);
  const [savedTerms, setSavedTerms] = useState<Set<number>>(new Set());

  const handleCopy = async () => {
    const lines: string[] = [
      notes.title,
      `Scope: ${notes.scopeLabel}`,
      `Files: ${notes.sourceFiles.join(', ')}`,
      '',
      notes.overview,
      '',
      ...notes.sections.flatMap((sec) => [
        sec.heading,
        ...sec.points.map((p) => `- ${p}`),
        '',
      ]),
      'Key Terms:',
      ...notes.keyTerms.map((k) => `- ${k.term}: ${k.definition}`),
      '',
      'Exam Tips:',
      ...notes.examTips.map((t) => `- ${t}`),
    ];

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <section className="mx-auto w-full max-w-4xl space-y-6 px-4 py-6 sm:px-6 sm:py-10">
      <div className="rounded-2xl border border-ui-border bg-ui-card p-6 shadow-xs backdrop-blur-md sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-ui-accent-text">
              Short Notes · {notes.scopeLabel}
            </p>
            <h1 className="font-display text-2xl font-bold tracking-tight text-ui-text sm:text-3xl">
              {notes.title}
            </h1>
            <p className="text-xs text-ui-muted">
              Sources: {notes.sourceFiles.join(' · ')}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-ui-border bg-ui-subtle px-4 text-sm font-medium whitespace-nowrap text-ui-text transition-colors hover:border-ui-accent"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  <span>Copy Notes</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onBack}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-ui-accent px-4 text-sm font-semibold whitespace-nowrap text-ui-accent-fg transition-colors hover:bg-ui-accent-hover"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>
          </div>
        </div>

        {notes.overview ? (
          <p className="mt-5 border-t border-ui-border pt-5 text-base leading-relaxed text-ui-muted">
            {notes.overview}
          </p>
        ) : null}
      </div>

      {/* Sections */}
      {notes.sections.length > 0 ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {notes.sections.map((section, idx) => (
            <div
              key={`${section.heading}-${idx}`}
              className="rounded-2xl border border-ui-border bg-ui-card p-5 shadow-xs backdrop-blur-md sm:p-6"
            >
              <h2 className="font-display text-base font-bold text-ui-text">
                <span className="mr-2 font-mono text-ui-accent-text tabular-nums">
                  {String(idx + 1).padStart(2, '0')}.
                </span>
                {section.heading}
              </h2>
              <ul className="mt-3 space-y-2 text-sm leading-relaxed text-ui-muted">
                {section.points.map((pt, pIdx) => (
                  <li key={pIdx} className="flex items-start gap-2.5">
                    <span
                      aria-hidden="true"
                      className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-ui-accent"
                    />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : null}

      {/* Key Terms */}
      {notes.keyTerms.length > 0 ? (
        <div className="rounded-2xl border border-ui-border bg-ui-card p-5 shadow-xs backdrop-blur-md sm:p-8">
          <h2 className="font-display text-lg font-semibold text-ui-text">
            Key Terms & Definitions
          </h2>
          <div className="mt-4 divide-y divide-ui-border">
            {notes.keyTerms.map((item, idx) => {
              const isSaved = savedTerms.has(idx);
              return (
                <div
                  key={`${item.term}-${idx}`}
                  className="flex flex-col justify-between gap-3 py-3.5 first:pt-1 last:pb-1 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="text-sm font-semibold text-ui-text">
                      {item.term}
                    </p>
                    <p className="mt-0.5 text-sm text-ui-muted">
                      {item.definition}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isSaved}
                    onClick={() => {
                      onSaveTermToFlashcard({
                        question: `Define / Explain: ${item.term}`,
                        answer: item.definition,
                        topic: notes.scopeLabel,
                        category: 'ai',
                        sourceLabel: 'AI Short Notes',
                      });
                      setSavedTerms((prev) => new Set(prev).add(idx));
                    }}
                    className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                      isSaved
                        ? 'border-emerald-400 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'border-ui-border bg-ui-subtle text-ui-text hover:border-ui-accent'
                    }`}
                  >
                    <Layers className="h-3.5 w-3.5" />
                    <span>{isSaved ? 'Added to Cards' : 'Save Card'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Exam Tips */}
      {notes.examTips.length > 0 ? (
        <div className="rounded-2xl border border-ui-border bg-ui-card p-5 shadow-xs backdrop-blur-md sm:p-8">
          <h2 className="font-display text-lg font-semibold text-ui-text">
            Exam Tips & Common Traps
          </h2>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed text-ui-muted">
            {notes.examTips.map((tip, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span className="font-mono text-xs font-semibold text-ui-accent-text tabular-nums">
                  {idx + 1}.
                </span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
