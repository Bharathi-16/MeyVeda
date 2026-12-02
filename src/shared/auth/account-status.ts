import "server-only";

import { createClient } from "@/shared/db/supabase.server";

/**
 * Live account check for every authenticated request.
 *
 * JWTs can't be revoked, so a suspended user (users.is_active = false) used to keep
 * working until the token expired (up to 7 days via the refresh-token fallback).
 * Each request now confirms the account still exists and is active, and takes the
 * role from the database. Results are cached briefly per server instance so this
 * costs at most one small query per user every CACHE_TTL_MS.
 */
const CACHE_TTL_MS = 30_000;
const MAX_ENTRIES = 5_000;

export type AccountStatus = { active: boolean; role: string | null };

const cache = new Map<string, { value: AccountStatus; expiresAt: number }>();

export async function getAccountStatus(userId: string): Promise<AccountStatus> {
  const now = Date.now();
  const hit = cache.get(userId);
  if (hit && hit.expiresAt > now) return hit.value;

  const supabase: any = createClient();
  const { data, error } = await supabase
    .from("users")
    .select("role, is_active")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    // A database outage must not lock everyone out; fall back to the token
    // without caching so the next request checks again.
    console.error("[account-status] lookup failed:", error.message);
    return { active: true, role: null };
  }

  const value: AccountStatus = data
    ? { active: data.is_active !== false, role: data.role ?? null }
    : { active: false, role: null };

  if (cache.size >= MAX_ENTRIES) cache.clear();
  cache.set(userId, { value, expiresAt: now + CACHE_TTL_MS });
  return value;
}

/** Drop a cached entry, e.g. right after an admin suspends or reactivates a user. */
export function invalidateAccountStatus(userId: string): void {
  cache.delete(userId);
}
