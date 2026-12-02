/**
 * Today's AI chats for one user, kept on the device for one IST day.
 * Pure helpers so the page stays simple and the rules are testable.
 */

export type ChatTurnLike = { role: "user" | "assistant"; content: string; at: number; error?: boolean };

export type StoredChat<T extends ChatTurnLike> = {
  id: string;
  title: string;
  startedAt: number;
  updatedAt: number;
  turns: T[];
};

export type DayChats<T extends ChatTurnLike> = {
  activeId: string | null;
  chats: StoredChat<T>[];
};

/** At most this many chats are kept per day; the least recently used goes first. */
export const MAX_CHATS_PER_DAY = 10;
/** Messages kept per chat. */
export const MAX_TURNS_PER_CHAT = 40;

export function chatTitle(turns: ChatTurnLike[]): string {
  const first = turns.find((t) => t.role === "user" && t.content.trim())?.content.trim() ?? "New chat";
  const oneLine = first.replace(/\s+/g, " ");
  return oneLine.length > 60 ? `${oneLine.slice(0, 57)}…` : oneLine;
}

/** Reads what is stored for the day; also accepts the older single-chat format (a plain turn array). */
export function parseDayChats<T extends ChatTurnLike>(raw: string | null, newId: () => string): DayChats<T> {
  if (!raw) return { activeId: null, chats: [] };
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      const turns = parsed as T[];
      if (turns.length === 0) return { activeId: null, chats: [] };
      const id = newId();
      return { activeId: id, chats: [toChat(id, turns)] };
    }
    const data = parsed as Partial<DayChats<T>>;
    const chats = Array.isArray(data.chats) ? data.chats.filter((c) => c && c.id && Array.isArray(c.turns)) : [];
    const activeId = chats.some((c) => c.id === data.activeId) ? (data.activeId as string) : null;
    return { activeId, chats };
  } catch {
    return { activeId: null, chats: [] };
  }
}

function toChat<T extends ChatTurnLike>(id: string, turns: T[]): StoredChat<T> {
  const kept = turns.slice(-MAX_TURNS_PER_CHAT);
  return {
    id,
    title: chatTitle(turns),
    startedAt: turns[0]?.at ?? 0,
    updatedAt: turns[turns.length - 1]?.at ?? 0,
    turns: kept,
  };
}

/**
 * The day's chat list with the open chat's latest messages merged in.
 * An open chat with no messages yet is not listed. Newest activity first,
 * capped at MAX_CHATS_PER_DAY (the open chat is never dropped).
 */
export function withActiveChat<T extends ChatTurnLike>(
  chats: StoredChat<T>[],
  activeId: string | null,
  turns: T[],
): StoredChat<T>[] {
  const others = chats.filter((c) => c.id !== activeId && c.turns.length > 0);
  const merged = activeId && turns.length > 0 ? [toChat(activeId, turns), ...others] : others;
  const sorted = merged.sort((a, b) => b.updatedAt - a.updatedAt);
  if (sorted.length <= MAX_CHATS_PER_DAY) return sorted;
  const kept = sorted.slice(0, MAX_CHATS_PER_DAY);
  const active = sorted.find((c) => c.id === activeId);
  if (active && !kept.includes(active)) kept[kept.length - 1] = active;
  return kept;
}
