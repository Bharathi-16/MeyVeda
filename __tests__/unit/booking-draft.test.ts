// @vitest-environment node
// Server-only code; jose's Uint8Array checks fail under jsdom's realm.
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/shared/config/env", () => ({
  serverEnv: { JWT_SECRET: "test-secret-that-is-at-least-32-characters" },
}));

import {
  BOOKING_DRAFT_TTL_SECONDS,
  signBookingDraft,
  verifyBookingDraft,
  type BookingDraft,
} from "@/lib/booking-draft";

const draft: BookingDraft = {
  userId: "user-1",
  doctorId: "doc-1",
  slotId: "slot-1",
  slot: "10:00",
  date: "2026-11-25",
  mode: "clinic",
  availableModes: ["video", "clinic"],
};

describe("booking draft token", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("round-trips the draft for the same user", async () => {
    const token = await signBookingDraft(draft);
    const result = await verifyBookingDraft(token, "user-1");
    expect(result).toMatchObject(draft);
  });

  it("rejects a token presented by a different user", async () => {
    const token = await signBookingDraft(draft);
    expect(await verifyBookingDraft(token, "user-2")).toBeNull();
  });

  it("rejects a tampered token", async () => {
    const token = await signBookingDraft(draft);
    const [header, payload, signature] = token.split(".");
    const flipped = signature[0] === "A" ? "B" : "A";
    const tampered = `${header}.${payload}.${flipped}${signature.slice(1)}`;
    expect(await verifyBookingDraft(tampered, "user-1")).toBeNull();
  });

  it("rejects garbage input", async () => {
    expect(await verifyBookingDraft("not-a-jwt", "user-1")).toBeNull();
    expect(await verifyBookingDraft("", "user-1")).toBeNull();
  });

  it("expires after the TTL", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-24T10:00:00Z"));
    const token = await signBookingDraft(draft);

    vi.setSystemTime(new Date(Date.now() + (BOOKING_DRAFT_TTL_SECONDS - 5) * 1000));
    expect(await verifyBookingDraft(token, "user-1")).not.toBeNull();

    vi.setSystemTime(new Date(Date.now() + 10 * 1000));
    expect(await verifyBookingDraft(token, "user-1")).toBeNull();
  });
});
