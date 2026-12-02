/**
 * Reads a user's real ABHA linkage (abha_links, one row per user) so the UI
 * never claims "ABHA Linked" or shows an ABHA address the user doesn't have.
 */
export async function getAbhaLink(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
  userId: string,
): Promise<{ abhaLinked: boolean; abhaAddress?: string }> {
  const { data, error } = await supabase
    .from("abha_links")
    .select("abha_address")
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !data) return { abhaLinked: false };
  return { abhaLinked: true, abhaAddress: data.abha_address ?? undefined };
}
