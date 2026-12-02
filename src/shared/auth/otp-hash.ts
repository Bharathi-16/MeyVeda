import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Sign-in codes are stored hashed in email_otps.otp as "sha256:<hex>", so a leak of
 * that table does not hand out live codes. The hash includes a secret pepper
 * (OTP_PEPPER) because a 6-digit code alone could be brute-forced offline.
 *
 * The same format is written by supabase/functions/send-otp and checked by
 * supabase/functions/verify-otp: OTP_PEPPER must be identical in this app's
 * environment and in the Supabase Edge Function secrets.
 *
 * Rows written before hashing was switched on (or while OTP_PEPPER is unset in the
 * Edge Function) hold the plain code; those still verify, so rollout needs no
 * coordinated switch-over.
 */
const PREFIX = "sha256:";

function pepper(): string {
  return process.env.OTP_PEPPER ?? "";
}

export function hashOtp(email: string, otp: string): string {
  const digest = createHash("sha256")
    .update(`${email.trim().toLowerCase()}:${otp.trim()}:${pepper()}`)
    .digest("hex");
  return `${PREFIX}${digest}`;
}

/** Value to store for a newly generated code: hashed when OTP_PEPPER is configured. */
export function otpForStorage(email: string, otp: string): string {
  return pepper() ? hashOtp(email, otp) : otp;
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** Does the code the user typed match the stored value (hashed or legacy plain)? */
export function otpMatches(email: string, input: unknown, stored: unknown): boolean {
  if (typeof input !== "string" || typeof stored !== "string") return false;
  const code = input.trim();
  if (!/^\d{4,8}$/.test(code)) return false;
  if (stored.startsWith(PREFIX)) return safeEqual(hashOtp(email, code), stored);
  return safeEqual(code, stored);
}
