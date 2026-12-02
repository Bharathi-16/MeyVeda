/**
 * Follow-up details saved in a prescription's instructions as
 * "[Upcoming Session Fixed: <date> at <time>]".
 *
 * A consultation form only reuses a follow-up that the SAME doctor gave
 * this patient, and only if its date hasn't passed — another doctor's (or
 * an ended) follow-up must never carry over.
 */

const FOLLOW_UP_TAG = /\[Upcoming Session Fixed: (.*?) at (.*?)\]/;
const FOLLOW_UP_TAG_ALL = /\[Upcoming Session Fixed: .*?\]/g;

export type FollowUpSlot = { date: string; time: string };

export type VisitWithFollowUp = {
  practitionerId?: string | null;
  followUpInstructions?: string | null;
  /** True when the appointment booked for this follow-up was cancelled. */
  followUpCancelled?: boolean;
};

export function parseFollowUpSlot(text: string | null | undefined): FollowUpSlot | null {
  const match = (text ?? "").match(FOLLOW_UP_TAG);
  return match ? { date: match[1].trim(), time: match[2].trim() } : null;
}

export function stripFollowUpTag(text: string | null | undefined): string {
  return (text ?? "").replace(FOLLOW_UP_TAG_ALL, "").trim();
}

/** YYYY-MM-DD for a stored follow-up date ("2026-11-30" or a readable date), or null. */
function toIsoDay(date: string): string | null {
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** True when the follow-up is today or later (`today` is YYYY-MM-DD). */
export function isUpcomingFollowUp(date: string, today: string): boolean {
  const day = toIsoDay(date);
  return day !== null && day >= today;
}

/**
 * This doctor's latest visit with the patient: its follow-up instructions,
 * plus the follow-up slot if it is still upcoming. Null when this doctor has
 * never seen the patient (a new doctor starts with an empty follow-up).
 * `visits` are newest first.
 */
export function ownFollowUp(
  visits: VisitWithFollowUp[],
  practitionerId: string | null | undefined,
  today: string,
): { instructions: string; slot: FollowUpSlot | null } | null {
  if (!practitionerId) return null;
  const own = visits.find((v) => v.practitionerId === practitionerId);
  if (!own) return null;
  const slot = parseFollowUpSlot(own.followUpInstructions);
  return {
    instructions: stripFollowUpTag(own.followUpInstructions),
    slot: slot && !own.followUpCancelled && isUpcomingFollowUp(slot.date, today) ? slot : null,
  };
}
