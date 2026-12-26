import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookmarkPlus,
  Check,
  Compass,
  Copy,
  ExternalLink,
  Globe,
  History,
  Loader2,
  Menu,
  MessageSquarePlus,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { streamAiChatResponse } from '../services/aiChat';
import type {
  AiChatMessage,
  AiChatSession,
  FlashcardCategory,
  OnlineSearchSource,
  SocialScienceChatMode,
  SocialScienceFocusSubject,
} from '../types/quiz';
import { formatConciseAiFlashcard } from '../utils/flashcardsStorage';
import { FormattedAiText } from './FormattedAiText';

interface AiChatViewProps {
  sessions: AiChatSession[];
  activeSessionId: string;
  onUpdateSessionMessages: (
    sessionId: string,
    updater: (prev: AiChatMessage[]) => AiChatMessage[]
  ) => void;
  onUpdateSessionSettings: (
    sessionId: string,
    patch: {
      focusSubject?: SocialScienceFocusSubject;
      focusMode?: SocialScienceChatMode;
    }
  ) => void;
  onCreateNewChat: () => void;
  onSelectSession: (sessionId: string) => void;
  onDeleteSession: (sessionId: string) => void;
  pendingInitialPrompt: string | null;
  onConsumePendingPrompt: () => void;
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

const SUBJECT_OPTIONS: Array<{
  id: SocialScienceFocusSubject;
  label: string;
}> = [
  { id: 'all', label: 'All Social Stream' },
  { id: 'History', label: 'History' },
  { id: 'Geography', label: 'Geography' },
  { id: 'Economics', label: 'Economics' },
  { id: 'English & SAT', label: 'English & SAT' },
];

const MODE_OPTIONS: Array<{
  id: SocialScienceChatMode;
  label: string;
}> = [
  { id: 'general', label: 'Friendly Tutor' },
  { id: 'reading-guide', label: 'Necessary Reading' },
  { id: 'exam-advice', label: 'Entrance Advice' },
  { id: 'question-style', label: 'How It’s Asked' },
  { id: 'predict-2019', label: '2019 E.C. Predictor' },
];

function formatSessionTime(timestamp: number): string {
  const diffMs = Date.now() - timestamp;
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  try {
    return new Date(timestamp).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

export function AiChatView({
  sessions,
  activeSessionId,
  onUpdateSessionMessages,
  onUpdateSessionSettings,
  onCreateNewChat,
  onSelectSession,
  onDeleteSession,
  pendingInitialPrompt,
  onConsumePendingPrompt,
  onSaveToFlashcards,
}: AiChatViewProps) {
  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) ?? sessions[0],
    [sessions, activeSessionId]
  );

  const currentSessionId = activeSession?.id ?? activeSessionId;
  const messages = activeSession?.messages ?? [];
  const focusSubject: SocialScienceFocusSubject =
    activeSession?.focusSubject ?? 'all';
  const focusMode: SocialScienceChatMode =
    activeSession?.focusMode ?? 'general';

  const activeModeLabel =
    MODE_OPTIONS.find((m) => m.id === focusMode)?.label ?? 'Friendly Tutor';
  const activeSubjectLabel =
    SUBJECT_OPTIONS.find((s) => s.id === focusSubject)?.label ??
    'All Social Stream';

  const [input, setInput] = useState<string>('');
  const [useWebSearch, setUseWebSearch] = useState<boolean>(false);
  const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false);
  const [confirmDeleteSessionId, setConfirmDeleteSessionId] = useState<
    string | null
  >(null);
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedCardId, setSavedCardId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [streamingReply, setStreamingReply] = useState<{
    sessionId: string;
    id: string;
    text: string;
    sources?: OnlineSearchSource[];
  } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const streamingSessionIdRef = useRef<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const initialSentRef = useRef<string | null>(null);
  const streamTextBufferRef = useRef<string>('');
  const streamSourcesRef = useRef<OnlineSearchSource[] | undefined>(undefined);
  const rafIdRef = useRef<number | null>(null);
  const lastScrollAtRef = useRef<number>(0);

  const sortedHistory = useMemo(() => {
    return [...sessions]
      .filter((s) => s.messages.length > 0 || s.id === currentSessionId)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [sessions, currentSessionId]);

  const savedConversationCount = useMemo(
    () => sessions.filter((s) => s.messages.length > 0).length,
    [sessions]
  );

  const streamingTextLen =
    streamingReply?.sessionId === currentSessionId
      ? streamingReply.text.length
      : 0;

  useEffect(() => {
    if (isStreaming) {
      const now = Date.now();
      if (now - lastScrollAtRef.current < 140) return;
      lastScrollAtRef.current = now;
    }
    bottomRef.current?.scrollIntoView({
      behavior: isStreaming ? 'auto' : 'smooth',
      block: 'end',
    });
  }, [currentSessionId, messages.length, streamingTextLen, isStreaming]);

  useEffect(() => {
    if (!isMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMenuOpen(false);
        setConfirmDeleteSessionId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMenuOpen]);

  // Abort any in-flight stream cleanly when switching to a different chat session
  useEffect(() => {
    if (
      streamingSessionIdRef.current &&
      streamingSessionIdRef.current !== currentSessionId
    ) {
      abortRef.current?.abort();
    }
    setConfirmDeleteId(null);
    setErrorMessage(null);
  }, [currentSessionId]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, []);

  const sendMessage = async (
    rawText: string,
    baseHistory?: AiChatMessage[],
    overrideMode?: SocialScienceChatMode
  ) => {
    const cleanText = rawText.trim();
    if (!cleanText || isStreaming || !currentSessionId) return;

    const targetSessionId = currentSessionId;
    const activeMode = overrideMode ?? focusMode;
    setErrorMessage(null);
    setConfirmDeleteId(null);
    const historyToUse = baseHistory ?? messages;

    const userMsg: AiChatMessage = {
      id: `chat_u_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      text: cleanText,
      createdAt: Date.now(),
    };

    const assistantId = `chat_m_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 6)}`;

    const assistantPlaceholder: AiChatMessage = {
      id: assistantId,
      role: 'model',
      text: '',
      createdAt: Date.now(),
    };

    const nextMessages = [...historyToUse, userMsg, assistantPlaceholder];
    streamTextBufferRef.current = '';
    streamSourcesRef.current = undefined;
    streamingSessionIdRef.current = targetSessionId;
    setStreamingReply({ sessionId: targetSessionId, id: assistantId, text: '' });
    onUpdateSessionMessages(targetSessionId, () => nextMessages);
    setInput('');
    setIsStreaming(true);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    let flushedFirstChunk = false;
    const scheduleUiFlush = (forceImmediate = false) => {
      if (forceImmediate || !flushedFirstChunk) {
        flushedFirstChunk = true;
        if (rafIdRef.current !== null) {
          cancelAnimationFrame(rafIdRef.current);
          rafIdRef.current = null;
        }
        setStreamingReply({
          sessionId: targetSessionId,
          id: assistantId,
          text: streamTextBufferRef.current,
          sources: streamSourcesRef.current,
        });
        return;
      }
      if (rafIdRef.current !== null) return;
      rafIdRef.current = requestAnimationFrame(() => {
        rafIdRef.current = null;
        setStreamingReply({
          sessionId: targetSessionId,
          id: assistantId,
          text: streamTextBufferRef.current,
          sources: streamSourcesRef.current,
        });
      });
    };

    try {
      const apiMessages = [...historyToUse, userMsg]
        .filter((m) => m.text.trim().length > 0)
        .map((m) => ({
          role: m.role,
          text: m.text,
        }));

      await streamAiChatResponse({
        messages: apiMessages,
        useWebSearch,
        specialistContext: {
          focusSubject,
          focusMode: activeMode,
        },
        signal: controller.signal,
        onChunk: (delta) => {
          streamTextBufferRef.current += delta;
          scheduleUiFlush();
        },
        onSources: (sources) => {
          streamSourcesRef.current = sources;
          scheduleUiFlush(true);
        },
      });

      const finalText = streamTextBufferRef.current;
      const finalSources = streamSourcesRef.current;
      onUpdateSessionMessages(targetSessionId, (prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? { ...m, text: finalText, sources: finalSources }
            : m
        )
      );
    } catch {
      const partialText = streamTextBufferRef.current;
      if (controller.signal.aborted) {
        if (partialText.trim()) {
          onUpdateSessionMessages(targetSessionId, (prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? { ...m, text: partialText, sources: streamSourcesRef.current }
                : m
            )
          );
        } else {
          onUpdateSessionMessages(targetSessionId, (prev) =>
            prev.filter((m) => m.id !== assistantId)
          );
        }
      } else {
        if (partialText.trim()) {
          onUpdateSessionMessages(targetSessionId, (prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, text: partialText } : m
            )
          );
        } else {
          const offlineHint =
            typeof navigator !== 'undefined' && !navigator.onLine
              ? 'You are currently offline. Ask AI requires an internet connection, while all 2016–2018 E.C. History, Geography & Economics exams and flashcards remain 100% available offline.'
              : 'The AI service is momentarily busy after automatic retries. Tap Regenerate below to try again right away.';
          onUpdateSessionMessages(targetSessionId, (prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, text: offlineHint } : m
            )
          );
        }
      }
    } finally {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      if (abortRef.current === controller) {
        abortRef.current = null;
        streamingSessionIdRef.current = null;
      }
      setStreamingReply(null);
      setIsStreaming(false);
    }
  };

  useEffect(() => {
    if (
      pendingInitialPrompt &&
      pendingInitialPrompt.trim() &&
      initialSentRef.current !== pendingInitialPrompt
    ) {
      initialSentRef.current = pendingInitialPrompt;
      const promptText = pendingInitialPrompt.trim();
      onConsumePendingPrompt();
      void sendMessage(promptText);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingInitialPrompt]);

  const handleStop = () => {
    abortRef.current?.abort();
  };

  const handleNewChat = () => {
    abortRef.current?.abort();
    setStreamingReply(null);
    setIsStreaming(false);
    setErrorMessage(null);
    setConfirmDeleteId(null);
    setConfirmDeleteSessionId(null);
    setInput('');
    onCreateNewChat();
    setIsMenuOpen(false);
  };

  const handleOpenHistorySession = (sessionId: string) => {
    if (sessionId !== currentSessionId) {
      abortRef.current?.abort();
      setStreamingReply(null);
      setIsStreaming(false);
      onSelectSession(sessionId);
    }
    setConfirmDeleteSessionId(null);
    setIsMenuOpen(false);
  };

  const handleRegenerateLast = () => {
    if (isStreaming || messages.length === 0) return;
    let lastUserIdx = -1;
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'user') {
        lastUserIdx = i;
        break;
      }
    }
    if (lastUserIdx < 0) return;
    const promptToRetry = messages[lastUserIdx].text;
    const priorHistory = messages.slice(0, lastUserIdx);
    void sendMessage(promptToRetry, priorHistory);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleSaveCard = (
    msgIndex: number,
    answerText: string,
    msgId: string
  ) => {
    let userPrompt = 'Social Science AI Study Note';
    for (let i = msgIndex - 1; i >= 0; i--) {
      if (messages[i].role === 'user') {
        userPrompt = messages[i].text;
        break;
      }
    }
    const { shortAnswer, extraNotes } = formatConciseAiFlashcard(answerText);
    onSaveToFlashcards({
      question: userPrompt.trim().slice(0, 220),
      answer: shortAnswer || answerText.slice(0, 180),
      explanation: extraNotes,
      topic:
        focusSubject === 'all'
          ? 'Social Science AI'
          : `${focusSubject} · Social AI`,
      category: 'ai',
      sourceLabel: 'Ask AI Response',
    });
    setSavedCardId(msgId);
    window.setTimeout(() => {
      setSavedCardId((prev) => (prev === msgId ? null : prev));
    }, 2000);
  };

  const handleDeleteExchange = (msgId: string) => {
    onUpdateSessionMessages(currentSessionId, (prev) => {
      const targetIdx = prev.findIndex((m) => m.id === msgId);
      if (targetIdx < 0) return prev;
      const hasPrecedingUser =
        targetIdx > 0 && prev[targetIdx - 1]?.role === 'user';
      if (hasPrecedingUser) {
        return prev.filter(
          (_, index) => index !== targetIdx && index !== targetIdx - 1
        );
      }
      return prev.filter((_, index) => index !== targetIdx);
    });
    setConfirmDeleteId((prev) => (prev === msgId ? null : prev));
  };

  return (
    <section className="mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col overflow-hidden px-3 py-2.5 sm:px-6 sm:py-3.5">
      {/* Pinned Header Bar with Always-Visible Corner Menu Button */}
      <div className="mb-2.5 flex shrink-0 items-center justify-between gap-3 rounded-2xl border border-ui-border bg-ui-card px-3.5 py-2.5 shadow-xs backdrop-blur-md sm:mb-3 sm:px-4 sm:py-3">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-ui-accent text-ui-accent-fg sm:h-10 sm:w-10">
            <Compass className="h-4 w-4 sm:h-5 sm:w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate font-display text-base font-bold tracking-tight text-ui-text sm:text-lg">
              Social Science AI
            </h1>
            <p className="truncate text-[11px] font-medium text-ui-muted sm:text-xs">
              {activeModeLabel} · {activeSubjectLabel}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsMenuOpen(true)}
          aria-label="Open chat menu"
          aria-expanded={isMenuOpen}
          title="Modes, New Chat & History"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-ui-border bg-ui-subtle text-ui-text transition-colors hover:border-ui-accent hover:bg-ui-accent-soft hover:text-ui-accent-text"
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>

      {/* Clean Chat Conversation Area (only messages scroll inside) */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-ui-border bg-ui-card shadow-xs backdrop-blur-md">
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-3.5 sm:p-5">
          {messages.length > 0 ? (
            <div className="space-y-4">
              {messages.map((msg, idx) => {
                const isLastModel =
                  msg.role === 'model' && idx === messages.length - 1;
                if (msg.role === 'user') {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[88%] rounded-2xl bg-ui-accent px-4 py-3 text-sm leading-relaxed text-ui-accent-fg shadow-xs sm:max-w-[75%]">
                        <p className="whitespace-pre-wrap">{msg.text}</p>
                      </div>
                    </div>
                  );
                }

                const isActiveStream =
                  streamingReply?.sessionId === currentSessionId &&
                  streamingReply?.id === msg.id;
                const displayText = isActiveStream
                  ? streamingReply.text
                  : msg.text;
                const displaySources = isActiveStream
                  ? (streamingReply.sources ?? msg.sources)
                  : msg.sources;

                return (
                  <div key={msg.id} className="flex justify-start">
                    <div className="w-full max-w-[96%] space-y-3 rounded-2xl border border-ui-border bg-ui-subtle/75 p-4 sm:max-w-[88%] sm:p-5">
                      {displayText ? (
                        <FormattedAiText text={displayText} />
                      ) : (
                        <div className="flex items-center gap-2 text-xs text-ui-muted">
                          <Loader2 className="h-4 w-4 animate-spin text-ui-accent-text" />
                          <span>Thinking...</span>
                        </div>
                      )}

                      {displaySources && displaySources.length > 0 ? (
                        <div className="border-t border-ui-border pt-2.5">
                          <p className="mb-1.5 text-xs font-semibold text-ui-muted">
                            Web Sources
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {displaySources.map((src) => (
                              <a
                                key={src.uri}
                                href={src.uri}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex max-w-full items-center gap-1 rounded-lg border border-ui-border bg-ui-card px-2.5 py-1 text-xs font-medium text-ui-accent-text hover:border-ui-accent"
                              >
                                <span className="max-w-[200px] truncate">
                                  {src.title}
                                </span>
                                <ExternalLink className="h-3 w-3 shrink-0" />
                              </a>
                            ))}
                          </div>
                        </div>
                      ) : null}

                      {displayText && !(isLastModel && isStreaming) ? (
                        <div className="space-y-2 border-t border-ui-border pt-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleCopy(msg.id, displayText)}
                              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-ui-border bg-ui-card px-2.5 text-xs font-medium text-ui-muted transition-colors hover:border-ui-accent hover:text-ui-text"
                            >
                              {copiedId === msg.id ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                handleSaveCard(idx, msg.text, msg.id)
                              }
                              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-ui-border bg-ui-card px-2.5 text-xs font-medium text-ui-muted transition-colors hover:border-ui-accent hover:text-ui-accent-text"
                            >
                              {savedCardId === msg.id ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                                  <span>Saved to Cards</span>
                                </>
                              ) : (
                                <>
                                  <BookmarkPlus className="h-3.5 w-3.5" />
                                  <span>Save to Card</span>
                                </>
                              )}
                            </button>

                            {isLastModel ? (
                              <button
                                type="button"
                                onClick={handleRegenerateLast}
                                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-ui-border bg-ui-card px-2.5 text-xs font-medium text-ui-muted transition-colors hover:border-ui-accent hover:text-ui-text"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                <span>Regenerate</span>
                              </button>
                            ) : null}

                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDeleteId((prev) =>
                                  prev === msg.id ? null : msg.id
                                )
                              }
                              aria-label="Delete this response"
                              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                                confirmDeleteId === msg.id
                                  ? 'border-rose-400 bg-rose-500/15 text-rose-700 dark:border-rose-500/70 dark:text-rose-300'
                                  : 'border-ui-border bg-ui-card text-ui-muted hover:border-rose-400 hover:text-rose-600 dark:hover:text-rose-400'
                              }`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Delete</span>
                            </button>
                          </div>

                          {confirmDeleteId === msg.id ? (
                            <div
                              role="alertdialog"
                              aria-label="Confirm message deletion"
                              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-300 bg-rose-50/90 px-3 py-2 text-xs text-rose-950 dark:border-rose-800/80 dark:bg-rose-950/45 dark:text-rose-100"
                            >
                              <span className="font-medium">
                                {idx > 0 && messages[idx - 1]?.role === 'user'
                                  ? 'Delete this question and AI reply?'
                                  : 'Delete this AI reply?'}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteExchange(msg.id)}
                                  className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-rose-600 px-2.5 text-xs font-semibold text-white transition-colors hover:bg-rose-700"
                                >
                                  <Trash2 className="h-3 w-3" />
                                  <span>Confirm Delete</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="inline-flex min-h-[30px] items-center rounded-lg border border-ui-border bg-ui-card px-2.5 text-xs font-medium text-ui-text transition-colors hover:border-ui-accent"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}

          {errorMessage ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 p-3.5 text-sm text-rose-950 dark:border-rose-800/80 dark:bg-rose-950/45 dark:text-rose-100"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                <div>
                  <p className="font-semibold">Could not complete request</p>
                  <p className="mt-0.5 text-xs text-rose-800 dark:text-rose-300">
                    {errorMessage}
                  </p>
                </div>
              </div>
              {messages.some((m) => m.role === 'user') ? (
                <button
                  type="button"
                  onClick={handleRegenerateLast}
                  disabled={isStreaming}
                  className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 text-xs font-semibold text-rose-900 transition-colors hover:bg-rose-100 disabled:opacity-50 dark:border-rose-700 dark:bg-rose-900/60 dark:text-rose-100 dark:hover:bg-rose-900"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Retry</span>
                </button>
              ) : null}
            </div>
          ) : null}

          <div ref={bottomRef} />
        </div>

        {/* Bottom Prompt Composer (Pinned) */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="shrink-0 border-t border-ui-border p-2.5 sm:p-3.5"
        >
          <div className="flex items-end gap-2">
            <textarea
              rows={2}
              value={input}
              enterKeyHint="enter"
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (
                  e.key === 'Enter' &&
                  (e.ctrlKey || e.metaKey) &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  if (!isStreaming) {
                    void sendMessage(input);
                  }
                }
              }}
              placeholder="Ask Social Science AI..."
              aria-label="Message AI assistant"
              className="min-h-[52px] flex-1 resize-none rounded-xl border border-ui-border bg-ui-subtle px-4 py-3 text-sm text-ui-text placeholder:text-ui-muted/70 focus:border-ui-accent focus:ring-2 focus:ring-ui-accent/20 focus:outline-none"
            />

            {isStreaming ? (
              <button
                type="button"
                onClick={handleStop}
                aria-label="Stop generating"
                className="inline-flex min-h-[52px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-ui-accent bg-ui-accent-soft px-4 text-sm font-semibold whitespace-nowrap text-ui-accent-text transition-colors hover:bg-ui-accent hover:text-ui-accent-fg"
              >
                <Square className="h-4 w-4 fill-current" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                aria-label="Send message"
                className="inline-flex min-h-[52px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-ui-accent px-5 text-sm font-semibold whitespace-nowrap text-ui-accent-fg transition-colors hover:bg-ui-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Send className="h-4 w-4" />
                <span>Ask</span>
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Slide-Over Chat Menu & History Drawer */}
      {isMenuOpen ? (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Chat settings and history"
        >
          <div
            onClick={() => {
              setIsMenuOpen(false);
              setConfirmDeleteSessionId(null);
            }}
            className="absolute inset-0 bg-black/55 backdrop-blur-xs"
          />

          <aside className="relative z-10 flex h-full w-full max-w-xs flex-col border-l border-ui-border bg-ui-card shadow-2xl sm:max-w-sm">
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-ui-border px-4 py-3.5">
              <h2 className="font-display text-base font-bold text-ui-text">
                Chat Menu
              </h2>
              <button
                type="button"
                onClick={() => {
                  setIsMenuOpen(false);
                  setConfirmDeleteSessionId(null);
                }}
                aria-label="Close chat menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-ui-border bg-ui-subtle text-ui-text transition-colors hover:border-ui-accent"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Drawer Scroll Body */}
            <div className="flex-1 space-y-5 overflow-y-auto p-4">
              {/* New Chat Action */}
              <button
                type="button"
                onClick={handleNewChat}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-ui-accent px-4 text-sm font-semibold text-ui-accent-fg shadow-xs transition-colors hover:bg-ui-accent-hover"
              >
                <MessageSquarePlus className="h-4 w-4" />
                <span>New Chat</span>
              </button>

              {/* Focus Mode Controls */}
              <div className="space-y-2">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-ui-muted">
                  <Sparkles className="h-3.5 w-3.5 text-ui-accent-text" />
                  Focus Mode
                </p>
                <div className="grid grid-cols-1 gap-1.5">
                  {MODE_OPTIONS.map((mode) => {
                    const active = focusMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() =>
                          onUpdateSessionSettings(currentSessionId, {
                            focusMode: mode.id,
                          })
                        }
                        aria-pressed={active}
                        className={`flex min-h-[38px] items-center justify-between rounded-xl border px-3 text-left text-xs font-semibold transition-colors ${
                          active
                            ? 'border-ui-accent bg-ui-accent-soft text-ui-accent-text'
                            : 'border-ui-border bg-ui-subtle text-ui-text hover:border-ui-accent'
                        }`}
                      >
                        <span>{mode.label}</span>
                        {active ? <Check className="h-3.5 w-3.5" /> : null}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Stream Subject Controls */}
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wide text-ui-muted">
                  Stream Subject
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {SUBJECT_OPTIONS.map((subj) => {
                    const active = focusSubject === subj.id;
                    return (
                      <button
                        key={subj.id}
                        type="button"
                        onClick={() =>
                          onUpdateSessionSettings(currentSessionId, {
                            focusSubject: subj.id,
                          })
                        }
                        aria-pressed={active}
                        className={`inline-flex min-h-[34px] items-center rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                          active
                            ? 'border-ui-accent bg-ui-accent text-ui-accent-fg'
                            : 'border-ui-border bg-ui-subtle text-ui-muted hover:border-ui-accent hover:text-ui-text'
                        }`}
                      >
                        {subj.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Web Search Toggle */}
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wide text-ui-muted">
                  Search Option
                </p>
                <button
                  type="button"
                  onClick={() => setUseWebSearch((prev) => !prev)}
                  aria-pressed={useWebSearch}
                  className={`flex min-h-[40px] w-full items-center justify-between rounded-xl border px-3 text-xs font-semibold transition-colors ${
                    useWebSearch
                      ? 'border-ui-accent bg-ui-accent-soft text-ui-accent-text'
                      : 'border-ui-border bg-ui-subtle text-ui-text hover:border-ui-accent'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <Globe className="h-3.5 w-3.5" />
                    <span>Web Search</span>
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                      useWebSearch
                        ? 'bg-ui-accent text-ui-accent-fg'
                        : 'bg-ui-card text-ui-muted'
                    }`}
                  >
                    {useWebSearch ? 'On' : 'Off'}
                  </span>
                </button>
              </div>

              {/* Saved Chat History */}
              <div className="space-y-2 border-t border-ui-border pt-4">
                <div className="flex items-center justify-between">
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-ui-muted">
                    <History className="h-3.5 w-3.5" />
                    Chat History
                  </p>
                  <span className="rounded-md bg-ui-subtle px-1.5 py-0.5 text-[10px] font-bold text-ui-muted tabular-nums">
                    {savedConversationCount}
                  </span>
                </div>

                {sortedHistory.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-ui-border px-3 py-4 text-center text-xs text-ui-muted">
                    No saved chats yet.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {sortedHistory.map((sess) => {
                      const isActive = sess.id === currentSessionId;
                      const confirming = confirmDeleteSessionId === sess.id;
                      const userTurnCount = sess.messages.filter(
                        (m) => m.role === 'user'
                      ).length;

                      return (
                        <div
                          key={sess.id}
                          className={`rounded-xl border transition-colors ${
                            isActive
                              ? 'border-ui-accent bg-ui-accent-soft/60'
                              : 'border-ui-border bg-ui-subtle/70 hover:border-ui-accent/70'
                          }`}
                        >
                          <div className="flex items-center gap-1 p-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenHistorySession(sess.id)}
                              className="min-w-0 flex-1 rounded-lg px-2 py-1.5 text-left"
                            >
                              <p
                                className={`truncate text-xs font-semibold ${
                                  isActive
                                    ? 'text-ui-accent-text'
                                    : 'text-ui-text'
                                }`}
                              >
                                {sess.title}
                              </p>
                              <p className="mt-0.5 text-[11px] text-ui-muted tabular-nums">
                                {userTurnCount === 0
                                  ? 'Active empty chat'
                                  : `${userTurnCount} ${userTurnCount === 1 ? 'prompt' : 'prompts'} · ${formatSessionTime(sess.updatedAt)}`}
                              </p>
                            </button>

                            {sess.messages.length > 0 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmDeleteSessionId((prev) =>
                                    prev === sess.id ? null : sess.id
                                  )
                                }
                                aria-label={`Delete chat ${sess.title}`}
                                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ui-muted transition-colors hover:bg-rose-500/15 hover:text-rose-500"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            ) : null}
                          </div>

                          {confirming ? (
                            <div className="flex items-center justify-between gap-2 border-t border-rose-300/60 px-2.5 py-2 text-[11px] dark:border-rose-800/60">
                              <span className="font-medium text-rose-700 dark:text-rose-300">
                                Delete this chat?
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteSession(sess.id);
                                    setConfirmDeleteSessionId(null);
                                  }}
                                  className="rounded-lg bg-rose-600 px-2 py-1 font-semibold text-white hover:bg-rose-700"
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmDeleteSessionId(null)
                                  }
                                  className="rounded-lg border border-ui-border bg-ui-card px-2 py-1 font-medium text-ui-text"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </aside>
        </div>
      ) : null}
    </section>
  );
}
