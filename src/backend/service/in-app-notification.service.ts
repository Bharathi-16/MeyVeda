import "server-only";

import { createClient } from "@/shared/db/supabase.server";
import { withDrPrefix } from "@/shared/format/doctor-name";
import { formatTime12 } from "@/shared/availability/schedule";
import type { MissedBy } from "@/shared/appointments/attendance";

/**
 * In-app notifications that mirror the emails YurCore sends, so whatever a
 * patient or doctor is told by email also appears on their Notifications
 * page (and the header bell).
 *
 * Notes:
 * - `notifications.type` is a reminder enum (appointment_24h, …) and is left
 *   empty here; the Notifications page groups items by their title.
 * - Every function is best-effort: it logs and never throws, so a failed
 *   notification can never break a booking, cancellation or save.
 */

type Notice = {
  userId: string | null | undefined;
  title: string;
  body: string;
  referenceId?: string | null;
  referenceType?: string | null;
  deepLink?: string | null;
};

export async function notifyInApp(notice: Notice): Promise<void> {
  if (!notice.userId) return;
  try {
    const { error } = await createClient().from("notifications").insert({
      user_id: notice.userId,
      channel: "in_app",
      title: notice.title,
      body: notice.body,
      reference_id: notice.referenceId ?? null,
      reference_type: notice.referenceId ? notice.referenceType ?? "appointment" : null,
      deep_link: notice.deepLink ?? null,
      is_read: false,
    });
    if (error) console.error("[InAppNotification] Insert failed:", error.message);
  } catch (error) {
    console.error("[InAppNotification] Insert failed:", error);
  }
}

/* -------------------------------------------------------------------------- */
/*                         Who is on an appointment                           */
/* -------------------------------------------------------------------------- */

type AppointmentParties = {
  /** Patient's own login, or the family account owner's when booked for a member. */
  patientUserId: string | null;
  patientName: string;
  familyMemberName: string | null;
  practitionerUserId: string | null;
  practitionerName: string;
  date: string;
  time: string;
  mode: string;
};

function one<T>(value: T | T[] | null | undefined): T | null {
  return (Array.isArray(value) ? value[0] : value) ?? null;
}

function displayDate(date: string | null | undefined): string {
  if (!date) return "";
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

const modeLabel = (mode: string) => (mode === "video" ? "video consultation" : "in-clinic visit");

async function appointmentParties(appointmentId: string): Promise<AppointmentParties | null> {
  const supabase = createClient();
  const { data: appt, error } = await supabase
    .from("appointments")
    .select("patient_id, practitioner_id, doctor_profile_id, scheduled_date, scheduled_time, mode, patient:patients ( full_name, user_id )")
    .eq("id", appointmentId)
    .maybeSingle();
  if (error || !appt) {
    if (error) console.error("[InAppNotification] Appointment lookup failed:", error.message);
    return null;
  }

  const patient = one(appt.patient as { full_name?: string; user_id?: string | null } | null);
  let patientUserId: string | null = patient?.user_id ?? null;
  let patientName = patient?.full_name || "Patient";
  let familyMemberName: string | null = null;

  // Family members have no login: the account owner gets the notice, naming the member.
  if (!patientUserId && appt.patient_id) {
    const { data: family } = await supabase
      .from("family_members")
      .select("full_name, owner_patient_id")
      .eq("patient_id", appt.patient_id)
      .limit(1)
      .maybeSingle();
    if (family?.owner_patient_id) {
      const { data: owner } = await supabase
        .from("patients")
        .select("full_name, user_id")
        .eq("id", family.owner_patient_id)
        .maybeSingle();
      patientUserId = owner?.user_id ?? null;
      familyMemberName = family.full_name || patientName;
      patientName = owner?.full_name || patientName;
    }
  }

  // Newer bookings may only carry doctor_profile_id (also a practitioners.id).
  const practitionerId = appt.practitioner_id ?? appt.doctor_profile_id;
  const { data: practitioner } = practitionerId
    ? await supabase.from("practitioners").select("full_name, user_id").eq("id", practitionerId).maybeSingle()
    : { data: null };

  return {
    patientUserId,
    patientName,
    familyMemberName,
    practitionerUserId: practitioner?.user_id ?? null,
    practitionerName: practitioner?.full_name || "your doctor",
    date: displayDate(appt.scheduled_date),
    time: formatTime12(appt.scheduled_time),
    mode: appt.mode ?? "clinic",
  };
}

const whoseAppointment = (p: AppointmentParties) =>
  p.familyMemberName ? `${p.familyMemberName}'s appointment` : "Your appointment";
const visitorName = (p: AppointmentParties) => p.familyMemberName || p.patientName;

/* -------------------------------------------------------------------------- */
/*                     Notices that mirror the emails                         */
/* -------------------------------------------------------------------------- */

export const InAppNotifications = {
  /** Mirrors the "appointment booked" email; the doctor is told about the new booking too. */
  async appointmentBooked(appointmentId: string): Promise<void> {
    const p = await appointmentParties(appointmentId);
    if (!p) return;
    await Promise.all([
      notifyInApp({
        userId: p.patientUserId,
        title: "Appointment Booked",
        body: `${whoseAppointment(p)} with ${withDrPrefix(p.practitionerName)} on ${p.date} at ${p.time} is confirmed (${modeLabel(p.mode)}).`,
        referenceId: appointmentId,
        deepLink: "/appointments",
      }),
      notifyInApp({
        userId: p.practitionerUserId,
        title: "New Appointment Booked",
        body: `${visitorName(p)} booked ${p.mode === "video" ? "a" : "an"} ${modeLabel(p.mode)} with you on ${p.date} at ${p.time}.`,
        referenceId: appointmentId,
        deepLink: "/pro",
      }),
    ]);
  },

  /** Mirrors the "appointment cancelled" email sent to the patient. */
  async appointmentCancelled(appointmentId: string, reason?: string): Promise<void> {
    const p = await appointmentParties(appointmentId);
    if (!p) return;
    const why = reason?.trim() ? ` Reason: ${reason.trim()}` : "";
    await notifyInApp({
      userId: p.patientUserId,
      title: "Appointment Cancelled",
      body: `${whoseAppointment(p)} with ${withDrPrefix(p.practitionerName)} on ${p.date} at ${p.time} has been cancelled.${why}`,
      referenceId: appointmentId,
      deepLink: "/appointments",
    });
  },

  /** Mirrors the doctor's "appointment missed / closed" email. */
  async appointmentMissedForPractitioner(
    appointmentId: string,
    missedBy: MissedBy | undefined,
    patientLeft: boolean,
  ): Promise<void> {
    const p = await appointmentParties(appointmentId);
    if (!p) return;
    const who = visitorName(p);
    const when = `on ${p.date} at ${p.time}`;
    const body = patientLeft
      ? `Your appointment with ${who} ${when} was closed because the patient left before the consultation.`
      : missedBy === "practitioner"
      ? `Your appointment with ${who} ${when} was marked as missed because you did not join. The patient has been notified.`
      : missedBy === "both"
      ? `Your appointment with ${who} ${when} ended without either side joining.`
      : `${who} did not join the appointment ${when}, so it was marked as missed.`;
    await notifyInApp({
      userId: p.practitionerUserId,
      title: patientLeft ? "Appointment Closed" : "Appointment Missed",
      body,
      referenceId: appointmentId,
      deepLink: "/pro",
    });
  },

  /** Mirrors the doctor's summary email after they cancelled appointments from the Availability page. */
  async practitionerCancellationSummary(params: {
    practitionerUserId: string | null | undefined;
    action: string;
    reason?: string;
    appointments: { patientName: string; date: string; time: string; emailed: boolean }[];
  }): Promise<void> {
    const list = params.appointments;
    if (list.length === 0) return;
    const shown = list
      .slice(0, 3)
      .map((a) => `${a.patientName} (${a.date}, ${a.time})`)
      .join("; ");
    const more = list.length > 3 ? ` and ${list.length - 3} more` : "";
    const notEmailed = list.filter((a) => !a.emailed).length;
    const reach =
      notEmailed === 0
        ? "Every patient was emailed and notified in the app."
        : `${notEmailed} patient${notEmailed === 1 ? " has" : "s have"} no email and ${notEmailed === 1 ? "was" : "were"} only notified in the app — you may want to call them.`;
    await notifyInApp({
      userId: params.practitionerUserId,
      title: `${list.length} Appointment${list.length === 1 ? "" : "s"} Cancelled`,
      body: `${params.action}. Cancelled: ${shown}${more}. ${reach}${params.reason ? ` Your message: ${params.reason}` : ""}`,
      deepLink: "/pro/availability",
    });
  },

  /** Mirrors the prescription email sent after a consultation. */
  async prescriptionIssued(appointmentId: string | null | undefined, date: string): Promise<void> {
    if (!appointmentId) return;
    const p = await appointmentParties(appointmentId);
    if (!p) return;
    const forWhom = p.familyMemberName ? ` for ${p.familyMemberName}` : " for you";
    await notifyInApp({
      userId: p.patientUserId,
      title: "New Prescription",
      body: `${withDrPrefix(p.practitionerName)} has issued a new prescription${forWhom}${date ? ` on ${date}` : ""}.`,
      referenceId: appointmentId,
      deepLink: "/prescription",
    });
  },

  /** Mirrors the invoice email. */
  async invoiceSent(appointmentId: string | null | undefined, totalAmount: string, date: string): Promise<void> {
    if (!appointmentId) return;
    const p = await appointmentParties(appointmentId);
    if (!p) return;
    await notifyInApp({
      userId: p.patientUserId,
      title: "Invoice Sent",
      body: `Your invoice of ${totalAmount} for the consultation with ${withDrPrefix(p.practitionerName)}${date ? ` on ${date}` : ""} has been emailed to you.`,
      referenceId: appointmentId,
    });
  },
};
