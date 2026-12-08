import { Buffer } from "node:buffer";
import {
  ExplainErrorResponseSchema,
  ModuleSchema,
  SolvedQuestionResponseSchema,
  type ExplainErrorResponse,
  type Module,
  type SolvedQuestionResponse,
} from "@/domain/types";

const OPENROUTER_API = "https://openrouter.ai/api/v1";
const DEFAULT_FREE_MODEL = "openrouter/free";

type ImagePart = { type: "image_url"; image_url: { url: string } };
type OpenRouterResponse = {
  error?: unknown;
  choices?: Array<{
    error?: unknown;
    finish_reason?: string;
    message?: { content?: unknown };
  }>;
};

function getConfig() {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  const configuredModel = process.env.OPENROUTER_MODEL?.trim();
  const model = configuredModel || DEFAULT_FREE_MODEL;
  const isFreeModel = model === DEFAULT_FREE_MODEL || /^[a-z0-9_-]+\/[a-z0-9._-]+:free$/.test(model);
  return apiKey && isFreeModel ? { apiKey, model } : null;
}

export function isAiConfigured(): boolean {
  return getConfig() !== null;
}

export async function isAiImageInputUnsupported(): Promise<boolean> {
  const config = getConfig();
  // The free router selects different models for each request.
  if (!config || config.model === DEFAULT_FREE_MODEL) return false;

  try {
    const response = await fetch(`${OPENROUTER_API}/models/${config.model}/endpoints`, {
      headers: { Authorization: `Bearer ${config.apiKey}` },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(1_500),
    });
    if (!response.ok) return false;
    const { data } = await response.json() as {
      data?: { id?: unknown; architecture?: { input_modalities?: unknown } };
    };
    const modalities = data?.architecture?.input_modalities;
    return data?.id === config.model &&
      Array.isArray(modalities) &&
      modalities.includes("text") &&
      modalities.every((modality) => typeof modality === "string") &&
      !modalities.includes("image");
  } catch {
    // Unknown metadata leaves the decision to the actual inference endpoint.
    return false;
  }
}

function extractJsonText(raw: string): unknown {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  return JSON.parse(cleaned);
}

async function requestJson(
  prompt: string,
  { timeoutMs, maxTokens, image }: { timeoutMs: number; maxTokens: number; image?: ImagePart }
): Promise<unknown> {
  const config = getConfig();
  if (!config) throw new Error("AI_NOT_CONFIGURED");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${OPENROUTER_API}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
      redirect: "error",
      signal: controller.signal,
      body: JSON.stringify({
        model: config.model,
        messages: [
          { role: "user", content: image ? [{ type: "text", text: prompt }, image] : prompt },
        ],
        response_format: { type: "json_object" },
        max_tokens: maxTokens,
        provider: {
          require_parameters: true,
          allow_fallbacks: false,
          max_price: { prompt: 0, completion: 0, image: 0, request: 0 },
        },
      }),
    });

    if (!response.ok) {
      if (image && (response.status === 400 || response.status === 404)) {
        const body = await response.json() as { error?: { message?: unknown } } | null;
        const message = body?.error?.message;
        if (typeof message === "string" && /^No endpoints? found that support (?:base64 )?image (?:input|URLs?)\b/i.test(message)) {
          throw new Error("AI_IMAGE_UNAVAILABLE");
        }
      }
      throw new Error("AI_UPSTREAM_ERROR");
    }
    const result = (await response.json()) as OpenRouterResponse | null;
    const choice = result?.choices?.[0];
    const content = choice?.message?.content;
    if (result?.error || choice?.error || choice?.finish_reason !== "stop" || typeof content !== "string") {
      throw new Error("AI_UPSTREAM_ERROR");
    }
    return extractJsonText(content);
  } catch (error) {
    if (error instanceof Error && error.message === "AI_IMAGE_UNAVAILABLE") throw error;
    throw new Error(controller.signal.aborted ? "AI_TIMEOUT" : "AI_UPSTREAM_ERROR");
  } finally {
    clearTimeout(timer);
  }
}

export async function solveQuestionWithAi(input: {
  subjectName: string;
  text?: string;
  notes?: string;
  imageBytes?: Uint8Array;
  imageMimeType?: string;
}): Promise<SolvedQuestionResponse> {
  const prompt = [
    "Você é um tutor objetivo de concursos bancários brasileiros (banca Cesgranrio: BB, Caixa, BASA).",
    "Resolva a questão enviada pelo aluno de forma clara, curta e didática (ideal para quem dispersa fácil).",
    `Matéria informada: ${input.subjectName}.`,
    input.text ? `Texto/enunciado informado:\n${input.text}` : "",
    input.notes ? `Onde o aluno travou / observação:\n${input.notes}` : "",
    "Se houver imagem anexada, transcreva fielmente o enunciado em extractedQuestion. Se a imagem estiver parcialmente cortada ou ilegível, marque confidence como 'baixa' ou 'media' e explique o que ficou incerto.",
    "Responda EXCLUSIVAMENTE com um JSON válido com estas chaves exatas:",
    `{
  "extractedQuestion": "enunciado resumido ou transcrito da questão",
  "directAnswer": "resposta final direta ou alternativa correta",
  "confidence": "alta" | "media" | "baixa",
  "steps": ["passo 1 curto e claro", "passo 2..."],
  "trapOrRule": "pegadinha clássica ou regra-chave em 1-2 frases",
  "suggestedFlashcard": { "front": "pergunta curta de revisão", "back": "resposta objetiva" }
}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const image: ImagePart | undefined = input.imageBytes && input.imageMimeType
    ? {
        type: "image_url",
        image_url: {
          url: `data:${input.imageMimeType};base64,${Buffer.from(input.imageBytes).toString("base64")}`,
        },
      }
    : undefined;

  return SolvedQuestionResponseSchema.parse(await requestJson(prompt, {
    timeoutMs: 25_000,
    maxTokens: 1600,
    image,
  }));
}

export async function explainErrorWithAi(input: {
  statement: string;
  selectedOption: string;
  correctOption: string;
  explanation: string;
  subjectName?: string;
}): Promise<ExplainErrorResponse> {
  const prompt = [
    "Você é um tutor conciso para concursos bancários (Cesgranrio). Explique o erro do aluno sem rodeios, em português do Brasil.",
    input.subjectName ? `Matéria: ${input.subjectName}` : "",
    `Questão: ${input.statement}`,
    `Alternativa marcada pelo aluno: ${input.selectedOption}`,
    `Alternativa correta: ${input.correctOption}`,
    `Comentário base: ${input.explanation}`,
    "Responda EXCLUSIVAMENTE com um JSON válido com estas 3 chaves curtas:",
    `{
  "trap": "por que a alternativa marcada engana (máx. 2 frases)",
  "rule": "regra direta para nunca mais errar (máx. 2 frases)",
  "quickExample": "exemplo prático rápido ou gatilho de prova (máx. 2 frases)"
}`,
  ]
    .filter(Boolean)
    .join("\n");

  return ExplainErrorResponseSchema.parse(await requestJson(prompt, {
    timeoutMs: 18_000,
    maxTokens: 800,
  }));
}

export async function generateModuleWithAi(input: {
  trackId: string;
  subjectId: string;
  subjectName: string;
  topic: string;
  order: number;
}): Promise<Module> {
  const moduleId = `ai-${input.subjectId.slice(0, 10)}-${Date.now().toString(36)}`;

  const prompt = [
    "Você é um professor especialista em concursos bancários brasileiros (Cesgranrio: BB, Caixa, BASA).",
    `Gere um módulo completo de estudo ativo sobre o tema "${input.topic}" dentro da matéria "${input.subjectName}".`,
    "Regras rigorosas:",
    "- 3 cartões de micro-teoria objetivos (cada body com no máximo 420 caracteres, sem paredão de texto) + campo examTrap com pegadinha real de prova.",
    "- Exatamente 5 questões inéditas estilo Cesgranrio com 5 alternativas (A–E), correctIndex de 0 a 4 e explicação precisa. Verifique cálculos matemáticos antes de responder!",
    "- Exatamente 4 flashcards curtos de revisão espaçada.",
    "Responda EXCLUSIVAMENTE com JSON válido no formato exato:",
    `{
  "id": "${moduleId}",
  "trackId": "${input.trackId}",
  "subjectId": "${input.subjectId}",
  "title": "título curto do módulo",
  "order": ${input.order},
  "source": "ai_generated",
  "theoryCards": [{ "id": "${moduleId}-t1", "title": "...", "body": "...", "examTrap": "..." }],
  "questions": [{ "id": "${moduleId}-q1", "statement": "...", "options": ["...", "...", "...", "...", "..."], "correctIndex": 0, "explanation": "..." }],
  "flashcards": [{ "id": "${moduleId}-f1", "front": "...", "back": "..." }]
}`,
  ].join("\n");

  const parsed = await requestJson(prompt, {
    timeoutMs: 40_000,
    maxTokens: 5000,
  }) as Record<string, unknown>;
  return ModuleSchema.parse({
    ...parsed,
    id: moduleId,
    trackId: input.trackId,
    subjectId: input.subjectId,
    order: input.order,
    source: "ai_generated",
  });
}
