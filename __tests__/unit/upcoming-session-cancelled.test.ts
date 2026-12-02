// @vitest-environment node
import { describe, it, expect, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { ConsultationRepository } from "@/backend/repo/consultation.repo";

const get24H = (t: string) => {
  const m = t.match(/(\d+):(\d+)\s*(am|pm)?/i)!;
  let h = parseInt(m[1]);
  if (m[3]?.toLowerCase() === "pm" && h < 12) h += 12;
  if (m[3]?.toLowerCase() === "am" && h === 12) h = 0;
  return `${String(h).padStart(2, "0")}:${m[2]}:00`;
};

function fakeDb(rows: any[]) {
  const query: any = { select: () => query, in: () => query, then: (r: any) => r({ data: rows, error: null }) };
  return { from: () => query };
}

const call = (date: string, time: string) => ({ patientId: "p1", practitionerId: "d1", date, time });
const filter = (calls: any[], rows: any[]) =>
  (ConsultationRepository as any).withoutCancelledSessions(fakeDb(rows), calls, get24H);

describe("upcoming fixed sessions vs cancelled appointments", () => {
  it("hides a session whose appointment was cancelled", async () => {
    const out = await filter([call("2026-12-03", "11:05 AM")], [
      { patient_id: "p1", practitioner_id: "d1", scheduled_date: "2026-12-03", scheduled_time: "11:05:00", status: "cancelled" },
    ]);
    expect(out).toHaveLength(0);
  });

  it("keeps a session whose appointment is still scheduled", async () => {
    const out = await filter([call("2026-12-03", "11:05 AM")], [
      { patient_id: "p1", practitioner_id: "d1", scheduled_date: "2026-12-03", scheduled_time: "11:05:00", status: "scheduled" },
    ]);
    expect(out).toHaveLength(1);
  });

  it("keeps it when a cancelled booking was replaced by a new one at the same time", async () => {
    const out = await filter([call("2026-12-03", "11:05 AM")], [
      { patient_id: "p1", practitioner_id: "d1", scheduled_date: "2026-12-03", scheduled_time: "11:05:00", status: "cancelled" },
      { patient_id: "p1", doctor_profile_id: "d1", scheduled_date: "2026-12-03", scheduled_time: "11:05:00", status: "scheduled" },
    ]);
    expect(out).toHaveLength(1);
  });

  it("keeps older sessions that never had an appointment", async () => {
    const out = await filter([call("2026-12-03", "11:05 AM")], []);
    expect(out).toHaveLength(1);
  });

  it("does not let another patient's cancellation hide this session", async () => {
    const out = await filter([call("2026-12-03", "11:05 AM")], [
      { patient_id: "p2", practitioner_id: "d1", scheduled_date: "2026-12-03", scheduled_time: "11:05:00", status: "cancelled" },
    ]);
    expect(out).toHaveLength(1);
  });
});
