import { GoogleGenAI } from "@google/genai";
import {
  ExplainErrorResponseSchema,
  ModuleSchema,
  SolvedQuestionResponseSchema,
  type ExplainErrorResponse,
  type Module,
  type SolvedQuestionResponse,
} from "@/domain/types";

const DEFAULT_AI_MODEL = "gemini-2.5-flash";

export function isAiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

function getClient(): { ai: GoogleGenAI; model: string } {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("AI_NOT_CONFIGURED");
  }
  const model = process.env.AI_MODEL?.trim() || DEFAULT_AI_MODEL;
  return { ai: new GoogleGenAI({ apiKey }), model };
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

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("AI_TIMEOUT")), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function solveQuestionWithAi(input: {
  subjectName: string;
  text?: string;
  notes?: string;
  imageBytes?: Uint8Array;
  imageMimeType?: string;
}): Promise<SolvedQuestionResponse> {
  const { ai, model } = getClient();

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

  const parts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [
    { text: prompt },
  ];

  if (input.imageBytes && input.imageMimeType) {
    parts.push({
      inlineData: {
        data: Buffer.from(input.imageBytes).toString("base64"),
        mimeType: input.imageMimeType,
      },
    });
  }

  const response = await withTimeout(
    ai.models.generateContent({
      model,
      contents: [{ role: "user", parts }],
      config: {
        responseMimeType: "application/json",
        temperature: 0.2,
      },
    }),
    25_000
  );

  const rawText = response.text ?? "";
  return SolvedQuestionResponseSchema.parse(extractJsonText(rawText));
}

export async function explainErrorWithAi(input: {
  statement: string;
  selectedOption: string;
  correctOption: string;
  explanation: string;
  subjectName?: string;
}): Promise<ExplainErrorResponse> {
  const { ai, model } = getClient();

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

  const response = await withTimeout(
    ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        temperature: 0.2,
      },
    }),
    18_000
  );

  return ExplainErrorResponseSchema.parse(extractJsonText(response.text ?? ""));
}

export async function generateModuleWithAi(input: {
  trackId: string;
  subjectId: string;
  subjectName: string;
  topic: string;
  order: number;
}): Promise<Module> {
  const { ai, model } = getClient();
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

  const response = await withTimeout(
    ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        temperature: 0.3,
      },
    }),
    40_000
  );

  const parsed = extractJsonText(response.text ?? "") as Record<string, unknown>;
  return ModuleSchema.parse({
    ...parsed,
    id: moduleId,
    trackId: input.trackId,
    subjectId: input.subjectId,
    order: input.order,
    source: "ai_generated",
  });
}
