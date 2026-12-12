import { NextRequest, NextResponse } from "next/server";
import { TutorRequestSchema } from "@/domain/tutor";
import { authorizeAiRequest } from "@/server/auth-guard";
import { checkAndConsumeAiQuota } from "@/server/ai-quota";
import { isAiConfigured, tutorWithAi } from "@/server/gemini-provider";

export const maxDuration = 45;
const headers = { "Cache-Control": "no-store, max-age=0" };
const fail = (status: number, code: string, message: string) =>
  NextResponse.json({ code, message }, { status, headers });

export async function POST(request: NextRequest) {
  const auth = await authorizeAiRequest(request);
  if (!auth.ok) return fail(auth.status, auth.code, auth.message);
  if (!isAiConfigured()) return fail(503, "AI_NOT_CONFIGURED", "O Professor está sem conexão com a IA.");

  let body: unknown;
  try {
    const reader = request.body?.getReader();
    const decoder = new TextDecoder();
    let json = "", size = 0;
    while (reader) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 100_000) {
        await reader.cancel();
        return fail(413, "TOO_LARGE", "O texto é muito longo. Reduza o conteúdo.");
      }
      json += decoder.decode(value, { stream: true });
    }
    body = JSON.parse(json + decoder.decode());
  } catch {
    return fail(400, "INVALID_JSON", "Não foi possível ler o pedido.");
  }
  const input = TutorRequestSchema.safeParse(body);
  if (!input.success) return fail(400, "VALIDATION_ERROR", "Confira o texto e os limites indicados.");
  const quota = await checkAndConsumeAiQuota({
    userId: auth.userId, mode: auth.mode, endpoint: "tutor", supabase: auth.supabase,
  });
  if (!quota.ok && quota.reason === "unavailable") return fail(503, "AI_QUOTA_UNAVAILABLE", "Não foi possível verificar a cota de IA.");
  if (!quota.ok) return fail(429, "AI_QUOTA_EXCEEDED", "Limite diário de IA atingido.");
  try {
    return NextResponse.json(await tutorWithAi(input.data, request.signal), { headers });
  } catch (error) {
    if (error instanceof Error && error.message === "AI_TIMEOUT") {
      return fail(504, "AI_TIMEOUT", "A resposta demorou demais. Tente um trecho menor.");
    }
    return fail(502, "AI_UPSTREAM_ERROR", "Resposta incompleta. Confira se o texto tem informações suficientes e tente novamente.");
  }
}
