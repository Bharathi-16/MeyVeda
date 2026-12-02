"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/auth-context";

export type ProfileCompletion = {
  applicable: boolean;
  loading: boolean;
  completed: number;
  total: number;
  pct: number;
};

const NOT_SET: ProfileCompletion = { applicable: false, loading: false, completed: 0, total: 0, pct: 0 };

function totalFor(role: "practitioner" | "assistant" | "patient"): number {
  if (role === "practitioner") return 8;
  if (role === "assistant") return 3;
  return 5;
}

/**
 * Tracks how much of the role-specific profile record (patients/practitioners/
 * assistants) is filled in, using the same field set the doctor-verification
 * queue treats as required (see OnboardingService.getMissingRequiredProfileFields)
 * so the header indicator and admin approval gate never disagree.
 */
/*
 * One shared result per user, so the header and the profile page don't each
 * fetch it, and it isn't re-fetched on every navigation. Call
 * refreshProfileCompletion() after saving the profile to update everyone.
 */
let cache: { key: string; state: ProfileCompletion } | null = null;
let inflight: { key: string; promise: Promise<ProfileCompletion> } | null = null;
const listeners = new Set<() => void>();

export function refreshProfileCompletion(): void {
  cache = null;
  inflight = null;
  listeners.forEach((notify) => notify());
}

type CompletionUser = { id?: string; phone?: string; role?: string } | null;

async function loadCompletion(user: NonNullable<CompletionUser>, role: "practitioner" | "assistant" | "patient"): Promise<ProfileCompletion> {
  const isPractitioner = role === "practitioner";
  const isAssistant = role === "assistant";
  const endpoint = isAssistant
    ? "/api/profile"
    : isPractitioner
    ? "/api/auth/onboard-doctor"
    : "/api/auth/onboard-patient";
  try {
    const json = await fetch(endpoint, { cache: "no-store" }).then((res) => res.json());
    const data = json?.data;
    if (!data) return { applicable: true, loading: false, completed: 0, total: totalFor(role), pct: 0 };

    let checks: boolean[];
    if (isPractitioner) {
      checks = [
        !!data.full_name,
        !!user.phone,
        (data.qualifications?.length ?? 0) > 0,
        (data.specializations?.length ?? 0) > 0,
        (data.languages?.length ?? 0) > 0,
        (data.consultation_fee ?? 0) > 0,
        !!data.degree_url && !!data.registration_cert_url,
        !!data.signature_url,
      ];
    } else if (isAssistant) {
      checks = [!!data.dob, !!data.gender, !!data.bloodGroup];
    } else {
      const hasEmergencyContact =
        (Array.isArray(data.emergency_contacts) &&
          data.emergency_contacts.some((c: any) => c?.name && c?.phone)) ||
        (!!data.emergency_contact_name && !!data.emergency_contact_phone);

      checks = [
        !!data.date_of_birth && data.date_of_birth !== "1970-01-01",
        !!data.gender && data.gender !== "prefer_not_to_say",
        !!data.blood_group,
        !!data.address,
        hasEmergencyContact,
      ];
    }

    const completed = checks.filter(Boolean).length;
    const total = checks.length;
    return { applicable: true, loading: false, completed, total, pct: total > 0 ? Math.round((completed / total) * 100) : 0 };
  } catch {
    return { applicable: true, loading: false, completed: 0, total: totalFor(role), pct: 0 };
  }
}

export function useProfileCompletion(): ProfileCompletion {
  const { user } = useAuth();
  const isPatient = user?.role === "patient";
  const isPractitioner = user?.role === "practitioner";
  const isAssistant = user?.role === "assistant";
  const role = isPractitioner ? "practitioner" : isAssistant ? "assistant" : "patient";
  const applicable = !!user?.id && (isPatient || isPractitioner || isAssistant);
  const key = applicable ? `${user!.id}:${role}` : "";

  const [state, setState] = useState<ProfileCompletion>(() =>
    applicable && cache?.key === key ? cache.state : NOT_SET,
  );
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const notify = () => setVersion((v) => v + 1);
    listeners.add(notify);
    return () => {
      listeners.delete(notify);
    };
  }, []);

  useEffect(() => {
    if (!applicable || !user) {
      setState(NOT_SET);
      return;
    }
    if (cache?.key === key) {
      setState(cache.state);
      return;
    }

    let active = true;
    setState((prev) => ({ ...prev, applicable: true, loading: true }));
    if (inflight?.key !== key) {
      const promise = loadCompletion(user, role).then((result) => {
        cache = { key, state: result };
        return result;
      });
      inflight = { key, promise };
    }
    inflight.promise.then((result) => {
      if (active) setState(result);
    });
    return () => {
      active = false;
    };
  }, [key, user?.phone, version]);

  return state;
}