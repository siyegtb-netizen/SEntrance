import { apiUrl } from './apiUrl';
import type {
  AiChatMessage,
  AiChatSpecialistContext,
  OnlineSearchSource,
  QuestionChatContext,
} from '../types/quiz';

const AI_CHAT_STORAGE_KEY = 's-entrance-quiz-ai-chat-v1';
const MAX_SAVED_MESSAGES = 40;
const RETRY_DELAYS_MS = [150];

export function loadSavedAiChat(): AiChatMessage[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(AI_CHAT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (m): m is AiChatMessage =>
        Boolean(m) &&
        typeof m.id === 'string' &&
        (m.role === 'user' || m.role === 'model') &&
        typeof m.text === 'string'
    );
  } catch {
    return [];
  }
}

export function saveAiChat(messages: AiChatMessage[]): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = messages.slice(-MAX_SAVED_MESSAGES);
    localStorage.setItem(AI_CHAT_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors
  }
}

function isRetryableChatError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /\b429\b|quota|RESOURCE_EXHAUSTED|\b503\b|high traffic|high demand|overloaded|UNAVAILABLE|timed?\s*out|Failed to fetch|NetworkError|network|500|502|504/i.test(
    msg
  );
}

function sleepAbortable(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      resolve();
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

async function runSingleStreamAttempt(params: {
  messages: Array<{ role: 'user' | 'model'; text: string }>;
  useWebSearch: boolean;
  questionContext?: QuestionChatContext;
  specialistContext?: AiChatSpecialistContext;
  signal?: AbortSignal;
  onChunk: (deltaText: string) => void;
  onSources?: (sources: OnlineSearchSource[]) => void;
}): Promise<string> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('Offline: no internet connection. HTTP status unavailable.');
  }

  const response = await fetch(apiUrl('/api/gemini/chat-stream'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: params.messages,
      useWebSearch: params.useWebSearch,
      ...(params.questionContext ? { questionContext: params.questionContext } : {}),
      ...(params.specialistContext ? { specialistContext: params.specialistContext } : {}),
    }),
    signal: params.signal,
  });

  if (!response.ok) {
    let errorMessage = '';
    try {
      const responseText = await response.text();
      if (responseText) {
        try {
          const errData = JSON.parse(responseText) as { error?: string; message?: string };
          errorMessage = errData?.error || errData?.message || responseText;
        } catch {
          errorMessage = responseText;
        }
      }
    } catch {
      // Keep the HTTP status even if the response body cannot be read.
    }
    throw new Error(
      `HTTP ${response.status} ${response.statusText}: ${errorMessage || 'Request failed without an error body.'}`.trim()
    );
  }

  if (!response.body) {
    throw new Error(`HTTP ${response.status} ${response.statusText}: streaming response body is unavailable.`.trim());
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';

  const processLine = (line: string) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith(':')) return;
    const jsonPayload = trimmed.startsWith('data:')
      ? trimmed.slice(5).trim()
      : trimmed;
    if (!jsonPayload || jsonPayload === '[DONE]') return;

    let event: {
      type?: string;
      text?: string;
      sources?: OnlineSearchSource[];
      error?: string;
    };
    try {
      event = JSON.parse(jsonPayload) as typeof event;
    } catch {
      return;
    }

    if (event.type === 'chunk' && typeof event.text === 'string') {
      fullText += event.text;
      params.onChunk(event.text);
    } else if (
      event.type === 'sources' &&
      Array.isArray(event.sources) &&
      params.onSources
    ) {
      params.onSources(event.sources);
    } else if (event.type === 'error') {
      throw new Error(`HTTP ${response.status} ${response.statusText} (stream error): ${event.error || 'AI service returned an error.'}`.trim());
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let newlineIndex = buffer.indexOf('\n');
    while (newlineIndex !== -1) {
      const line = buffer.slice(0, newlineIndex);
      buffer = buffer.slice(newlineIndex + 1);
      processLine(line);
      newlineIndex = buffer.indexOf('\n');
    }
  }

  if (buffer.trim()) {
    processLine(buffer);
  }

  return fullText;
}

export async function streamAiChatResponse(params: {
  messages: Array<{ role: 'user' | 'model'; text: string }>;
  useWebSearch: boolean;
  questionContext?: QuestionChatContext;
  specialistContext?: AiChatSpecialistContext;
  signal?: AbortSignal;
  onChunk: (deltaText: string) => void;
  onSources?: (sources: OnlineSearchSource[]) => void;
}): Promise<string> {
  let receivedAnyText = false;
  let lastErr: unknown = null;

  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    if (params.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    try {
      return await runSingleStreamAttempt({
        ...params,
        onChunk: (delta) => {
          receivedAnyText = true;
          params.onChunk(delta);
        },
      });
    } catch (err) {
      lastErr = err;
      if (
        params.signal?.aborted ||
        receivedAnyText ||
        attempt >= RETRY_DELAYS_MS.length ||
        !isRetryableChatError(err)
      ) {
        break;
      }
      await sleepAbortable(RETRY_DELAYS_MS[attempt], params.signal);
    }
  }

  throw lastErr instanceof Error
    ? lastErr
    : new Error('Unable to reach AI right now.');
}
