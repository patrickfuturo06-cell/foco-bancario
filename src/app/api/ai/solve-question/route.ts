import { NextRequest, NextResponse } from "next/server";
import { authorizeAiRequest } from "@/server/auth-guard";
import { checkAndConsumeAiQuota } from "@/server/ai-quota";
import { isAiConfigured, isAiImageInputUnsupported, solveQuestionWithAi } from "@/server/openrouter-provider";
import { ALLOWED_IMAGE_MIME_TYPES, MAX_IMAGE_BYTES } from "@/storage/image-compress";

export const maxDuration = 30;

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

function imageUnavailableResponse() {
  return NextResponse.json(
    {
      code: "AI_IMAGE_UNAVAILABLE",
      message: "A configuração atual da IA não conseguiu receber a foto. Digite ou cole o enunciado para resolver só com texto.",
    },
    { status: 422, headers: NO_STORE }
  );
}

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
        message: "O OpenRouter ainda não foi configurado no servidor.",
      },
      { status: 503, headers: NO_STORE }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { code: "INVALID_PAYLOAD", message: "Envie os dados via multipart/form-data." },
      { status: 400, headers: NO_STORE }
    );
  }

  const text = String(formData.get("text") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();
  const subjectName = String(formData.get("subjectName") ?? formData.get("subjectId") ?? "Conhecimentos Bancários").trim();
  const imageEntry = formData.get("image");

  let imageBytes: Uint8Array | undefined;
  let imageMimeType: string | undefined;

  if (imageEntry && imageEntry instanceof Blob) {
    const mime = imageEntry.type.toLowerCase();
    if (!ALLOWED_IMAGE_MIME_TYPES.includes(mime as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
      return NextResponse.json(
        { code: "INVALID_IMAGE_MIME", message: "Envie apenas imagem JPG, PNG ou WebP." },
        { status: 400, headers: NO_STORE }
      );
    }
    if (imageEntry.size > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        { code: "IMAGE_TOO_LARGE", message: "A imagem excede o limite de 1,5 MB após compressão." },
        { status: 413, headers: NO_STORE }
      );
    }
    imageBytes = new Uint8Array(await imageEntry.arrayBuffer());
    imageMimeType = mime;
  }

  if (!text && !imageBytes) {
    return NextResponse.json(
      { code: "EMPTY_INPUT", message: "Envie uma foto/print ou digite o texto da questão." },
      { status: 400, headers: NO_STORE }
    );
  }

  if (imageBytes && await isAiImageInputUnsupported()) {
    return imageUnavailableResponse();
  }

  const quota = await checkAndConsumeAiQuota({
    userId: auth.userId,
    mode: auth.mode,
    endpoint: "solve-question",
    supabase: auth.supabase,
  });
  if (!quota.ok) {
    const unavailable = quota.reason === "unavailable";
    return NextResponse.json(
      {
        code: unavailable ? "AI_QUOTA_UNAVAILABLE" : "AI_QUOTA_EXCEEDED",
        message: unavailable
          ? "Não foi possível reservar uma tentativa de IA. Tente novamente em instantes."
          : "Limite diário de uso de IA atingido. Tente novamente amanhã.",
      },
      { status: unavailable ? 503 : 429, headers: NO_STORE }
    );
  }

  try {
    const result = await solveQuestionWithAi({
      subjectName,
      text: text || undefined,
      notes: notes || undefined,
      imageBytes,
      imageMimeType,
    });
    return NextResponse.json(result, { status: 200, headers: NO_STORE });
  } catch (err) {
    if (err instanceof Error && err.message === "AI_IMAGE_UNAVAILABLE") {
      return imageUnavailableResponse();
    }

    const isTimeout = err instanceof Error && err.message === "AI_TIMEOUT";
    return NextResponse.json(
      {
        code: isTimeout ? "AI_TIMEOUT" : "AI_UPSTREAM_ERROR",
        message: isTimeout
          ? "A IA demorou demais para responder. Tente novamente com uma imagem mais nítida."
          : "Não foi possível resolver a questão agora. Tente novamente em instantes.",
      },
      { status: isTimeout ? 504 : 502, headers: NO_STORE }
    );
  }
}
