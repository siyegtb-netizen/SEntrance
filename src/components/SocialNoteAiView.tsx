import { useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Copy,
  Loader2,
  Plus,
  Send,
  Sparkles,
  Square,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { streamAiChatResponse } from '../services/aiChat';
import type { EsslceGrade, EsslceSubject, StudyNoteItem } from '../types/quiz';
import {
  buildOnlineDeepTeachPrompt,
  generateOfflineTeacherReply,
} from '../utils/offlineSocialTeacher';
import type { TeacherScope } from '../utils/offlineSocialTeacher';
import { FormattedAiText } from './FormattedAiText';

const SOCIAL_NOTE_AI_STORAGE_KEY = 's-entrance-quiz-social-note-ai-v1';

interface SocialNoteAiMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  sourceMode?: 'offline' | 'online';
  matchedGrade?: EsslceGrade | null;
  matchedSubject?: EsslceSubject | null;
  matchedUnitNumber?: number | null;
  matchedUnitLabel?: string | null;
  createdAt: number;
}

interface SocialNoteAiViewProps {
  activeGrade: EsslceGrade;
  activeSubject: EsslceSubject;
  activeUnitNumber: number;
  activeUnitTitle?: string;
  studentNotes: StudyNoteItem[];
  pendingPrompt: string | null;
  onConsumePendingPrompt: () => void;
  onSaveAsStudyNote: (input: {
    grade: EsslceGrade;
    subject: EsslceSubject;
    unitNumber: number;
    mainPoint: string;
    amharicExplanation: string;
  }) => void;
}

function loadSocialNoteAiMessages(): SocialNoteAiMessage[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SOCIAL_NOTE_AI_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (m): m is SocialNoteAiMessage =>
          Boolean(m) &&
          typeof m.id === 'string' &&
          (m.role === 'user' || m.role === 'model') &&
          typeof m.text === 'string'
      )
      .slice(-40);
  } catch {
    return [];
  }
}

function saveSocialNoteAiMessages(msgs: SocialNoteAiMessage[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      SOCIAL_NOTE_AI_STORAGE_KEY,
      JSON.stringify(msgs.slice(-40))
    );
  } catch {
    // ignore quota errors
  }
}

function extractConciseNoteFromAi(
  prompt: string,
  reply: string
): { mainPoint: string; details: string } {
  const cleanPrompt = prompt.trim().replace(/\s+/g, ' ');
  const cleanedLines = reply
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('*Offline lesson built'));

  const heading = cleanedLines.find((l) => l.startsWith('### '));
  const mainPoint = heading
    ? heading.replace(/^###\s+/, '').slice(0, 200)
    : cleanPrompt.slice(0, 180) || 'Social Note AI Lesson';

  const body = cleanedLines
    .filter((l) => !l.startsWith('### '))
    .join('\n')
    .replace(/\*\*/g, '')
    .trim();

  return {
    mainPoint,
    details: body.slice(0, 1200),
  };
}

export function SocialNoteAiView({
  activeGrade,
  activeSubject,
  activeUnitNumber,
  activeUnitTitle,
  studentNotes,
  pendingPrompt,
  onConsumePendingPrompt,
  onSaveAsStudyNote,
}: SocialNoteAiViewProps) {
  const [messages, setMessages] = useState<SocialNoteAiMessage[]>(
    loadSocialNoteAiMessages
  );
  const [input, setInput] = useState('');
  const [lockToUnit, setLockToUnit] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState<{
    id: string;
    text: string;
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const bufferRef = useRef('');
  const lastPendingSentRef = useRef<string | null>(null);

  useEffect(() => {
    saveSocialNoteAiMessages(messages);
  }, [messages]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: isStreaming ? 'auto' : 'smooth',
      block: 'end',
    });
  }, [messages.length, streamingText?.text.length, isStreaming]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const currentScope: TeacherScope | undefined = lockToUnit
    ? {
        grade: activeGrade,
        subject: activeSubject,
        unitNumber: activeUnitNumber,
      }
    : undefined;

  const sendMessage = async (
    rawText: string,
    opts?: { forceOnline?: boolean; scopeOverride?: TeacherScope }
  ) => {
    const cleanText = rawText.trim();
    if (!cleanText || isStreaming) return;

    const scopeToUse = opts?.scopeOverride ?? currentScope;
    const onlineNow =
      typeof navigator !== 'undefined' ? navigator.onLine : isOnline;

    const userMsg: SocialNoteAiMessage = {
      id: `snai_u_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      text: cleanText,
      createdAt: Date.now(),
    };

    const offlineResult = generateOfflineTeacherReply(
      cleanText,
      scopeToUse,
      studentNotes
    );

    const modelId = `snai_m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    // 1. Offline automatically: immediately teach with full Grade 9–12 knowledge & worked examples!
    if (!onlineNow && !opts?.forceOnline) {
      const offlineMsg: SocialNoteAiMessage = {
        id: modelId,
        role: 'model',
        text: offlineResult.text,
        sourceMode: 'offline',
        matchedGrade: offlineResult.match.grade,
        matchedSubject: offlineResult.match.subject,
        matchedUnitNumber: offlineResult.match.unit?.unitNumber ?? null,
        matchedUnitLabel: offlineResult.matchedUnitLabel,
        createdAt: Date.now(),
      };
      setMessages((prev) => [...prev, userMsg, offlineMsg]);
      setInput('');
      return;
    }

    // 2. Online: stream richer, deeper teaching grounded with the matched G9–12 unit context
    const placeholder: SocialNoteAiMessage = {
      id: modelId,
      role: 'model',
      text: '',
      sourceMode: 'online',
      matchedGrade: offlineResult.match.grade,
      matchedSubject: offlineResult.match.subject,
      matchedUnitNumber: offlineResult.match.unit?.unitNumber ?? null,
      matchedUnitLabel: offlineResult.matchedUnitLabel,
      createdAt: Date.now(),
    };

    setMessages((prev) => [...prev, userMsg, placeholder]);
    setInput('');
    setIsStreaming(true);
    bufferRef.current = '';
    setStreamingText({ id: modelId, text: '' });

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const groundedPrompt = buildOnlineDeepTeachPrompt(
      cleanText,
      offlineResult.match,
      scopeToUse
    );

    const apiHistory = [
      ...messages
        .filter((m) => m.text.trim().length > 0)
        .slice(-10)
        .map((m) => ({ role: m.role, text: m.text })),
      { role: 'user' as const, text: groundedPrompt },
    ];

    try {
      await streamAiChatResponse({
        messages: apiHistory,
        useWebSearch: false,
        specialistContext: {
          focusSubject: offlineResult.match.subject ?? 'all',
          focusMode: 'general',
        },
        signal: controller.signal,
        onChunk: (delta) => {
          bufferRef.current += delta;
          setStreamingText({ id: modelId, text: bufferRef.current });
        },
      });

      const finalText = bufferRef.current.trim();
      if (finalText) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === modelId
              ? { ...m, text: finalText, sourceMode: 'online' }
              : m
          )
        );
      } else {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === modelId
              ? { ...m, text: offlineResult.text, sourceMode: 'offline' }
              : m
          )
        );
      }
    } catch {
      // Seamless automatic fallback to Offline Teacher if internet drops or request fails
      const partial = bufferRef.current.trim();
      setMessages((prev) =>
        prev.map((m) =>
          m.id === modelId
            ? {
                ...m,
                text: partial || offlineResult.text,
                sourceMode: partial ? 'online' : 'offline',
              }
            : m
        )
      );
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setStreamingText(null);
      setIsStreaming(false);
    }
  };

  useEffect(() => {
    if (
      pendingPrompt &&
      pendingPrompt.trim() &&
      lastPendingSentRef.current !== pendingPrompt
    ) {
      lastPendingSentRef.current = pendingPrompt;
      const toSend = pendingPrompt.trim();
      setLockToUnit(true);
      onConsumePendingPrompt();
      void sendMessage(toSend, {
        scopeOverride: {
          grade: activeGrade,
          subject: activeSubject,
          unitNumber: activeUnitNumber,
        },
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPrompt]);

  const handleTeachDeeperOnline = (modelIndex: number, modelMsg: SocialNoteAiMessage) => {
    let promptText = modelMsg.matchedUnitLabel
      ? `Teach me ${modelMsg.matchedUnitLabel} in greater depth with more examples.`
      : '';
    for (let i = modelIndex - 1; i >= 0; i--) {
      if (messages[i]?.role === 'user') {
        promptText = `Teach me in greater depth with more clear examples: ${messages[i].text}`;
        break;
      }
    }
    if (!promptText) return;
    void sendMessage(promptText, { forceOnline: true });
  };

  const handleSaveReplyToNote = (
    modelIndex: number,
    modelMsg: SocialNoteAiMessage
  ) => {
    let userPrompt = '';
    for (let i = modelIndex - 1; i >= 0; i--) {
      if (messages[i]?.role === 'user') {
        userPrompt = messages[i].text;
        break;
      }
    }
    const { mainPoint, details } = extractConciseNoteFromAi(
      userPrompt,
      modelMsg.text
    );
    const targetGrade = modelMsg.matchedGrade ?? activeGrade;
    const targetSubject = modelMsg.matchedSubject ?? activeSubject;
    const targetUnit = modelMsg.matchedUnitNumber ?? activeUnitNumber;

    onSaveAsStudyNote({
      grade: targetGrade,
      subject: targetSubject,
      unitNumber: targetUnit,
      mainPoint,
      amharicExplanation: details,
    });
    setSavedId(modelMsg.id);
    window.setTimeout(() => {
      setSavedId((prev) => (prev === modelMsg.id ? null : prev));
    }, 2000);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleNewChat = () => {
    abortRef.current?.abort();
    setStreamingText(null);
    setIsStreaming(false);
    setMessages([]);
    setInput('');
  };

  const quickTeachPrompts = [
    `Teach Grade ${activeGrade} ${activeSubject} Unit ${activeUnitNumber}`,
    'Explain Battle of Adwa with examples',
    'Explain Inflation & Fiscal Policy',
    'Ethiopian Agro-Climatic Zones',
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* Pinned Header Bar */}
      <div className="shrink-0 border-b border-white/10 bg-[#12161F]/95 px-3.5 py-2.5 backdrop-blur-md sm:px-5">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-display text-base font-bold text-white sm:text-lg">
                Social Note AI
              </h1>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  isOnline
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-amber-500/15 text-amber-300'
                }`}
              >
                {isOnline ? (
                  <>
                    <Wifi className="h-3 w-3" />
                    <span>Online</span>
                  </>
                ) : (
                  <>
                    <WifiOff className="h-3 w-3" />
                    <span>Offline</span>
                  </>
                )}
              </span>
            </div>
            <p className="truncate text-[11px] text-slate-400">
              {isOnline
                ? 'Deep teaching across Grades 9–12 (offline fallback built in)'
                : 'Built-in Grades 9–12 History, Geography & Economics teacher'}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setLockToUnit((prev) => !prev)}
              aria-pressed={lockToUnit}
              title={
                activeUnitTitle
                  ? `Toggle scope: ${activeUnitTitle}`
                  : 'Toggle Grade/Unit scope'
              }
              className={`min-h-[34px] rounded-full border px-2.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                lockToUnit
                  ? 'border-[#EF4444] bg-[#EF4444]/15 text-red-300'
                  : 'border-white/12 bg-[#1E2430] text-slate-300 hover:border-white/25'
              }`}
            >
              {lockToUnit
                ? `G${activeGrade} U${activeUnitNumber}`
                : 'All 9–12'}
            </button>

            {messages.length > 0 ? (
              <button
                type="button"
                onClick={handleNewChat}
                aria-label="New Social Note AI chat"
                title="New Chat"
                className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-full border border-white/12 bg-[#1E2430] text-slate-200 transition-colors hover:border-[#EF4444] hover:text-white"
              >
                <Plus className="h-4 w-4" />
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Scrollable Lesson Feed */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3.5 py-4 sm:px-5">
        <div className="mx-auto max-w-2xl space-y-4">
          {messages.length === 0 ? (
            <div className="rounded-3xl bg-[#12161F]/80 px-4 py-8 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#EF4444] text-white shadow-[0_0_20px_rgba(239,68,68,0.55)]">
                <Sparkles className="h-5 w-5" />
              </div>
              <p className="font-display text-base font-bold text-white">
                Grades 9–12 Social Science Teacher
              </p>
              <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-slate-300">
                Teaches automatically offline with syllabus knowledge &amp;
                examples. Connects online automatically for even deeper
                teaching.
              </p>

              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {quickTeachPrompts.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => void sendMessage(sample)}
                    className="rounded-full border border-white/12 bg-[#1E2430]/90 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-[#EF4444] hover:text-white"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {messages.map((msg, idx) => {
            if (msg.role === 'user') {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[88%] rounded-2xl bg-[#EF4444] px-4 py-2.5 text-sm leading-relaxed text-white shadow-sm sm:max-w-[78%]">
                    <p className="whitespace-pre-wrap">{msg.text}</p>
                  </div>
                </div>
              );
            }

            const isLive = streamingText?.id === msg.id;
            const displayText = isLive ? streamingText.text : msg.text;
            const isOfflineReply = msg.sourceMode === 'offline';

            return (
              <div key={msg.id} className="space-y-2 rounded-2xl bg-[#1E2430]/85 p-4 border border-white/10">
                <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wide">
                  <span
                    className={
                      isOfflineReply ? 'text-amber-300' : 'text-emerald-300'
                    }
                  >
                    {isOfflineReply
                      ? 'Offline Teacher · Grades 9–12'
                      : 'Online Deep Teach'}
                  </span>
                  {msg.matchedUnitLabel ? (
                    <span className="truncate text-slate-400">
                      {msg.matchedUnitLabel}
                    </span>
                  ) : null}
                </div>

                {displayText ? (
                  <div className="text-slate-100">
                    <FormattedAiText text={displayText} />
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-xs text-slate-300">
                    <Loader2 className="h-4 w-4 animate-spin text-[#EF4444]" />
                    <span>Teaching...</span>
                  </div>
                )}

                {displayText && !isLive ? (
                  <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-2.5">
                    <button
                      type="button"
                      onClick={() => handleSaveReplyToNote(idx, msg)}
                      className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-white/15 bg-[#12161F]/70 px-2.5 text-[11px] font-semibold text-slate-200 transition-colors hover:border-[#EF4444] hover:text-white"
                    >
                      {savedId === msg.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                          <span className="text-emerald-300">
                            Saved to Note
                          </span>
                        </>
                      ) : (
                        <>
                          <BookmarkPlus className="h-3.5 w-3.5 text-[#EF4444]" />
                          <span>Save to Note</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleCopy(msg.id, displayText)}
                      className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-white/15 bg-[#12161F]/70 px-2.5 text-[11px] font-semibold text-slate-300 transition-colors hover:text-white"
                    >
                      {copiedId === msg.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>

                    {isOfflineReply && isOnline ? (
                      <button
                        type="button"
                        onClick={() => handleTeachDeeperOnline(idx, msg)}
                        disabled={isStreaming}
                        className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 text-[11px] font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/25 disabled:opacity-50"
                      >
                        <Sparkles className="h-3 w-3" />
                        <span>Teach Deeper Online</span>
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })}

          <div ref={bottomRef} />
        </div>
      </div>

      {/* Pinned Composer Right Above Bottom Nav */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(input);
        }}
        className="shrink-0 border-t border-white/10 bg-[#12161F]/95 px-3 py-2.5 backdrop-blur-md sm:px-5"
      >
        <div className="mx-auto flex max-w-2xl items-end gap-2">
          <textarea
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                if (!isStreaming) void sendMessage(input);
              }
            }}
            placeholder={
              isOnline
                ? 'Ask any Grade 9–12 topic (English or Amharic)...'
                : 'Ask offline (History, Geography, Economics)...'
            }
            className="min-h-[44px] max-h-[110px] flex-1 resize-none rounded-2xl border border-white/15 bg-[#1E2430] px-4 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-[#EF4444] focus:outline-none"
          />

          {isStreaming ? (
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              aria-label="Stop generating"
              className="inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full border border-[#EF4444] bg-[#EF4444]/15 text-[#EF4444]"
            >
              <Square className="h-4 w-4 fill-current" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              aria-label="Send message"
              className="inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full bg-[#EF4444] text-white shadow-[0_0_16px_rgba(239,68,68,0.5)] transition-colors hover:bg-red-500 disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
