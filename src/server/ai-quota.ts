import type { SupabaseClient } from "@supabase/supabase-js";

export type QuotaCheckResult =
  | { ok: true; remaining: number; limit: number }
  | { ok: false; reason: "exceeded" | "unavailable"; remaining: 0; limit: number };

// The migration enforces the same ceiling for direct RPC callers.
const MAX_DAILY_LIMIT = 50;
const localUsageCounters = new Map<string, number>();

function getDailyLimit(): number {
  const parsed = Number(process.env.AI_DAILY_LIMIT ?? MAX_DAILY_LIMIT);
  if (!Number.isFinite(parsed) || parsed < 1) return MAX_DAILY_LIMIT;
  return Math.min(MAX_DAILY_LIMIT, Math.floor(parsed));
}

export async function checkAndConsumeAiQuota(params: {
  userId: string;
  mode: "supabase" | "local-dev";
  endpoint: string;
  supabase?: SupabaseClient;
}): Promise<QuotaCheckResult> {
  const limit = getDailyLimit();
  const unavailable = { ok: false, reason: "unavailable", remaining: 0, limit } as const;
  const exceeded = { ok: false, reason: "exceeded", remaining: 0, limit } as const;

  if (params.mode === "supabase") {
    if (!params.supabase) return unavailable;
    try {
      const { data, error } = await params.supabase.rpc("reserve_ai_quota", {
        p_endpoint: params.endpoint,
        p_limit: limit,
      });
      if (error) return unavailable;

      const reservation: { ok?: unknown; remaining?: unknown } | null = data;
      if (reservation?.ok === false && reservation.remaining === 0) return exceeded;
      const remaining = reservation?.remaining;
      if (reservation?.ok === true &&
          typeof remaining === "number" && Number.isInteger(remaining) &&
          remaining >= 0 && remaining < limit) {
        return { ok: true, remaining, limit };
      }
      return unavailable;
    } catch {
      return unavailable;
    }
  }

  if (process.env.NODE_ENV === "production") return unavailable;
  const key = `${new Date().toISOString().slice(0, 10)}:${params.userId}`;
  const current = localUsageCounters.get(key) ?? 0;
  if (current >= limit) return exceeded;
  localUsageCounters.set(key, current + 1);
  return { ok: true, remaining: limit - current - 1, limit };
}
