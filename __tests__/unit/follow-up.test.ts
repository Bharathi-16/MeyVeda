import { describe, expect, it } from "vitest";

import { isUpcomingFollowUp, ownFollowUp, parseFollowUpSlot, stripFollowUpTag } from "@/shared/appointments/follow-up";

const TODAY = "2026-11-24";
const tagged = (date: string, rest = "Return after 15 days") => `[Upcoming Session Fixed: ${date} at 3:40 PM]\n\n${rest}`;

describe("follow-up carry-over", () => {
  it("reads and strips the follow-up tag", () => {
    expect(parseFollowUpSlot(tagged("2026-12-01"))).toEqual({ date: "2026-12-01", time: "3:40 PM" });
    expect(stripFollowUpTag(tagged("2026-12-01"))).toBe("Return after 15 days");
    expect(parseFollowUpSlot("no tag")).toBeNull();
  });

  it("treats today and later as upcoming, earlier days as ended", () => {
    expect(isUpcomingFollowUp("2026-11-24", TODAY)).toBe(true);
    expect(isUpcomingFollowUp("2026-10-20", TODAY)).toBe(false);
    expect(isUpcomingFollowUp("not a date", TODAY)).toBe(false);
  });

  it("never carries another doctor's follow-up to a new doctor", () => {
    const visits = [{ practitionerId: "doctor-A", followUpInstructions: tagged("2026-12-01") }];
    expect(ownFollowUp(visits, "doctor-B", TODAY)).toBeNull();
  });

  it("uses the same doctor's latest visit, dropping an ended slot", () => {
    const visits = [
      { practitionerId: "doctor-B", followUpInstructions: "Other doctor" },
      { practitionerId: "doctor-A", followUpInstructions: tagged("2026-10-20") },
    ];
    expect(ownFollowUp(visits, "doctor-A", TODAY)).toEqual({ instructions: "Return after 15 days", slot: null });
    const upcoming = [{ practitionerId: "doctor-A", followUpInstructions: tagged("2026-12-01") }];
    expect(ownFollowUp(upcoming, "doctor-A", TODAY)?.slot).toEqual({ date: "2026-12-01", time: "3:40 PM" });
  });
});
