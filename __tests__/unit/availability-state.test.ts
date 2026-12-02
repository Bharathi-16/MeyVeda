import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/shared/db/supabase.server", () => ({ createClient: vi.fn() }));

import { availabilityStateFromRow } from "@/backend/repo/availability.repo";

describe("availabilityStateFromRow", () => {
  const live = { accepting_bookings: true, availability_configured_at: "2026-11-24T10:00:00Z" };

  it("is bookable but not verified while admin approval is pending", () => {
    const state = availabilityStateFromRow({ ...live, verification_status: "pending" });
    expect(state.bookable).toBe(true);
    expect(state.verified).toBe(false);
  });

  it("is verified once an admin approves the doctor", () => {
    expect(availabilityStateFromRow({ ...live, verification_status: "verified" }).verified).toBe(true);
  });

  it("treats an HPR-verified doctor as verified", () => {
    expect(availabilityStateFromRow({ ...live, verification_status: "pending", hpr_verified: true }).verified).toBe(true);
  });

  it("is not configured until availability is saved", () => {
    const state = availabilityStateFromRow({ accepting_bookings: true, availability_configured_at: null });
    expect(state.configured).toBe(false);
    expect(state.bookable).toBe(false);
  });
});
