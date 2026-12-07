import type { SupabaseClient } from "@supabase/supabase-js";

export interface QuotaCheckResult {
  ok: boolean;
  remaining: number;
  limit?: number;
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

  if (params.mode === "supabase" && params.supabase) {
    const { count, error } = await params.supabase
      .from("ai_usage_logs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", params.userId)
      .gte("created_at", dayStartIso);

    if (!error && typeof count === "number") {
      if (count >= limit) {
        return { ok: false, remaining: 0, limit };
      }
      await params.supabase.from("ai_usage_logs").insert({
        user_id: params.userId,
        endpoint: params.endpoint,
      });
      return { ok: true, remaining: Math.max(0, limit - count - 1), limit };
    }
  }

  // Fallback for local dev without Supabase
  const key = `${dayStartIso.slice(0, 10)}:${params.userId}`;
  const current = localUsageCounters.get(key) ?? 0;
  if (current >= limit) {
    return { ok: false, remaining: 0, limit };
  }
  localUsageCounters.set(key, current + 1);
  return { ok: true, remaining: Math.max(0, limit - current - 1), limit };
}
