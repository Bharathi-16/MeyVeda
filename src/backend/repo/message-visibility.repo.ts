import { createClient } from "@/shared/db/supabase.server";

/**
 * Shared bits for the message menu (Unsend / Delete for me) used by the
 * doctor ↔ patient chat ("bounded") and the doctors' Community.
 */
export type MessageSource = "bounded" | "community";

export const MESSAGE_ACTIONS_MIGRATION_HINT =
  "Message actions aren't set up yet. Run the 'message unsend / delete' migration in Supabase, then try again.";

/** Column/table missing because the migration hasn't been run yet. */
export function isMissingSchema(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return (
    error.code === "42703" ||
    error.code === "42P01" ||
    error.code === "PGRST204" ||
    error.code === "PGRST205" ||
    /unsent_at|message_hidden/.test(error.message ?? "")
  );
}

/** A message removed for everyone. Works before the migration (column absent = never unsent). */
export function isUnsent(row: { unsent_at?: string | null } | null | undefined): boolean {
  return Boolean(row?.unsent_at);
}

export class MessageVisibilityRepository {
  /** Messages this user deleted for themselves. Empty if the migration isn't run yet. */
  static async hiddenIds(userId: string | null | undefined, source: MessageSource): Promise<Set<string>> {
    if (!userId) return new Set();
    const { data, error } = await createClient()
      .from("message_hidden")
      .select("message_id")
      .eq("user_id", userId)
      .eq("source", source);
    if (error) {
      if (!isMissingSchema(error)) console.error("[MessageVisibility] hidden lookup failed:", error.message);
      return new Set();
    }
    return new Set((data ?? []).map((r: { message_id: string }) => r.message_id));
  }

  /** "Delete for me". */
  static async hide(userId: string, source: MessageSource, messageId: string): Promise<void> {
    const { error } = await createClient()
      .from("message_hidden")
      .upsert({ user_id: userId, source, message_id: messageId }, { onConflict: "user_id,source,message_id" });
    if (error) {
      if (isMissingSchema(error)) throw new Error(MESSAGE_ACTIONS_MIGRATION_HINT);
      console.error("[MessageVisibility] hide failed:", error.message);
      throw new Error("Couldn't delete the message. Please try again.");
    }
  }

  /** "Unsend": removed for everyone — text and attachment are wiped, the file is deleted. */
  static async unsend(
    table: "bounded_messages" | "community_messages",
    bucket: string,
    message: { id: string; attachment_path?: string | null },
  ): Promise<void> {
    const supabase = createClient();
    const { error } = await supabase
      .from(table)
      .update({
        unsent_at: new Date().toISOString(),
        content: "",
        attachment_path: null,
        attachment_name: null,
        attachment_type: null,
        attachment_size: null,
      })
      .eq("id", message.id);
    if (error) {
      if (isMissingSchema(error)) throw new Error(MESSAGE_ACTIONS_MIGRATION_HINT);
      console.error("[MessageVisibility] unsend failed:", error.message);
      throw new Error("Couldn't unsend the message. Please try again.");
    }
    if (message.attachment_path) {
      const { error: storageError } = await supabase.storage.from(bucket).remove([message.attachment_path]);
      if (storageError) console.error("[MessageVisibility] attachment removal failed:", storageError.message);
    }
  }
}
