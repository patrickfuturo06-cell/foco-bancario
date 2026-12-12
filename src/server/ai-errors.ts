import { NextResponse } from "next/server";

const headers = { "Cache-Control": "no-store, max-age=0" };

export const MAX_AI_TEXT_BYTES = 100_000;

export function rejectOversizedText(data: object) {
  if (Buffer.byteLength(JSON.stringify(data)) <= MAX_AI_TEXT_BYTES) return null;
  return NextResponse.json(
    { code: "TOO_LARGE", message: "O texto é muito longo. Reduza o conteúdo." },
    { status: 413, headers }
  );
}

export function aiFailure(error: unknown, fallback: string) {
  const code = error instanceof Error ? error.message : "";
  if (code === "AI_UPSTREAM_BUSY") {
    return NextResponse.json(
      { code, message: "A IA está ocupada. Tente novamente em alguns minutos." },
      { status: 503, headers }
    );
  }
  if (code === "AI_TIMEOUT") {
    return NextResponse.json(
      { code, message: "A resposta demorou demais. Tente um pedido mais curto." },
      { status: 504, headers }
    );
  }
  return NextResponse.json({ code: "AI_UPSTREAM_ERROR", message: fallback }, { status: 502, headers });
}
