import { describe, expect, it } from "vitest";

import { withDrPrefix } from "@/shared/format/doctor-name";
import { appointmentCancelledByPractitionerTemplate } from "@/lib/email/templates/appointment-cancelled-by-practitioner";

describe("withDrPrefix", () => {
  it("adds Dr. exactly once", () => {
    expect(withDrPrefix("Jaya")).toBe("Dr. Jaya");
    expect(withDrPrefix("Dr. Jaya")).toBe("Dr. Jaya");
    expect(withDrPrefix("dr jaya")).toBe("Dr. jaya");
    expect(withDrPrefix("Dr. Dr. Jaya")).toBe("Dr. Jaya");
    expect(withDrPrefix("  ")).toBe("Doctor");
  });

  it("keeps the cancellation email free of a doubled title", () => {
    const email = appointmentCancelledByPractitionerTemplate({
      patientName: "Jayashree T",
      practitionerName: "Dr. Jaya",
      date: "Mon, 23 Nov, 2026",
      time: "6:35 PM",
      mode: "In-Clinic Visit",
    });
    const all = JSON.stringify(email);
    expect(all).toContain("Dr. Jaya");
    expect(all).not.toMatch(/Dr\. Dr\./);
  });
});
