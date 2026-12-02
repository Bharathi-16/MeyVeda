import { describe, it, expect, afterEach, vi } from "vitest";
import { sanitizeRichText } from "@/lib/sanitize-html";
import { isDevMasterOtp } from "@/shared/auth/dev-otp";

describe("sanitizeRichText", () => {
  it("keeps plain formatting tags and drops their attributes", () => {
    expect(sanitizeRichText('<div style="color:red"><b>Take</b> <i>twice</i></div><br>'))
      .toBe("<div><b>Take</b> <i>twice</i></div><br>");
    expect(sanitizeRichText("<ul><li>Warm water</li></ul>")).toBe("<ul><li>Warm water</li></ul>");
  });

  it("removes script/style/iframe/svg blocks with their content", () => {
    expect(sanitizeRichText("a<script>alert(1)</script>b")).toBe("ab");
    expect(sanitizeRichText('<svg onload="alert(1)"><circle/></svg>x')).toBe("x");
    expect(sanitizeRichText('<iframe src="https://evil"></iframe>ok')).toBe("ok");
  });

  it("strips event handlers and disallowed tags", () => {
    const out = sanitizeRichText('<img src=x onerror="alert(1)"><a href="javascript:alert(1)">hi</a>');
    expect(out).not.toMatch(/<img|<a|onerror|javascript:/i);
    expect(out).toContain("hi");
  });

  it("escapes attribute-breaking leftovers instead of emitting markup", () => {
    const out = sanitizeRichText('<b title=">"onmouseover=alert(1)>x</b>');
    expect(out).not.toMatch(/<b [^>]*on/i);
    expect(out.startsWith("<b>")).toBe(true);
    expect(out).toContain("&quot;");
  });

  it("handles empty input", () => {
    expect(sanitizeRichText(null)).toBe("");
    expect(sanitizeRichText(undefined)).toBe("");
  });
});

describe("isDevMasterOtp", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("rejects 123456 unless explicitly enabled", () => {
    vi.stubEnv("ALLOW_DEV_MASTER_OTP", "");
    expect(isDevMasterOtp("123456")).toBe(false);
  });

  it("never accepts 123456 in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ALLOW_DEV_MASTER_OTP", "true");
    expect(isDevMasterOtp("123456")).toBe(false);
  });

  it("accepts it only when enabled outside production", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("ALLOW_DEV_MASTER_OTP", "true");
    expect(isDevMasterOtp("123456")).toBe(true);
    expect(isDevMasterOtp("654321")).toBe(false);
  });
});
