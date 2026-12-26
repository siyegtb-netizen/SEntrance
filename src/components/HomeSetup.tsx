import { useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  FileText,
  Loader2,
  NotebookPen,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';

interface HomeSetupProps {
  pdfFile: File | null;
  onSelectFile: (file: File | null) => void;
  topic: string;
  onTopicChange: (value: string) => void;
  questionCount: number;
  onQuestionCountChange: (count: number) => void;
  customQuestion: string;
  onCustomQuestionChange: (value: string) => void;
  activeAction: 'quiz' | 'notes' | 'ask' | null;
  errorMessage: string | null;
  onGenerateQuiz: () => void;
  onGenerateShortNotes: () => void;
  onAskCustomQuestion: () => void;
}

const QUESTION_COUNTS = [5, 10, 15];

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function HomeSetup({
  pdfFile,
  onSelectFile,
  topic,
  onTopicChange,
  questionCount,
  onQuestionCountChange,
  customQuestion,
  onCustomQuestionChange,
  activeAction,
  errorMessage,
  onGenerateQuiz,
  onGenerateShortNotes,
  onAskCustomQuestion,
}: HomeSetupProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const isBusy = activeAction !== null;

  const handleFilePicked = (file: File | undefined) => {
    setFileError(null);
    if (!file) return;

    const isPdf =
      file.type === 'application/pdf' ||
      file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setFileError('Please choose a valid PDF document (.pdf).');
      return;
    }

    if (file.size > 40 * 1024 * 1024) {
      setFileError(
        'File is larger than 40 MB. Please choose a smaller PDF file.'
      );
      return;
    }

    onSelectFile(file);
  };

  const handleQuizSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pdfFile || !topic.trim() || isBusy) return;
    onGenerateQuiz();
  };

  const handleAskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pdfFile || !customQuestion.trim() || isBusy) return;
    onAskCustomQuestion();
  };

  const canStartQuiz = Boolean(pdfFile) && topic.trim().length > 0 && !isBusy;
  const canGenerateNotes = Boolean(pdfFile) && !isBusy;
  const canAskQuestion =
    Boolean(pdfFile) && customQuestion.trim().length > 0 && !isBusy;

  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-10">
        {/* Left Editorial Column */}
        <div className="space-y-6 lg:col-span-5 lg:pt-2">
          <div className="rounded-2xl border border-ui-border bg-ui-card p-5 shadow-xs backdrop-blur-md sm:p-6">
            <p className="text-sm font-semibold text-ui-accent-text">
              Entrance Exam Practice
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-balance text-ui-text sm:text-4xl">
              Study smarter from your exam PDF
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-ui-muted sm:text-base">
              Upload your PDF file, generate exact-count quizzes by Grade &
              Unit, create Short Notes, or ask any question directly.
            </p>

            <div className="mt-5 space-y-3 border-t border-ui-border pt-5">
              <div className="flex items-start gap-3">
                <span className="font-mono text-sm font-semibold text-ui-accent-text tabular-nums">
                  01.
                </span>
                <p className="text-sm text-ui-muted">
                  Upload your exam booklet or textbook chapter PDF.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <span className="font-mono text-sm font-semibold text-ui-accent-text tabular-nums">
                  02.
                </span>
                <p className="text-sm text-ui-muted">
                  Start an exact-count quiz, build Short Notes, or ask any
                  specific question.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <span className="font-mono text-sm font-semibold text-ui-accent-text tabular-nums">
                  03.
                </span>
                <p className="text-sm text-ui-muted">
                  Save tough questions to Flashcards and review past sessions in
                  History.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Workspace Column */}
        <div className="space-y-6 lg:col-span-7">
          {/* Quiz & Short Notes Card */}
          <form
            onSubmit={handleQuizSubmit}
            className="space-y-5 rounded-2xl border border-ui-border bg-ui-card p-5 shadow-xs backdrop-blur-md sm:p-7"
          >
            {/* Single PDF Upload Button / Dropzone */}
            <div className="space-y-2">
              <label
                htmlFor="pdf-upload"
                className="block text-sm font-semibold text-ui-text"
              >
                Study Document (PDF)
              </label>

              <input
                ref={inputRef}
                id="pdf-upload"
                type="file"
                accept="application/pdf,.pdf"
                className="sr-only"
                disabled={isBusy}
                onChange={(e) => handleFilePicked(e.target.files?.[0])}
              />

              {!pdfFile ? (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => inputRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (!isBusy) setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    if (isBusy) return;
                    handleFilePicked(e.dataTransfer.files?.[0]);
                  }}
                  className={`flex min-h-[120px] w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-5 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent disabled:opacity-50 ${
                    isDragging
                      ? 'border-ui-accent bg-ui-accent-soft'
                      : 'border-ui-border bg-ui-subtle hover:border-ui-accent hover:bg-ui-accent-soft'
                  }`}
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-ui-accent-soft text-ui-accent-text">
                    <Upload className="h-5 w-5" />
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-ui-text">
                      Upload PDF
                    </p>
                    <p className="text-xs text-ui-muted">
                      Drag and drop or click to browse (max 40 MB)
                    </p>
                  </div>
                </button>
              ) : (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-ui-accent bg-ui-accent-soft p-3.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-ui-accent text-ui-accent-fg">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ui-text">
                        {pdfFile.name}
                      </p>
                      <p className="text-xs text-ui-muted tabular-nums">
                        {formatFileSize(pdfFile.size)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      onSelectFile(null);
                      if (inputRef.current) inputRef.current.value = '';
                    }}
                    aria-label="Remove PDF"
                    className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-ui-muted transition-colors hover:bg-ui-card hover:text-ui-accent-text"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )}

              {fileError ? (
                <p
                  role="alert"
                  className="flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{fileError}</span>
                </p>
              ) : null}
            </div>

            {/* Topic / Unit Input */}
            <div className="space-y-2">
              <label
                htmlFor="topic-input"
                className="block text-sm font-semibold text-ui-text"
              >
                Topic or Unit
              </label>
              <div className="relative">
                <BookOpen className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ui-accent-text" />
                <input
                  id="topic-input"
                  type="text"
                  value={topic}
                  disabled={isBusy}
                  onChange={(e) => onTopicChange(e.target.value)}
                  placeholder="e.g., Grade 12 Unit 1 (or leave blank for full Short Notes)"
                  className="min-h-[48px] w-full rounded-xl border border-ui-border bg-ui-subtle py-2.5 pr-4 pl-10 text-base text-ui-text placeholder:text-ui-muted/70 focus:border-ui-accent focus:ring-2 focus:ring-ui-accent/20 focus:outline-none disabled:opacity-60"
                />
              </div>
            </div>

            {/* Exact Question Count Selector */}
            <div className="space-y-2">
              <span className="block text-sm font-semibold text-ui-text">
                Exact Number of Quiz Questions
              </span>
              <div className="grid grid-cols-3 gap-2 rounded-xl border border-ui-border bg-ui-subtle p-1">
                {QUESTION_COUNTS.map((count) => {
                  const active = questionCount === count;
                  return (
                    <button
                      key={count}
                      type="button"
                      disabled={isBusy}
                      onClick={() => onQuestionCountChange(count)}
                      className={`min-h-[44px] rounded-lg px-3 text-sm font-semibold whitespace-nowrap tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent ${
                        active
                          ? 'bg-ui-accent text-ui-accent-fg shadow-xs'
                          : 'text-ui-muted hover:text-ui-text'
                      }`}
                    >
                      {count} Questions
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Error Alert */}
            {errorMessage ? (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-xl border border-rose-300 bg-rose-50 p-3.5 text-sm text-rose-950 dark:border-rose-800/80 dark:bg-rose-950/45 dark:text-rose-100"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                <div>
                  <p className="font-semibold">Unable to process request</p>
                  <p className="mt-0.5 text-rose-800 dark:text-rose-300">
                    {errorMessage}
                  </p>
                </div>
              </div>
            ) : null}

            {/* Primary Dual Actions: Start Quiz + Short Notes */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="submit"
                disabled={!canStartQuiz}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-ui-accent px-5 py-3 text-sm font-semibold whitespace-nowrap text-ui-accent-fg transition-colors hover:bg-ui-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {activeAction === 'quiz' ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Loading {questionCount} Questions...</span>
                  </>
                ) : (
                  <span>Start {questionCount}-Question Quiz</span>
                )}
              </button>

              <button
                type="button"
                disabled={!canGenerateNotes}
                onClick={onGenerateShortNotes}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-ui-border bg-ui-subtle px-5 py-3 text-sm font-semibold whitespace-nowrap text-ui-text transition-colors hover:border-ui-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {activeAction === 'notes' ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Building Short Notes...</span>
                  </>
                ) : (
                  <>
                    <NotebookPen className="h-4 w-4 text-ui-accent-text" />
                    <span>Generate Short Notes</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Ask Any Specific Question Card */}
          <form
            onSubmit={handleAskSubmit}
            className="space-y-3 rounded-2xl border border-ui-border bg-ui-card p-5 shadow-xs backdrop-blur-md sm:p-6"
          >
            <div>
              <label
                htmlFor="ask-question-input"
                className="block text-sm font-semibold text-ui-text"
              >
                Ask Any Question from Your PDF
              </label>
              <p className="mt-0.5 text-xs text-ui-muted">
                Type any exact question, page number, or instruction to process
                from your uploaded file.
              </p>
            </div>

            <textarea
              id="ask-question-input"
              rows={2}
              value={customQuestion}
              disabled={isBusy}
              onChange={(e) => onCustomQuestionChange(e.target.value)}
              placeholder="e.g., Explain Q#14, or summarize the key formulas in Unit 2..."
              className="w-full rounded-xl border border-ui-border bg-ui-subtle px-4 py-2.5 text-sm text-ui-text placeholder:text-ui-muted/70 focus:border-ui-accent focus:ring-2 focus:ring-ui-accent/20 focus:outline-none disabled:opacity-60"
            />

            <button
              type="submit"
              disabled={!canAskQuestion}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-ui-accent px-5 py-2.5 text-sm font-semibold whitespace-nowrap text-ui-accent-fg transition-colors hover:bg-ui-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto"
            >
              {activeAction === 'ask' ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Processing Question...</span>
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  <span>Ask PDF</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
