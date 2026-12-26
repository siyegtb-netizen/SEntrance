import type {
  AiChatMessage,
  AiChatSession,
  SocialScienceChatMode,
  SocialScienceFocusSubject,
} from '../types/quiz';

const AI_CHAT_SESSIONS_KEY = 's-entrance-quiz-ai-chat-sessions-v2';
const ACTIVE_AI_CHAT_SESSION_KEY = 's-entrance-quiz-ai-chat-active-id-v2';
const LEGACY_AI_CHAT_KEY = 's-entrance-quiz-ai-chat-v1';

const MAX_SAVED_SESSIONS = 50;
const MAX_MESSAGES_PER_SESSION = 60;

const VALID_SUBJECTS = new Set<SocialScienceFocusSubject>([
  'all',
  'History',
  'Geography',
  'Economics',
  'English & SAT',
]);

const VALID_MODES = new Set<SocialScienceChatMode>([
  'general',
  'predict-2019',
  'question-style',
  'reading-guide',
  'exam-advice',
]);

export function deriveChatTitle(messages: AiChatMessage[]): string {
  const firstUser = messages.find(
    (m) => m.role === 'user' && m.text.trim().length > 0
  );
  if (!firstUser) return 'New Chat';
  const compact = firstUser.text.trim().replace(/\s+/g, ' ');
  return compact.length > 52 ? `${compact.slice(0, 49).trimEnd()}...` : compact;
}

export function createEmptyChatSession(overrides?: {
  focusSubject?: SocialScienceFocusSubject;
  focusMode?: SocialScienceChatMode;
}): AiChatSession {
  const now = Date.now();
  return {
    id: `chat_sess_${now}_${Math.random().toString(36).slice(2, 7)}`,
    title: 'New Chat',
    messages: [],
    focusSubject:
      overrides?.focusSubject && VALID_SUBJECTS.has(overrides.focusSubject)
        ? overrides.focusSubject
        : 'all',
    focusMode:
      overrides?.focusMode && VALID_MODES.has(overrides.focusMode)
        ? overrides.focusMode
        : 'general',
    createdAt: now,
    updatedAt: now,
  };
}

function sanitizeMessages(raw: unknown): AiChatMessage[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (m): m is AiChatMessage =>
        Boolean(m) &&
        typeof m === 'object' &&
        typeof (m as AiChatMessage).id === 'string' &&
        ((m as AiChatMessage).role === 'user' ||
          (m as AiChatMessage).role === 'model') &&
        typeof (m as AiChatMessage).text === 'string'
    )
    .slice(-MAX_MESSAGES_PER_SESSION);
}

function sanitizeSession(raw: unknown): AiChatSession | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<AiChatSession>;
  if (typeof obj.id !== 'string' || !obj.id.trim()) return null;

  const messages = sanitizeMessages(obj.messages);
  const now = Date.now();
  const focusSubject: SocialScienceFocusSubject =
    obj.focusSubject && VALID_SUBJECTS.has(obj.focusSubject)
      ? obj.focusSubject
      : 'all';
  const focusMode: SocialScienceChatMode =
    obj.focusMode && VALID_MODES.has(obj.focusMode) ? obj.focusMode : 'general';
  const createdAt =
    typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt)
      ? obj.createdAt
      : now;
  const updatedAt =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
      ? obj.updatedAt
      : createdAt;
  const title =
    typeof obj.title === 'string' && obj.title.trim().length > 0
      ? obj.title.trim()
      : deriveChatTitle(messages);

  return {
    id: obj.id,
    title,
    messages,
    focusSubject,
    focusMode,
    createdAt,
    updatedAt,
  };
}

export function loadAiChatState(): {
  sessions: AiChatSession[];
  activeSessionId: string;
} {
  if (typeof window === 'undefined') {
    const fallback = createEmptyChatSession();
    return { sessions: [fallback], activeSessionId: fallback.id };
  }

  let sessions: AiChatSession[] = [];
  try {
    const raw = localStorage.getItem(AI_CHAT_SESSIONS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        sessions = parsed
          .map(sanitizeSession)
          .filter((s): s is AiChatSession => Boolean(s));
      }
    }
  } catch {
    sessions = [];
  }

  // One-time seamless migration from legacy single-chat storage
  if (sessions.length === 0) {
    try {
      const legacyRaw = localStorage.getItem(LEGACY_AI_CHAT_KEY);
      if (legacyRaw) {
        const legacyMessages = sanitizeMessages(JSON.parse(legacyRaw));
        if (legacyMessages.length > 0) {
          const lastTs =
            legacyMessages[legacyMessages.length - 1]?.createdAt || Date.now();
          const firstTs = legacyMessages[0]?.createdAt || lastTs;
          const migrated: AiChatSession = {
            id: `chat_sess_${firstTs}_legacy`,
            title: deriveChatTitle(legacyMessages),
            messages: legacyMessages,
            focusSubject: 'all',
            focusMode: 'general',
            createdAt: firstTs,
            updatedAt: lastTs,
          };
          sessions = [migrated];
          saveAiChatSessions(sessions);
          saveActiveAiChatSessionId(migrated.id);
          return { sessions, activeSessionId: migrated.id };
        }
      }
    } catch {
      // Ignore legacy migration errors
    }
  }

  if (sessions.length === 0) {
    const initial = createEmptyChatSession();
    return { sessions: [initial], activeSessionId: initial.id };
  }

  let savedActiveId: string | null = null;
  try {
    savedActiveId = localStorage.getItem(ACTIVE_AI_CHAT_SESSION_KEY);
  } catch {
    savedActiveId = null;
  }

  if (savedActiveId && sessions.some((s) => s.id === savedActiveId)) {
    return { sessions, activeSessionId: savedActiveId };
  }

  const sorted = [...sessions].sort((a, b) => b.updatedAt - a.updatedAt);
  const preferred =
    sorted.find((s) => s.messages.length > 0) ?? sorted[0];
  return { sessions, activeSessionId: preferred.id };
}

export function saveAiChatSessions(sessions: AiChatSession[]): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = [...sessions]
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, MAX_SAVED_SESSIONS)
      .map((s) => ({
        ...s,
        messages: s.messages.slice(-MAX_MESSAGES_PER_SESSION),
      }));
    localStorage.setItem(AI_CHAT_SESSIONS_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors
  }
}

export function saveActiveAiChatSessionId(sessionId: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(ACTIVE_AI_CHAT_SESSION_KEY, sessionId);
  } catch {
    // Ignore storage quota errors
  }
}
