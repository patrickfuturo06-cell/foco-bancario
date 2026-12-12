import type { SupabaseClient } from "@supabase/supabase-js";

export interface QuotaCheckResult {
  ok: boolean;
  remaining: number;
  limit?: number;
  unavailable?: boolean;
}

const localUsageCounters = new Map<string, number>();

function getDailyLimit(): number {
  const parsed = Number(process.env.AI_DAILY_LIMIT ?? 60);
  if (!Number.isFinite(parsed) || parsed < 1) return 60;
  return Math.floor(parsed);
}

function getUtcDayStartIso(now: Date = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0)).toISOString();
}

export async function checkAndConsumeAiQuota(params: {
  userId: string;
  mode: "supabase" | "local-dev";
  endpoint: string;
  supabase?: SupabaseClient;
}): Promise<QuotaCheckResult> {
  const limit = getDailyLimit();
  const dayStartIso = getUtcDayStartIso();

  if (params.mode === "supabase") {
    const unavailable = { ok: false, remaining: 0, limit, unavailable: true };
    if (!params.supabase) return unavailable;
    try {
      const {data, error} = await params.supabase.rpc("reserve_ai_call", {
        p_limit: limit, p_endpoint: params.endpoint,
      });
      if (error || !Number.isInteger(data) || data < -1 || data >= limit) return unavailable;
      return { ok: data >= 0, remaining: Math.max(0, data), limit };
    } catch {
      return unavailable;
    }
  }

  // Apenas desenvolvimento local sem Supabase.
  const key = `${dayStartIso.slice(0, 10)}:${params.userId}`;
  const current = localUsageCounters.get(key) ?? 0;
  if (current >= limit) {
    return { ok: false, remaining: 0, limit };
  }
  localUsageCounters.set(key, current + 1);
  return { ok: true, remaining: Math.max(0, limit - current - 1), limit };
}
