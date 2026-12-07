// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { authorizeAiRequest } from "@/server/auth-guard";

describe("authorizeAiRequest (fail-closed em produção)", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("permite modo local-dev fora de produção quando Supabase não está configurado", async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    (process.env as Record<string, string>).NODE_ENV = "test";

    const req = new NextRequest("http://localhost/api/ai/explain-error", { method: "POST" });
    const res = await authorizeAiRequest(req);
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.mode).toBe("local-dev");
  });

  it("falha fechado (401) em produção se Supabase não estiver configurado", async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    (process.env as Record<string, string>).NODE_ENV = "production";

    const req = new NextRequest("https://foco.vercel.app/api/ai/explain-error", { method: "POST" });
    const res = await authorizeAiRequest(req);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.status).toBe(401);
  });
});
