import type { ChatMessageAction } from "@/components/chat/ChatInboxShell";

/** Doctor ↔ patient chat: unsend / delete for me / mark as unread. */
export async function runMessageAction(messageId: string, action: ChatMessageAction): Promise<void> {
  const response = await fetch("/api/message", {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messageId, action }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) throw new Error(result?.error || "Couldn't update the message");
}

/** Doctors' Community: unsend / delete for me. */
export async function runCommunityMessageAction(messageId: string, action: "unsend" | "deleteForMe"): Promise<void> {
  const response = await fetch("/api/community", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, payload: { messageId } }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) throw new Error(result?.error || "Couldn't update the message");
}

export const MESSAGE_ACTION_DONE: Record<ChatMessageAction, string> = {
  unsend: "Message unsent",
  deleteForMe: "Message deleted for you",
  markUnread: "Marked as unread",
};
