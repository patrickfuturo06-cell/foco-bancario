import { afterEach, describe, expect, it } from "vitest";
import { GET } from "@/app/api/health/route";

describe("GET /api/health", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("retorna 200 com Cache-Control no-store e flags falsas quando env está vazia", async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    delete process.env.OPENROUTER_API_KEY;
    delete process.env.OPENROUTER_MODEL;
    process.env.GEMINI_API_KEY = "mock-legacy-key";
    delete process.env.ALLOWED_USER_EMAILS;
    delete process.env.ALLOWED_USER_IDS;

    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");

    const body = await response.json();
    expect(body.ok).toBe(true);
    expect(typeof body.timestamp).toBe("string");
    expect(body.features).toEqual({
      supabaseConfigured: false,
      aiConfigured: false,
      allowlistConfigured: false,
    });
  });

  it.each(["openrouter/auto", "example/model"])(
    "mantém a IA desativada com modelo explícito fora do plano gratuito (%s)",
    async (model) => {
      process.env.OPENROUTER_API_KEY = "mock-openrouter-key";
      process.env.OPENROUTER_MODEL = model;

      expect((await (await GET()).json()).features.aiConfigured).toBe(false);
    }
  );

  it.each([undefined, "", "   "])(
    "usa o modelo gratuito padrão com chave presente e OPENROUTER_MODEL vazio (%s)",
    async (model) => {
      process.env.OPENROUTER_API_KEY = "mock-openrouter-key";
      if (model === undefined) delete process.env.OPENROUTER_MODEL;
      else process.env.OPENROUTER_MODEL = model;

      expect((await (await GET()).json()).features.aiConfigured).toBe(true);
    }
  );

  it("reporta features true sem jamais vazar valores das chaves", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_secret_value";
    process.env.OPENROUTER_API_KEY = "mock-openrouter-key";
    process.env.OPENROUTER_MODEL = "openrouter/free";
    process.env.ALLOWED_USER_EMAILS = "patrick@example.com";

    const response = await GET();
    const raw = await response.text();
    expect(raw).not.toContain("mock-openrouter-key");
    expect(raw).not.toContain("sb_publishable_secret_value");
    expect(raw).not.toContain("patrick@example.com");

    const body = JSON.parse(raw);
    expect(body.features).toEqual({
      supabaseConfigured: true,
      aiConfigured: true,
      allowlistConfigured: true,
    });
  });
});
