// @vitest-environment node
import { CURATED_MODULES } from "@/content/catalog";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as explainPost } from "@/app/api/ai/explain-error/route";
import { POST as generatePost } from "@/app/api/ai/generate-module/route";
import { POST as solvePost } from "@/app/api/ai/solve-question/route";
import { authorizeAiRequest } from "@/server/auth-guard";
import { checkAndConsumeAiQuota } from "@/server/ai-quota";

vi.mock("@/server/auth-guard", () => ({ authorizeAiRequest: vi.fn() }));
vi.mock("@/server/ai-quota", () => ({ checkAndConsumeAiQuota: vi.fn() }));

const key = "mock-scanner-only";
const fetchMock = vi.fn<typeof fetch>();
const solved = {
  extractedQuestion: "Quanto é dois mais dois?",
  directAnswer: "Quatro",
  confidence: "alta",
  steps: ["Some duas unidades a duas unidades."],
  trapOrRule: "Conte a partir do primeiro total.",
  suggestedFlashcard: { front: "Quanto é 2 + 2?", back: "Quatro" },
};

function completion(result: unknown) {
  return Response.json({ choices: [{
    finish_reason: "stop",
    message: { content: JSON.stringify(result) },
  }] });
}

function scannerRequest(mime?: string) {
  const form = new FormData();
  form.set("subjectName", "Matéria fictícia");
  if (mime) {
    form.set("image", new File([new Uint8Array([1, 2, 3])], `questao.${mime.split("/")[1]}`, { type: mime }));
  } else {
    form.set("text", solved.extractedQuestion);
  }
  return new NextRequest("http://localhost/api/ai/solve-question", { method: "POST", body: form });
}

function jsonRequest(endpoint: string, body: object) {
  return new NextRequest(`http://localhost/api/ai/${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function sentRequest(index = 0) {
  const [url, init] = fetchMock.mock.calls[index];
  return { url, init, payload: JSON.parse(String(init?.body)) };
}

describe("Rotas de IA com transporte OpenRouter simulado", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("OPENROUTER_API_KEY", key);
    vi.stubEnv("OPENROUTER_MODEL", "openrouter/free");
    vi.mocked(authorizeAiRequest).mockResolvedValue({
      ok: true, userId: "usuario-ficticio", email: null, mode: "supabase",
    });
    vi.mocked(checkAndConsumeAiQuota).mockResolvedValue({ ok: true, remaining: 49, limit: 50 });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  it("envia texto com chave apenas no cabeçalho, JSON e preço máximo zero", async () => {
    fetchMock.mockResolvedValueOnce(completion(solved));
    const response = await solvePost(scannerRequest());
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect((await response.json())).toEqual(solved);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const { url, init, payload } = sentRequest();
    expect(url).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect(init).toMatchObject({
      method: "POST",
      redirect: "error",
      cache: "no-store",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    });
    expect(String(init?.body)).not.toContain(key);
    expect(payload).toMatchObject({
      model: "openrouter/free",
      messages: [{ role: "user", content: expect.stringContaining(solved.extractedQuestion) }],
      max_tokens: 1600,
      response_format: { type: "json_object" },
      provider: {
        require_parameters: true,
        allow_fallbacks: false,
        max_price: { prompt: 0, completion: 0, request: 0, image: 0 },
      },
    });
    expect(payload).not.toHaveProperty("models");
    expect(payload).not.toHaveProperty("reasoning");
  });

  it("envia uma foto ao Luna com os tetos de preço e raciocínio médio", async () => {
    vi.stubEnv("OPENROUTER_MODEL", "openai/gpt-6-luna");
    fetchMock.mockResolvedValueOnce(Response.json({
      data: { id: "openai/gpt-6-luna", architecture: { input_modalities: ["text", "image"] } },
    })).mockResolvedValueOnce(completion(solved));
    expect((await solvePost(scannerRequest("image/jpeg"))).status).toBe(200);
    expect(sentRequest(1).payload).toMatchObject({
      model: "openai/gpt-6-luna", reasoning: { effort: "medium", exclude: true },
      provider: { allow_fallbacks: false, require_parameters: true,
        max_price: { prompt: 0.1, completion: 0.5, request: 0, image: 0 } },
    });
    expect(checkAndConsumeAiQuota).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("usa openrouter/free com chave presente e OPENROUTER_MODEL ausente", async () => {
    vi.stubEnv("OPENROUTER_MODEL", "");
    fetchMock.mockResolvedValueOnce(completion(solved));
    const response = await solvePost(scannerRequest());
    expect(response.status).toBe(200);
    expect(sentRequest().payload.model).toBe("openrouter/free");
  });

  it.each(["image/png", "image/jpeg", "image/webp"])("envia %s como imagem inline", async (mime) => {
    vi.stubEnv("OPENROUTER_MODEL", "example/vision:free");
    fetchMock.mockResolvedValueOnce(Response.json({
      data: { id: "example/vision:free", architecture: { input_modalities: ["text", "image"] } },
    })).mockResolvedValueOnce(completion(solved));
    const response = await solvePost(scannerRequest(mime));
    expect(response.status, await response.clone().text()).toBe(200);
    expect(sentRequest(1).payload).toMatchObject({
      model: "example/vision:free",
      messages: [{
        role: "user",
        content: [
          { type: "text", text: expect.stringContaining("Matéria fictícia") },
          { type: "image_url", image_url: { url: `data:${mime};base64,AQID` } },
        ],
      }],
    });
  });

  it("bloqueia modelo comprovadamente sem imagem antes de consumir cota", async () => {
    vi.stubEnv("OPENROUTER_MODEL", "example/text:free");
    fetchMock.mockResolvedValueOnce(Response.json({
      data: { id: "example/text:free", architecture: { input_modalities: ["text"] } },
    }));
    const response = await solvePost(scannerRequest("image/png"));
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ code: "AI_IMAGE_UNAVAILABLE" });
    expect(checkAndConsumeAiQuota).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("https://openrouter.ai/api/v1/models/example/text:free/endpoints");
    expect(fetchMock.mock.calls[0][1]).not.toHaveProperty("body");
  });

  it("orienta o uso de texto quando o roteamento rejeita o formato de imagem", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({
      error: { message: `No endpoints found that support base64 image input. ${key}` },
    }, { status: 404 }));
    const response = await solvePost(scannerRequest("image/jpeg"));
    expect(response.status).toBe(422);
    const body = await response.text();
    expect(body).toContain("AI_IMAGE_UNAVAILABLE");
    expect(body).toContain("só com texto");
    expect(body).not.toContain(key);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    { data: { id: "example/other:free", architecture: { input_modalities: ["text"] } } },
    { data: { id: "example/vision:free", architecture: { input_modalities: [] } } },
    { data: { id: "example/vision:free", architecture: { input_modalities: ["text", null] } } },
    { data: { id: "example/vision:free" } },
  ])("deixa o provedor decidir quando o catálogo é inconclusivo", async (catalog) => {
    vi.stubEnv("OPENROUTER_MODEL", "example/vision:free");
    fetchMock.mockResolvedValueOnce(Response.json(catalog)).mockResolvedValueOnce(completion(solved));
    expect((await solvePost(scannerRequest("image/png"))).status).toBe(200);
    expect(checkAndConsumeAiQuota).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("continua a resolução quando a consulta do catálogo falha", async () => {
    vi.stubEnv("OPENROUTER_MODEL", "example/vision:free");
    fetchMock.mockRejectedValueOnce(new Error("catálogo indisponível")).mockResolvedValueOnce(completion(solved));
    expect((await solvePost(scannerRequest("image/png"))).status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("mantém erro genérico para um 404 que não identifica falta de visão", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({
      error: { message: "No endpoints found for the selected model" },
    }, { status: 404 }));
    expect((await solvePost(scannerRequest("image/png"))).status).toBe(502);
  });

  it("continua aceitando texto em modelo fixo sem consultar o catálogo", async () => {
    vi.stubEnv("OPENROUTER_MODEL", "example/text:free");
    fetchMock.mockResolvedValueOnce(completion(solved));
    expect((await solvePost(scannerRequest())).status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(sentRequest().payload.model).toBe("example/text:free");
  });

  it("preserva o contrato de explicação de erro", async () => {
    vi.stubEnv("OPENROUTER_MODEL", "openai/gpt-6-luna");
    const explanation = { trap: "Confundiu as operações.", rule: "Some os valores.", quickExample: "Dois mais dois dá quatro." };
    fetchMock.mockResolvedValueOnce(completion(explanation));
    const result = await explainPost(jsonRequest("explain-error", {
      statement: solved.extractedQuestion, selectedOption: "Três", correctOption: "Quatro", explanation: "Some dois a dois.",
    }));
    expect(result.status).toBe(200);
    expect(await result.json()).toEqual(explanation);
    expect(sentRequest().payload.reasoning.effort).toBe("low");
  });

  it("valida o módulo e preserva trilha, matéria e ordem escolhidas no servidor", async () => {
    vi.stubEnv("OPENROUTER_MODEL", "openai/gpt-6-luna");
    fetchMock.mockResolvedValueOnce(completion({
      trackId: "trilha-errada",
      subjectId: "materia-errada",
      order: 999,
      source: "manual",
      title: "Operações fictícias",
      theoryCards: Array.from({ length: 3 }, (_, i) => ({
        id: `t${i}`, title: "Soma", body: "Some os inteiros da questão.", examTrap: "Cuidado com os sinais.",
      })),
      questions: Array.from({ length: 5 }, (_, i) => ({
        id: `q${i}`, statement: `Quanto é 2 + ${i}?`, options: ["2", "3", "4", "5", "6"],
        correctIndex: i, explanation: "Adicione o segundo valor.",
      })),
      flashcards: Array.from({ length: 4 }, (_, i) => ({ id: `f${i}`, ...solved.suggestedFlashcard })),
    }));
    const result = await generatePost(jsonRequest("generate-module", {
      trackId: "trilha-teste", subjectId: "materia-teste", subjectName: "Matéria fictícia",
      topic: "Aritmética fictícia", order: 2,
    }));
    expect(result.status).toBe(200);
    const body = await result.json();
    expect(body).toMatchObject({
      id: expect.stringMatching(/^ai-/), trackId: "trilha-teste", subjectId: "materia-teste",
      order: 2, source: "ai_generated",
    });
    expect(body.questions).toHaveLength(5);
    expect(body.questions[0].id).toBe(body.id + "-q1");
    expect(sentRequest().payload.reasoning.effort).toBe("high");
  });

  it.each(["alternativas repetidas", "questões a menos", "flashcards a menos"])(
    "recusa módulo com %s antes de salvá-lo", async (problem) => {
      const lesson = structuredClone(CURATED_MODULES[0]);
      const options = lesson.questions[0].options;
      if (problem === "alternativas repetidas") options[1] = " " + options[0] + "  ";
      if (problem === "questões a menos") lesson.questions.pop();
      if (problem === "flashcards a menos") lesson.flashcards.pop();
      fetchMock.mockResolvedValueOnce(completion(lesson));
      const result = await generatePost(jsonRequest("generate-module", {
        trackId: "t", subjectId: "s", subjectName: "Bancos", topic: "Crédito",
      }));
      expect(result.status).toBe(502);
      expect(await result.json()).toMatchObject({ code: "AI_UPSTREAM_ERROR" });
    },
  );

  it("recusa textos excessivos antes de reservar ou encaminhar ao modelo", async () => {
    const long = "é".repeat(51_000);
    const form = new FormData();
    form.set("text", long);
    const requests = [
      solvePost(new NextRequest("http://localhost/api/ai/solve-question", { method: "POST", body: form })),
      explainPost(jsonRequest("explain-error", {
        statement: long, selectedOption: "A", correctOption: "B", explanation: "Resposta longa",
      })),
      generatePost(jsonRequest("generate-module", {
        trackId: "t", subjectId: "s", subjectName: long, topic: "Aritmética",
      })),
    ];
    const responses = await Promise.all(requests);
    expect(responses.map(response => response.status)).toEqual([413, 413, 413]);
    expect(checkAndConsumeAiQuota).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("bloqueia modelo pago antes de consultar cota ou provedor", async () => {
    vi.stubEnv("OPENROUTER_MODEL", "example/paid");
    expect((await solvePost(scannerRequest())).status).toBe(503);
    expect(checkAndConsumeAiQuota).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("bloqueia chamada com cota esgotada", async () => {
    vi.mocked(checkAndConsumeAiQuota).mockResolvedValueOnce({ ok: false, reason: "exceeded", remaining: 0, limit: 50 });
    expect((await solvePost(scannerRequest())).status).toBe(429);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ["Scanner", () => solvePost(scannerRequest())],
    ["Explicação", () => explainPost(jsonRequest("explain-error", {
      statement: solved.extractedQuestion, selectedOption: "A", correctOption: "B", explanation: "Some os valores.",
    }))],
    ["Módulo", () => generatePost(jsonRequest("generate-module", {
      trackId: "trilha-teste", subjectId: "materia-teste", subjectName: "Matéria fictícia", topic: "Aritmética fictícia",
    }))],
  ] as const)("%s retorna 503 sem inferência quando a reserva falha", async (_name, runRoute) => {
    vi.mocked(checkAndConsumeAiQuota).mockResolvedValueOnce({
      ok: false, reason: "unavailable", remaining: 0, limit: 50,
    });
    const response = await runRoute();
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(await response.json()).toMatchObject({ code: "AI_QUOTA_UNAVAILABLE" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([402, 429, 503])("sanitiza erro %s do OpenRouter sem repetir chamada", async (status) => {
    fetchMock.mockResolvedValueOnce(Response.json({ error: { message: key } }, { status }));
    const response = await solvePost(scannerRequest());
    expect(response.status).toBe(status === 402 ? 502 : 503);
    const body = await response.text();
    expect(body).toContain(status === 402 ? "AI_UPSTREAM_ERROR" : "AI_UPSTREAM_BUSY");
    expect(body).not.toContain(key);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    { error: { message: key } },
    { choices: [] },
    { choices: [{ finish_reason: "stop", message: { content: "resposta inválida" } }] },
    { choices: [{ finish_reason: "length", message: { content: JSON.stringify(solved) } }] },
    { choices: [{ finish_reason: "stop", message: { content: "{}" } }] },
  ])("recusa envelope incompleto ou conteúdo inválido", async (payload) => {
    fetchMock.mockResolvedValueOnce(Response.json(payload));
    const response = await solvePost(scannerRequest());
    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain(key);
  });

  it("aborta a leitura da resposta ao atingir o prazo do Scanner", async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementationOnce(async (_url, init) => {
      const response = new Response();
      vi.spyOn(response, "json").mockImplementation(() => new Promise((_, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("simulated abort")));
      }));
      return response;
    });
    const pendingResponse = solvePost(scannerRequest());
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await vi.advanceTimersByTimeAsync(25_000);
    const response = await pendingResponse;
    expect(sentRequest().init?.signal?.aborted).toBe(true);
    expect(response.status).toBe(504);
    expect(await response.json()).toMatchObject({ code: "AI_TIMEOUT" });
  });
});
