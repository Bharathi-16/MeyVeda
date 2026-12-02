import { describe, expect, it } from "vitest";

import { MAX_CHATS_PER_DAY, chatTitle, parseDayChats, withActiveChat, type StoredChat } from "@/shared/ai/chat-history";

type T = { role: "user" | "assistant"; content: string; at: number };
const q = (content: string, at: number): T => ({ role: "user", content, at });
const a = (content: string, at: number): T => ({ role: "assistant", content, at });
const chat = (id: string, at: number): StoredChat<T> => ({ id, title: id, startedAt: at, updatedAt: at, turns: [q(id, at)] });

describe("today's AI chats", () => {
  it("names a chat after its first question", () => {
    expect(chatTitle([q("  Explain   Amavata ", 1), a("…", 2)])).toBe("Explain Amavata");
    expect(chatTitle([q("x".repeat(80), 1)])).toHaveLength(58);
    expect(chatTitle([])).toBe("New chat");
  });

  it("keeps the previous chat when a new one is started", () => {
    const first = withActiveChat<T>([], "c1", [q("Guduchi?", 1), a("…", 2)]);
    // "New chat": nothing open yet, the first chat stays in the list.
    const afterNew = withActiveChat<T>(first, null, []);
    expect(afterNew.map((c) => c.id)).toEqual(["c1"]);
    const second = withActiveChat<T>(afterNew, "c2", [q("Amavata?", 5)]);
    expect(second.map((c) => c.id)).toEqual(["c2", "c1"]);
    expect(second[1].turns).toHaveLength(2);
  });

  it("caps the day at the limit, dropping the least recently used", () => {
    const many = Array.from({ length: MAX_CHATS_PER_DAY }, (_, i) => chat(`c${i}`, i + 1));
    const list = withActiveChat<T>(many, "new", [q("latest", 100)]);
    expect(list).toHaveLength(MAX_CHATS_PER_DAY);
    expect(list[0].id).toBe("new");
    expect(list.some((c) => c.id === "c0")).toBe(false);
  });

  it("reads the older single-chat format as one chat", () => {
    const data = parseDayChats<T>(JSON.stringify([q("old", 1)]), () => "legacy");
    expect(data).toMatchObject({ activeId: "legacy", chats: [{ id: "legacy", title: "old" }] });
    expect(parseDayChats<T>("not json", () => "x")).toEqual({ activeId: null, chats: [] });
  });
});
