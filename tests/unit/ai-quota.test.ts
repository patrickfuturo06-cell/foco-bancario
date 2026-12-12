import { it, expect, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { checkAndConsumeAiQuota } from "@/server/ai-quota";

it("reserva a última vaga uma vez e não libera IA se o controle remoto falhar", async () => {
  vi.stubEnv("AI_DAILY_LIMIT", "60");
  const rpc = vi
    .fn()
    .mockResolvedValueOnce({ data: 0 })
    .mockResolvedValueOnce({ data: -1 })
    .mockResolvedValueOnce({ error: { message: "indisponível" } })
    .mockRejectedValueOnce(Error("offline"));
  const check = () =>
    checkAndConsumeAiQuota({
      mode: "supabase",
      userId: "demo",
      endpoint: "tutor",
      supabase: { rpc } as unknown as SupabaseClient,
    });
  try {
    const pair = await Promise.all([check(), check()]);
    expect(pair.map((item) => item.ok)).toEqual([true, false]);
    expect(rpc).toHaveBeenCalledWith("reserve_ai_call", { p_limit: 60, p_endpoint: "tutor" });
    expect(await check()).toMatchObject({ ok: false, unavailable: true });
    expect(await check()).toMatchObject({ ok: false, unavailable: true });
  } finally {
    vi.unstubAllEnvs();
  }
});
