/**
 * Formats a doctor's name with exactly one "Dr." in front.
 * Names are often stored with the title already ("Dr. Jaya"), so adding
 * another one blindly gives "Dr. Dr. Jaya".
 */
export function withDrPrefix(name: string | null | undefined): string {
  const bare = (name ?? "").trim().replace(/^(dr\.?\s*)+/i, "").trim();
  return bare ? `Dr. ${bare}` : "Doctor";
}
