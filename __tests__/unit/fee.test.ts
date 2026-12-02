import { afterEach, describe, expect, it, vi } from "vitest";

import { resolveActiveFeeRupees, resolveConsultModes } from "@/lib/fee";
import { formatCurrency } from "@/lib/utils/format";

describe("resolveActiveFeeRupees (video enabled)", () => {
  it("converts paise to rupees, preferring the video fee", () => {
    expect(resolveActiveFeeRupees(50000, 80000)).toBe(500);
  });

  it("falls back to the clinic fee when video is unset", () => {
    expect(resolveActiveFeeRupees(null, 80000)).toBe(800);
    expect(resolveActiveFeeRupees(0, 80000)).toBe(800);
  });

  it("returns 0 when neither fee is configured", () => {
    expect(resolveActiveFeeRupees()).toBe(0);
    expect(resolveActiveFeeRupees(null, null)).toBe(0);
  });

  it("rounds fractional rupees", () => {
    expect(resolveActiveFeeRupees(49950)).toBe(500);
    expect(resolveActiveFeeRupees(49949)).toBe(499);
  });
});

describe("resolveConsultModes (video enabled)", () => {
  it("lists both modes when both fees are set", () => {
    expect(resolveConsultModes(50000, 80000)).toEqual(["video", "clinic"]);
  });

  it("lists only the modes that have a fee", () => {
    expect(resolveConsultModes(50000, 0)).toEqual(["video"]);
    expect(resolveConsultModes(null, 80000)).toEqual(["clinic"]);
  });

  it("defaults to clinic when no fee is set", () => {
    expect(resolveConsultModes()).toEqual(["clinic"]);
    expect(resolveConsultModes(-1, -1)).toEqual(["clinic"]);
  });
});

describe("fee helpers with video consultations disabled", () => {
  afterEach(() => {
    vi.doUnmock("@/lib/feature-flags");
    vi.resetModules();
  });

  async function loadWithVideoOff() {
    vi.resetModules();
    vi.doMock("@/lib/feature-flags", () => ({ ENABLE_VIDEO_CONSULTATION: false }));
    return import("@/lib/fee");
  }

  it("prefers the clinic fee and falls back to video", async () => {
    const fee = await loadWithVideoOff();
    expect(fee.resolveActiveFeeRupees(50000, 80000)).toBe(800);
    expect(fee.resolveActiveFeeRupees(50000, null)).toBe(500);
  });

  it("never offers the video mode", async () => {
    const fee = await loadWithVideoOff();
    expect(fee.resolveConsultModes(50000, 80000)).toEqual(["clinic"]);
    expect(fee.resolveConsultModes(50000, 0)).toEqual(["clinic"]);
  });
});

describe("formatCurrency", () => {
  it("formats rupees with no decimals", () => {
    expect(formatCurrency(500)).toBe("₹500");
    expect(formatCurrency(150000)).toBe("₹1,50,000");
  });
});
