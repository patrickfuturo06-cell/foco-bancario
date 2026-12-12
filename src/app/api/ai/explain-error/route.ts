import { NextRequest, NextResponse } from "next/server";
import { ExplainErrorRequestSchema } from "@/domain/types";
import { authorizeAiRequest } from "@/server/auth-guard";
import { checkAndConsumeAiQuota } from "@/server/ai-quota";
import { explainErrorWithAi, isAiConfigured } from "@/server/gemini-provider";

export const maxDuration = 20;

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

export async function POST(request: NextRequest) {
  const auth = await authorizeAiRequest(request);
  if (!auth.ok) {
    return NextResponse.json(
      { code: auth.code, message: auth.message },
      { status: auth.status, headers: NO_STORE }
    );
  }

  if (!isAiConfigured()) {
    return NextResponse.json(
      {
        code: "AI_NOT_CONFIGURED",
        message: "A chave GEMINI_API_KEY ainda não foi configurada no servidor.",
      },
      { status: 503, headers: NO_STORE }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { code: "INVALID_JSON", message: "Corpo JSON inválido." },
      { status: 400, headers: NO_STORE }
    );
  }

  const parsed = ExplainErrorRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { code: "VALIDATION_ERROR", message: "Dados insuficientes para explicar o erro." },
      { status: 400, headers: NO_STORE }
    );
  }

  const quota = await checkAndConsumeAiQuota({
    userId: auth.userId,
    mode: auth.mode,
    endpoint: "explain-error",
    supabase: auth.supabase,
  });
  if (!quota.ok && quota.reason === "unavailable") {
    return NextResponse.json(
      { code: "AI_QUOTA_UNAVAILABLE", message: "Não foi possível verificar a cota de IA." },
      { status: 503, headers: NO_STORE }
    );
  }
  if (!quota.ok) {
    return NextResponse.json(
      {
        code: "AI_QUOTA_EXCEEDED",
        message: "Limite diário de uso de IA atingido.",
      },
      { status: 429, headers: NO_STORE }
    );
  }

  try {
    const result = await explainErrorWithAi(parsed.data);
    return NextResponse.json(result, { status: 200, headers: NO_STORE });
  } catch (err) {
    const isTimeout = err instanceof Error && err.message === "AI_TIMEOUT";
    return NextResponse.json(
      {
        code: isTimeout ? "AI_TIMEOUT" : "AI_UPSTREAM_ERROR",
        message: "Não foi possível gerar a explicação agora.",
      },
      { status: isTimeout ? 504 : 502, headers: NO_STORE }
    );
  }
}
