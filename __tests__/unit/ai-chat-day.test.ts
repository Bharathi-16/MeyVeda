import { describe, expect, it } from "vitest";

import { aiChatStorageKey, isStaleAiChatKey, istDay } from "@/shared/ai/chat-day";

describe("AI chat IST day", () => {
  it("switches day at midnight IST, not UTC", () => {
    // 18:29 UTC = 23:59 IST on 24 Nov; 18:30 UTC = 00:00 IST on 25 Nov.
    expect(istDay(Date.UTC(2026, 10, 24, 18, 29))).toBe("2026-11-24");
    expect(istDay(Date.UTC(2026, 10, 24, 18, 30))).toBe("2026-11-25");
  });

  it("keys chats per user and per day", () => {
    expect(aiChatStorageKey("u1", "2026-11-24")).toBe("yc-ai-chat:u1:2026-11-24");
    expect(isStaleAiChatKey("yc-ai-chat:u1:2026-11-23", "2026-11-24")).toBe(true);
    expect(isStaleAiChatKey("yc-ai-chat:u1:2026-11-24", "2026-11-24")).toBe(false);
    expect(isStaleAiChatKey("other-key", "2026-11-24")).toBe(false);
  });
});
