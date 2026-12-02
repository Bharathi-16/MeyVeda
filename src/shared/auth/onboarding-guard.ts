import "server-only";

import { NextRequest } from "next/server";
import { getAuthFromRequest } from "@/backend/middleware/auth.middleware";
import { createClient } from "@/shared/db/supabase.server";
import { AppError } from "@/shared/api/api-error";

/** How long after a successful OTP check the new-account onboarding call is accepted. */
const VERIFIED_OTP_WINDOW_MS = 30 * 60 * 1000;

type OnboardingRole = "patient" | "practitioner" | "assistant";

const SESSION_ROLES: Record<OnboardingRole, string[]> = {
  patient: ["patient"],
  practitioner: ["practitioner", "doctor"],
  assistant: ["assistant"],
};

/**
 * The onboard-* endpoints create/resolve a user by email and issue a session
 * cookie for it. Without this check anyone could POST another person's email
 * and be signed in as them (and overwrite their role/profile).
 *
 * A call is allowed when either:
 *  - the caller already has a session for this same email and a matching role
 *    (the Profile → Create Profile form re-saving its own profile), or
 *  - this email passed OTP verification within the last 30 minutes
 *    (the sign-up flow: /api/auth/login marks the OTP verified, then onboards).
 */
export async function assertOnboardingAllowed(
  req: NextRequest,
  emailInput: unknown,
  role: OnboardingRole,
): Promise<void> {
  const email = String(emailInput ?? "").trim().toLowerCase();
  if (!email) {
    throw new AppError("Email is required", 400);
  }

  const session = await getAuthFromRequest(req);
  if (session && String(session.email ?? "").toLowerCase() === email) {
    if (!SESSION_ROLES[role].includes(session.role)) {
      throw new AppError("This account cannot be changed to a different role here", 403);
    }
    return;
  }

  const supabase: any = createClient();
  const since = new Date(Date.now() - VERIFIED_OTP_WINDOW_MS).toISOString();
  const { data, error } = await supabase
    .from("email_otps")
    .select("id")
    .eq("email", email)
    .eq("purpose", "email_validation")
    .not("verified_at", "is", null)
    .gt("verified_at", since)
    .limit(1);

  if (error) {
    throw new AppError("Unable to confirm email verification. Please try again.", 500);
  }
  if (!data || data.length === 0) {
    throw new AppError("Please verify your email with the one-time code before continuing.", 401);
  }
}
