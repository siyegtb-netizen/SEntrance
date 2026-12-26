import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  MessageSquarePlus,
  Send,
  X,
} from 'lucide-react';
import type { AppScreen } from '../types/quiz';

interface DeveloperFeedbackProps {
  currentScreen: AppScreen;
}

type FeedbackCategory =
  | 'Comment'
  | 'Suggestion'
  | 'Bug Report'
  | 'Question Issue';

const FEEDBACK_CATEGORIES: FeedbackCategory[] = [
  'Comment',
  'Suggestion',
  'Bug Report',
  'Question Issue',
];

const DEVELOPER_TELEGRAM_USERNAME = 'Dnsimon';

function formatScreenLabel(screen: AppScreen): string {
  switch (screen) {
    case 'dashboard':
      return 'Dashboard';
    case 'exam-bank':
      return '2016-2018 Exams';
    case 'predictor-2019':
      return '2019 E.C. Predictor';
    case 'full-pdf':
      return 'Auto Full Exam';
    case 'home':
      return 'Quick Quiz';
    case 'english-sat':
      return 'English & SAT';
    case 'ai-chat':
      return 'Ask AI Tutor';
    case 'reminders':
      return 'Study Tasks';
    case 'flashcards':
      return 'Flashcards';
    case 'history':
      return 'History & Stats';
    case 'quiz':
      return 'Active Quiz';
    case 'summary':
      return 'Quiz Summary';
    case 'notes':
      return 'Short Notes';
    case 'study-notes':
      return 'Social Note';
    case 'ask':
      return 'Ask PDF';
  }
}

export function DeveloperFeedback({ currentScreen }: DeveloperFeedbackProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [category, setCategory] = useState<FeedbackCategory>('Comment');
  const [senderName, setSenderName] = useState('');
  const [message, setMessage] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      const timer = window.setTimeout(() => {
        textareaRef.current?.focus();
      }, 40);
      return () => window.clearTimeout(timer);
    }
  }, [isOpen]);

  const formattedTelegramMessage = useMemo(() => {
    const trimmedMsg = message.trim();
    const trimmedName = senderName.trim();
    const lines = [
      `[S Entrance Quiz · ${category}]`,
      `From: ${trimmedName || 'App User'}`,
      `Page: ${formatScreenLabel(currentScreen)}`,
      '',
      trimmedMsg,
    ];
    return lines.join('\n');
  }, [category, currentScreen, message, senderName]);

  const telegramHref = useMemo(() => {
    const baseUrl = `https://t.me/${DEVELOPER_TELEGRAM_USERNAME}`;
    if (!message.trim()) {
      return baseUrl;
    }
    return `${baseUrl}?text=${encodeURIComponent(formattedTelegramMessage)}`;
  }, [formattedTelegramMessage, message]);

  const handleCopyMessage = async () => {
    if (!message.trim()) {
      setValidationError('Please write your feedback or comment first.');
      textareaRef.current?.focus();
      return;
    }
    setValidationError(null);
    try {
      await navigator.clipboard.writeText(formattedTelegramMessage);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setValidationError(
        'Could not copy automatically. You can tap Send via Telegram below.'
      );
    }
  };

  const handleSendClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!message.trim()) {
      e.preventDefault();
      setValidationError('Please enter your feedback or comment before sending.');
      textareaRef.current?.focus();
      return;
    }
    setValidationError(null);
    setSubmittedNotice(true);
  };

  const handleOpenModal = () => {
    setValidationError(null);
    setSubmittedNotice(false);
    setIsOpen(true);
  };

  const hideFloatingTrigger =
    currentScreen === 'ai-chat' || currentScreen === 'study-notes';

  return (
    <>
      {/* Fixed Bottom-Right Feedback Trigger */}
      {!hideFloatingTrigger ? (
        <button
          type="button"
          onClick={handleOpenModal}
          aria-label="Send feedback to developer on Telegram"
          className="fixed right-4 bottom-4 z-40 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-ui-accent bg-ui-accent px-3.5 py-2 text-xs font-semibold whitespace-nowrap text-ui-accent-fg shadow-lg transition-all hover:bg-ui-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent active:scale-[0.97] sm:right-5 sm:bottom-5 sm:px-4 sm:text-sm"
        >
          <MessageSquarePlus className="h-4 w-4 shrink-0" />
          <span>Feedback</span>
        </button>
      ) : null}

      {isOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="developer-feedback-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl border border-ui-border bg-ui-card p-5 shadow-2xl backdrop-blur-md sm:max-w-lg sm:rounded-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ui-accent text-ui-accent-fg">
                  <Send className="h-4 w-4" />
                </div>
                <div>
                  <h2
                    id="developer-feedback-title"
                    className="font-display text-lg font-bold text-ui-text"
                  >
                    Send Feedback to Developer
                  </h2>
                  <p className="mt-0.5 text-xs text-ui-muted">
                    Messages go directly to{' '}
                    <a
                      href={`https://t.me/${DEVELOPER_TELEGRAM_USERNAME}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-ui-accent-text underline-offset-2 hover:underline"
                    >
                      @{DEVELOPER_TELEGRAM_USERNAME}
                    </a>{' '}
                    on Telegram
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close feedback modal"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-ui-muted transition-colors hover:bg-ui-subtle hover:text-ui-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              {/* Category Selector */}
              <div>
                <span className="mb-2 block text-xs font-semibold text-ui-muted">
                  Topic
                </span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {FEEDBACK_CATEGORIES.map((item) => {
                    const active = category === item;
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setCategory(item)}
                        className={`min-h-[40px] rounded-xl border px-2.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent ${
                          active
                            ? 'border-ui-accent bg-ui-accent text-ui-accent-fg'
                            : 'border-ui-border bg-ui-subtle text-ui-text hover:border-ui-accent'
                        }`}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optional Name */}
              <div>
                <label
                  htmlFor="feedback-sender-name"
                  className="mb-1.5 block text-xs font-semibold text-ui-muted"
                >
                  Your Name or Telegram (optional)
                </label>
                <input
                  id="feedback-sender-name"
                  type="text"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="e.g. Abebe or @abebe"
                  className="min-h-[44px] w-full rounded-xl border border-ui-border bg-ui-subtle px-3.5 text-sm text-ui-text placeholder:text-ui-muted/70 focus:border-ui-accent focus:ring-2 focus:ring-ui-accent/20 focus:outline-none"
                />
              </div>

              {/* Message Input */}
              <div>
                <label
                  htmlFor="feedback-message-input"
                  className="mb-1.5 block text-xs font-semibold text-ui-muted"
                >
                  Comment or Feedback
                </label>
                <textarea
                  ref={textareaRef}
                  id="feedback-message-input"
                  rows={4}
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    if (validationError && e.target.value.trim()) {
                      setValidationError(null);
                    }
                    if (submittedNotice) {
                      setSubmittedNotice(false);
                    }
                  }}
                  placeholder="Write any comment, bug report, missing question, or feature idea for @Dnsimon..."
                  className="w-full resize-none rounded-xl border border-ui-border bg-ui-subtle px-3.5 py-3 text-sm leading-relaxed text-ui-text placeholder:text-ui-muted/70 focus:border-ui-accent focus:ring-2 focus:ring-ui-accent/20 focus:outline-none"
                />
              </div>

              {validationError ? (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/40 dark:text-rose-200"
                >
                  {validationError}
                </p>
              ) : null}

              {submittedNotice ? (
                <div
                  role="status"
                  className="rounded-xl border border-emerald-400/60 bg-emerald-50 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-900 dark:border-emerald-700/60 dark:bg-emerald-950/40 dark:text-emerald-200"
                >
                  Opening Telegram chat with{' '}
                  <strong>@{DEVELOPER_TELEGRAM_USERNAME}</strong> with your
                  message pre-filled. Tap Send inside Telegram to deliver it.
                </div>
              ) : null}

              {/* Actions */}
              <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={() => void handleCopyMessage()}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-ui-border bg-ui-subtle px-4 text-xs font-semibold whitespace-nowrap text-ui-text transition-colors hover:border-ui-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      <span>Copied Message</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      <span>Copy Text</span>
                    </>
                  )}
                </button>

                <a
                  href={telegramHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleSendClick}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-ui-accent px-5 text-sm font-semibold whitespace-nowrap text-ui-accent-fg shadow-xs transition-colors hover:bg-ui-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent"
                >
                  <Send className="h-4 w-4 shrink-0" />
                  <span>Send via Telegram (@{DEVELOPER_TELEGRAM_USERNAME})</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-85" />
                </a>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
