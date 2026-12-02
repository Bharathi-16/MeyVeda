import { describe, expect, it } from "vitest";

import { classifyAppointment } from "@/shared/appointments/attendance";

const NOW = new Date("2026-11-24T16:30:00");
const base = { mode: "clinic", patient_joined_at: null, scheduled_date: "2026-11-24", scheduled_time: "10:00:00" };
const opts = { slotDurationMin: 20, bufferMin: 5, now: NOW };

describe("classifyAppointment", () => {
  it("puts a finished visit in Past as Completed, even if it was today", () => {
    expect(classifyAppointment({ ...base, status: "completed" }, opts)).toMatchObject({ phase: "past", pastOutcome: "completed" });
  });

  it("marks an ended call without notes as Prescription Pending", () => {
    const row = { ...base, mode: "video", status: "in_session", video_status: "ended" };
    expect(classifyAppointment(row, opts)).toMatchObject({ phase: "past", pastOutcome: "awaiting_notes" });
  });

  it("marks a no-show as Missed and keeps who missed it", () => {
    const row = { ...base, status: "no_show", missed_by: "practitioner" };
    expect(classifyAppointment(row, opts)).toMatchObject({ phase: "past", pastOutcome: "missed", missedBy: "practitioner" });
  });

  it("treats a slot whose window has passed as Missed, a later one as upcoming", () => {
    expect(classifyAppointment({ ...base, status: "scheduled" }, opts).phase).toBe("past");
    expect(classifyAppointment({ ...base, status: "scheduled", scheduled_time: "17:00:00" }, opts).phase).toBe("upcoming");
  });

  it("keeps cancelled separate", () => {
    expect(classifyAppointment({ ...base, status: "cancelled" }, opts).phase).toBe("cancelled");
  });
});
