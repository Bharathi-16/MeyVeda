import { beforeEach, describe, expect, it, vi } from "vitest";

const inserted: Record<string, unknown>[] = [];
vi.mock("server-only", () => ({}));
vi.mock("@/shared/db/supabase.server", () => ({
  createClient: () => ({
    from: () => ({
      insert: async (row: Record<string, unknown>) => {
        inserted.push(row);
        return { error: null };
      },
    }),
  }),
}));

import { InAppNotifications, notifyInApp } from "@/backend/service/in-app-notification.service";

describe("in-app notifications", () => {
  beforeEach(() => {
    inserted.length = 0;
  });

  it("never sets the reminder-only `type` column", async () => {
    await notifyInApp({ userId: "u1", title: "Appointment Booked", body: "x", referenceId: "a1" });
    expect(inserted).toHaveLength(1);
    expect(inserted[0]).not.toHaveProperty("type");
    expect(inserted[0]).toMatchObject({ user_id: "u1", channel: "in_app", reference_type: "appointment", is_read: false });
  });

  it("skips users without an account", async () => {
    await notifyInApp({ userId: null, title: "t", body: "b" });
    expect(inserted).toHaveLength(0);
  });

  it("gives the doctor the same cancellation summary as the email", async () => {
    await InAppNotifications.practitionerCancellationSummary({
      practitionerUserId: "doc",
      action: "You marked 1 day(s) as leave",
      reason: "Emergency",
      appointments: [
        { patientName: "Jayashree T", date: "Mon, 23 Nov 2026", time: "6:35 PM", emailed: true },
        { patientName: "S. Kumaran", date: "Mon, 23 Nov 2026", time: "7:00 PM", emailed: false },
      ],
    });
    expect(inserted[0]).toMatchObject({ user_id: "doc", title: "2 Appointments Cancelled", deep_link: "/pro/availability" });
    expect(String(inserted[0].body)).toContain("Jayashree T (Mon, 23 Nov 2026, 6:35 PM)");
    expect(String(inserted[0].body)).toContain("1 patient has no email");
    expect(String(inserted[0].body)).toContain("Your message: Emergency");
  });
});
