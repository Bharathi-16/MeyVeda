/**
 * AI chat history is kept per user for one Indian Standard Time day
 * (12:00 AM → 12:00 AM IST), whatever time zone the device is in.
 */

const IST_DAY = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** YYYY-MM-DD of `now` in IST. */
export function istDay(now: number | Date = Date.now()): string {
  return IST_DAY.format(typeof now === "number" ? new Date(now) : now);
}

export const AI_CHAT_STORAGE_PREFIX = "yc-ai-chat:";

/** Browser storage key for one user's chat on one IST day. */
export function aiChatStorageKey(userId: string, day: string): string {
  return `${AI_CHAT_STORAGE_PREFIX}${userId}:${day}`;
}

/** True for any stored chat that is not from `today` (safe to delete). */
export function isStaleAiChatKey(key: string, today: string): boolean {
  return key.startsWith(AI_CHAT_STORAGE_PREFIX) && !key.endsWith(`:${today}`);
}
