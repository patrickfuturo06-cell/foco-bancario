// @vitest-environment node
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { checkAndConsumeAiQuota } from "@/server/ai-quota";

function fakeQuotaStore(initialCount: number, synchronizeLegacyReads = false) {
  let count = initialCount;
  const waiting: ((result: { count: number; error: null }) => void)[] = [];
  const legacyQuery = {
    select: () => legacyQuery,
    eq: () => legacyQuery,
    gte: () => {
      if (!synchronizeLegacyReads) return Promise.resolve({ count, error: null });
      return new Promise((resolve) => {
        waiting.push(resolve);
        if (waiting.length === 2) {
          const snapshot = count;
          waiting.forEach((finish) => finish({ count: snapshot, error: null }));
        }
      });
    },
    insert: vi.fn(async () => {
      count += 1;
      return { error: null };
    }),
  };
  const reserveInDatabase = async (_name: string, { p_limit }: { p_limit: number }) => {
    await Promise.resolve();
    if (count >= p_limit) return { error: null, data: { ok: false, remaining: 0 } };
    count += 1;
    return { error: null, data: { ok: true, remaining: p_limit - count } };
  };
  const newClient = () => ({
    from: vi.fn(() => legacyQuery),
    rpc: vi.fn(reserveInDatabase),
  });
  return { newClient, count: () => count };
}

function supabaseQuota(client: object | undefined, endpoint = "solve-question") {
  return checkAndConsumeAiQuota({
    userId: "conta-ficticia",
    mode: "supabase",
    endpoint,
    supabase: client as SupabaseClient | undefined,
  });
}

beforeEach(() => vi.stubEnv("AI_DAILY_LIMIT", "50"));
afterEach(() => vi.unstubAllEnvs());

it("usa a reserva transacional compartilhada para clientes concorrentes e endpoints diferentes", async () => {
  const store = fakeQuotaStore(49, true);
  const first = store.newClient();
  const second = store.newClient();
  const results = await Promise.all([supabaseQuota(first), supabaseQuota(second, "generate-module")]);

  expect(store.count()).toBe(50);
  expect(results.filter((result) => result.ok)).toHaveLength(1);
  expect(results.filter((result) => !result.ok)).toEqual([
    { ok: false, reason: "exceeded", remaining: 0, limit: 50 },
  ]);
  expect(first.rpc).toHaveBeenCalledExactlyOnceWith("reserve_ai_quota", { p_endpoint: "solve-question", p_limit: 50 });
  expect(second.rpc).toHaveBeenCalledExactlyOnceWith("reserve_ai_quota", { p_endpoint: "generate-module", p_limit: 50 });
  expect(first.from).not.toHaveBeenCalled();
  expect(second.from).not.toHaveBeenCalled();
});

it.each([
  { data: null, error: { code: "PGRST202", message: "RPC ausente" } },
  { data: null, error: { code: "XX000", message: "Inserção falhou" } },
  { data: { ok: true, remaining: 50 }, error: null },
  { data: { ok: false, remaining: 1 }, error: null },
  { data: { ok: "true", remaining: 1 }, error: null },
  { data: null, error: null },
])("bloqueia inferência sem reserva confirmada", async (answer) => {
  const rpc = vi.fn().mockResolvedValue(answer);
  expect(await supabaseQuota({ rpc })).toEqual({
    ok: false, reason: "unavailable", remaining: 0, limit: 50,
  });
  expect(rpc).toHaveBeenCalledTimes(1);
});

it("bloqueia sessão sem cliente e exceção de transporte", async () => {
  const rpc = vi.fn().mockRejectedValue(new Error("Conexão perdida depois da tentativa"));
  const unavailable = { ok: false, reason: "unavailable", remaining: 0, limit: 50 };
  expect(await supabaseQuota(undefined)).toEqual(unavailable);
  expect(await supabaseQuota({ rpc })).toEqual(unavailable);
  expect(rpc).toHaveBeenCalledTimes(1);
});

it("limita configuração acima do teto e respeita configuração menor", async () => {
  const store = fakeQuotaStore(0);
  const client = store.newClient();
  vi.stubEnv("AI_DAILY_LIMIT", "5000");
  expect(await supabaseQuota(client)).toEqual({ ok: true, remaining: 49, limit: 50 });
  vi.stubEnv("AI_DAILY_LIMIT", "2");
  expect(await supabaseQuota(client)).toEqual({ ok: true, remaining: 0, limit: 2 });
  expect(await supabaseQuota(client)).toEqual({ ok: false, reason: "exceeded", remaining: 0, limit: 2 });
});

it("mantém o contador de desenvolvimento isolado por dia UTC e sem permitir em produção", async () => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("AI_DAILY_LIMIT", "1");
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date("2035-03-01T23:59:59.999Z"));
    const input = { mode: "local-dev" as const, userId: "local-ficticio", endpoint: "solve-question" };
    expect(await checkAndConsumeAiQuota(input)).toEqual({ ok: true, remaining: 0, limit: 1 });
    expect((await checkAndConsumeAiQuota(input)).ok).toBe(false);
    vi.setSystemTime(new Date("2035-03-02T00:00:00.000Z"));
    expect((await checkAndConsumeAiQuota(input)).ok).toBe(true);
    vi.stubEnv("NODE_ENV", "production");
    expect(await checkAndConsumeAiQuota({ ...input, userId: "outra-conta" })).toEqual({
      ok: false, reason: "unavailable", remaining: 0, limit: 1,
    });
  } finally {
    vi.useRealTimers();
  }
});
