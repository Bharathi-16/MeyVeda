// @vitest-environment node
import { describe, it, expect, afterEach, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));

import { hashOtp, otpForStorage, otpMatches } from "@/shared/auth/otp-hash";
import { publicErrorMessage } from "@/shared/api/public-error";
import { AppError } from "@/shared/api/api-error";
import { getRequestIp } from "@/shared/security/request-meta";
import { appointmentBookedTemplate } from "@/lib/email/templates/appointment-booked";
import { prescriptionTemplate } from "@/lib/email/templates/prescription";

afterEach(() => vi.unstubAllEnvs());

describe("OTP hashing", () => {
  it("stores a peppered hash when OTP_PEPPER is set, plain code otherwise", () => {
    vi.stubEnv("OTP_PEPPER", "");
    expect(otpForStorage("a@b.com", "123456")).toBe("123456");
    vi.stubEnv("OTP_PEPPER", "pepper");
    const stored = otpForStorage("A@B.com", "123456");
    expect(stored).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(stored).toBe(hashOtp("a@b.com", "123456"));
  });

  it("matches hashed and legacy plain rows, rejects wrong codes", () => {
    vi.stubEnv("OTP_PEPPER", "pepper");
    const stored = otpForStorage("a@b.com", "482913");
    expect(otpMatches("a@b.com", "482913", stored)).toBe(true);
    expect(otpMatches("a@b.com", "482914", stored)).toBe(false);
    expect(otpMatches("other@b.com", "482913", stored)).toBe(false);
    expect(otpMatches("a@b.com", stored, stored)).toBe(false); // the hash itself is not a code
    expect(otpMatches("a@b.com", "482913", "482913")).toBe(true);
    expect(otpMatches("a@b.com", 482913, "482913")).toBe(false);
  });

  it("a hash made with a different pepper does not match", () => {
    vi.stubEnv("OTP_PEPPER", "one");
    const stored = otpForStorage("a@b.com", "111222");
    vi.stubEnv("OTP_PEPPER", "two");
    expect(otpMatches("a@b.com", "111222", stored)).toBe(false);
  });
});

describe("publicErrorMessage", () => {
  it("passes AppError and ordinary messages, hides database text", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(publicErrorMessage(new AppError("Slot not available", 409))).toBe("Slot not available");
    expect(publicErrorMessage(new Error("Patient not found"), "x")).toBe("Patient not found");
    expect(publicErrorMessage(new Error('duplicate key value violates unique constraint "users_pkey"'), "Failed")).toBe("Failed");
    expect(publicErrorMessage(new Error('column "foo" does not exist'), "Failed")).toBe("Failed");
    expect(publicErrorMessage("boom", "Failed")).toBe("Failed");
  });
});

describe("getRequestIp", () => {
  const req = (xff: string) => new NextRequest("http://localhost/api", { headers: { "x-forwarded-for": xff } });

  it("uses the entry added by our proxy, not the client-supplied first entry", () => {
    expect(getRequestIp(req("6.6.6.6, 203.0.113.7"))).toBe("203.0.113.7");
    expect(getRequestIp(req("203.0.113.7"))).toBe("203.0.113.7");
  });

  it("honours TRUSTED_PROXY_HOPS", () => {
    vi.stubEnv("TRUSTED_PROXY_HOPS", "2");
    expect(getRequestIp(req("6.6.6.6, 203.0.113.7, 10.0.0.1"))).toBe("203.0.113.7");
  });
});

describe("email templates escape user text", () => {
  const evil = '<img src=x onerror="alert(1)">';

  it("appointment booked", () => {
    const { html, text } = appointmentBookedTemplate({
      patientName: evil, familyMemberName: evil, practitionerName: evil, date: "1 Dec", time: "10:00", mode: "clinic",
    });
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img");
    expect(text).toContain(evil); // plain-text part stays readable
  });

  it("prescription items", () => {
    const { html } = prescriptionTemplate({
      patientName: "P", practitionerName: "D", date: "1 Dec",
      items: [{ name: evil, dose: "<b>1</b>", frequency: "<i>x</i>", durationDays: 3 }],
    });
    expect(html).not.toMatch(/<img|<b>1|<i>x/);
  });
});
