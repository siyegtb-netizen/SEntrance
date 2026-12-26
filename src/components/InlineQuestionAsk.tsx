import { useEffect, useRef, useState } from 'react';
import { Loader2, Send, Sparkles, Square, X } from 'lucide-react';
import { streamAiChatResponse } from '../services/aiChat';
import type { OptionKey, QuestionChatContext, QuizQuestion } from '../types/quiz';
import { formatQuestionSource } from '../utils/formatSource';
import { FormattedAiText } from './FormattedAiText';

interface InlineTurn {
  id: string;
  userText: string;
  modelText: string;
}

const MAX_CACHED_THREADS = 80;
const threadCache = new Map<string, InlineTurn[]>();

function readThreadCache(key: string): InlineTurn[] {
  return threadCache.get(key) ?? [];
}

function writeThreadCache(key: string, turns: InlineTurn[]) {
  if (turns.length === 0) {
    threadCache.delete(key);
    return;
  }
  if (threadCache.has(key)) {
    threadCache.delete(key);
  } else if (threadCache.size >= MAX_CACHED_THREADS) {
    const oldestKey = threadCache.keys().next().value;
    if (oldestKey !== undefined) {
      threadCache.delete(oldestKey);
    }
  }
  threadCache.set(key, turns);
}

interface InlineQuestionAskProps {
  question: QuizQuestion;
  selectedOption?: OptionKey | null;
  revealAnswer?: boolean;
  questionIdentity?: string;
  compact?: boolean;
}

export function InlineQuestionAsk({
  question,
  selectedOption = null,
  revealAnswer = true,
  questionIdentity,
  compact = false,
}: InlineQuestionAskProps) {
  const threadKey =
    questionIdentity || `${question.id}::${question.question.slice(0, 64)}`;

  const [input, setInput] = useState('');
  const [turns, setTurns] = useState<InlineTurn[]>(() =>
    readThreadCache(threadKey)
  );
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingTurn, setStreamingTurn] = useState<InlineTurn | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const rafRef = useRef<number | null>(null);
  const bufferRef = useRef<string>('');

  useEffect(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    bufferRef.current = '';
    setIsStreaming(false);
    setStreamingTurn(null);
    setErrorMsg(null);
    setInput('');
    setTurns(readThreadCache(threadKey));
  }, [threadKey]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const handleSubmit = async (rawPrompt?: string) => {
    const text = (rawPrompt ?? input).trim();
    if (!text || isStreaming) return;

    setErrorMsg(null);
    setInput('');

    const turnId = `iq_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const priorTurns = turns;
    const initialTurn: InlineTurn = { id: turnId, userText: text, modelText: '' };

    bufferRef.current = '';
    setIsStreaming(true);
    setStreamingTurn(initialTurn);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    let flushedFirst = false;
    const flushStreaming = () => {
      if (!flushedFirst) {
        flushedFirst = true;
        if (rafRef.current !== null) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        setStreamingTurn({
          id: turnId,
          userText: text,
          modelText: bufferRef.current,
        });
        return;
      }
      if (rafRef.current !== null) return;
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        setStreamingTurn({
          id: turnId,
          userText: text,
          modelText: bufferRef.current,
        });
      });
    };

    const questionContext: QuestionChatContext = {
      question: question.question,
      options: question.options,
      subtopic: question.subtopic,
      sourceLabel: formatQuestionSource(question.source),
      selectedOption,
      correctOption: revealAnswer ? question.correctOption : undefined,
      correctOptionText: revealAnswer
        ? question.correctOptionText || question.options[question.correctOption]
        : undefined,
      explanation: revealAnswer ? question.explanation : undefined,
      revealAnswer,
    };

    const historyMessages: Array<{ role: 'user' | 'model'; text: string }> = [];
    for (const prev of priorTurns.slice(-3)) {
      if (prev.userText.trim()) {
        historyMessages.push({ role: 'user', text: prev.userText });
      }
      if (prev.modelText.trim()) {
        historyMessages.push({ role: 'model', text: prev.modelText });
      }
    }
    historyMessages.push({ role: 'user', text });

    try {
      await streamAiChatResponse({
        messages: historyMessages,
        useWebSearch: false,
        questionContext,
        signal: controller.signal,
        onChunk: (delta) => {
          bufferRef.current += delta;
          flushStreaming();
        },
      });

      const finalAnswer = bufferRef.current.trim();
      if (finalAnswer) {
        const nextTurns = [
          ...priorTurns,
          { id: turnId, userText: text, modelText: finalAnswer },
        ];
        setTurns(nextTurns);
        writeThreadCache(threadKey, nextTurns);
      }
    } catch (err) {
      const partial = bufferRef.current.trim();
      if (partial) {
        const nextTurns = [
          ...priorTurns,
          { id: turnId, userText: text, modelText: partial },
        ];
        setTurns(nextTurns);
        writeThreadCache(threadKey, nextTurns);
      } else if (!controller.signal.aborted) {
        const msg =
          typeof navigator !== 'undefined' && !navigator.onLine
            ? 'Offline: connect to ask AI about this question.'
            : err instanceof Error
              ? err.message
              : 'Could not reach AI right now.';
        setErrorMsg(msg);
      }
    } finally {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setStreamingTurn(null);
      setIsStreaming(false);
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
  };

  const handleClear = () => {
    abortRef.current?.abort();
    setTurns([]);
    setStreamingTurn(null);
    setErrorMsg(null);
    setIsStreaming(false);
    writeThreadCache(threadKey, []);
  };

  const displayedTurns = streamingTurn ? [...turns, streamingTurn] : turns;

  return (
    <div
      className={
        compact
          ? 'mt-2.5 rounded-xl border border-ui-border bg-ui-card/75 p-2.5'
          : 'rounded-xl border border-ui-border bg-ui-subtle/75 p-3'
      }
      onClick={(e) => e.stopPropagation()}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSubmit();
        }}
        className="flex items-center gap-1.5"
      >
        <div className="relative flex min-w-0 flex-1 items-center">
          <Sparkles className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-ui-accent-text" />
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void handleSubmit();
              }
            }}
            placeholder="Confused on this question? Ask AI..."
            aria-label="Ask AI about this question"
            className={`w-full rounded-lg border border-ui-border bg-ui-card pr-2.5 pl-8 text-ui-text placeholder:text-ui-muted/75 focus:border-ui-accent focus:outline-none ${
              compact ? 'min-h-[34px] text-xs' : 'min-h-[38px] text-xs sm:text-sm'
            }`}
          />
        </div>

        {isStreaming ? (
          <button
            type="button"
            onClick={handleStop}
            aria-label="Stop AI reply"
            className={`inline-flex shrink-0 items-center gap-1 rounded-lg border border-ui-accent bg-ui-accent-soft px-2.5 text-xs font-semibold text-ui-accent-text transition-colors hover:bg-ui-accent hover:text-ui-accent-fg ${
              compact ? 'min-h-[34px]' : 'min-h-[38px]'
            }`}
          >
            <Square className="h-3 w-3 fill-current" />
            <span>Stop</span>
          </button>
        ) : (
          <button
            type="submit"
            disabled={!input.trim()}
            aria-label="Send question to AI"
            className={`inline-flex shrink-0 items-center gap-1 rounded-lg bg-ui-accent px-3 text-xs font-semibold text-ui-accent-fg transition-colors hover:bg-ui-accent-hover disabled:cursor-not-allowed disabled:opacity-45 ${
              compact ? 'min-h-[34px]' : 'min-h-[38px]'
            }`}
          >
            <Send className="h-3 w-3" />
            <span>Ask</span>
          </button>
        )}

        {displayedTurns.length > 0 && !isStreaming ? (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear inline AI answer"
            title="Clear"
            className={`inline-flex shrink-0 items-center justify-center rounded-lg border border-ui-border bg-ui-card text-ui-muted transition-colors hover:border-ui-accent hover:text-ui-text ${
              compact ? 'h-[34px] w-[34px]' : 'h-[38px] w-[38px]'
            }`}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </form>

      {errorMsg ? (
        <p className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400">
          {errorMsg}
        </p>
      ) : null}

      {displayedTurns.length > 0 ? (
        <div className="mt-2.5 space-y-2 border-t border-ui-border pt-2.5">
          {displayedTurns.map((turn) => (
            <div key={turn.id} className="space-y-1">
              <p className="text-[11px] font-semibold text-ui-accent-text">
                You: <span className="font-medium text-ui-text">{turn.userText}</span>
              </p>
              {turn.modelText ? (
                <div className="rounded-lg border border-ui-border bg-ui-card px-2.5 py-2">
                  <FormattedAiText text={turn.modelText} compact />
                </div>
              ) : (
                <div className="flex items-center gap-1.5 px-1 text-xs text-ui-muted">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-ui-accent-text" />
                  <span>Answering...</span>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
