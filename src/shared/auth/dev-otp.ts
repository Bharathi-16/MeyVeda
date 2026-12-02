/**
 * Development-only OTP shortcuts.
 *
 * Previously the master code "123456" was accepted whenever RESEND_API_KEY was
 * unset — but OTP email is sent over SMTP by the send-otp Edge Function, so
 * RESEND_API_KEY is never set and the master code worked for every account in
 * every environment. The shortcuts are now opt-in and never active in production.
 */
export function isDevOtpShortcutEnabled(): boolean {
  return (
    process.env.NODE_ENV !== "production" &&
    process.env.ALLOW_DEV_MASTER_OTP === "true"
  );
}

/** True only when the dev shortcut is explicitly enabled and the code is the dev master code. */
export function isDevMasterOtp(otp: unknown): boolean {
  return isDevOtpShortcutEnabled() && otp === "123456";
}
