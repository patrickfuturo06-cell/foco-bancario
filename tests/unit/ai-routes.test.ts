// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/server/auth-guard", () => ({
  authorizeAiRequest: vi.fn(),
}));

vi.mock("@/server/ai-quota", () => ({
  checkAndConsumeAiQuota: vi.fn(),
}));

vi.mock("@/server/openrouter-provider", () => ({
  isAiConfigured: vi.fn(),
  isAiImageInputUnsupported: vi.fn(async () => false),
  solveQuestionWithAi: vi.fn(),
  explainErrorWithAi: vi.fn(),
  generateModuleWithAi: vi.fn(),
}));

import { authorizeAiRequest } from "@/server/auth-guard";
import { checkAndConsumeAiQuota } from "@/server/ai-quota";
import {
  explainErrorWithAi,
  generateModuleWithAi,
  isAiConfigured,
  solveQuestionWithAi,
} from "@/server/openrouter-provider";
import { POST as solvePost } from "@/app/api/ai/solve-question/route";
import { POST as explainPost } from "@/app/api/ai/explain-error/route";
import { POST as generatePost } from "@/app/api/ai/generate-module/route";

describe("Rotas /api/ai/* (Segurança, cota, MIME/tamanho e Zod)", () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it("Review Focus #5: retorna 401 sem sessão e 403 fora da allowlist", async () => {
    vi.mocked(authorizeAiRequest).mockResolvedValueOnce({
      ok: false,
      status: 401,
      code: "UNAUTHORIZED",
      message: "Faça login para usar a IA.",
    });

    const req401 = new NextRequest("http://localhost/api/ai/explain-error", {
      method: "POST",
      body: JSON.stringify({}),
      headers: { "content-type": "application/json" },
    });
    const res401 = await explainPost(req401);
    expect(res401.status).toBe(401);

    vi.mocked(authorizeAiRequest).mockResolvedValueOnce({
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "Conta não autorizada.",
    });
    const req403 = new NextRequest("http://localhost/api/ai/explain-error", {
      method: "POST",
      body: JSON.stringify({}),
      headers: { "content-type": "application/json" },
    });
    const res403 = await explainPost(req403);
    expect(res403.status).toBe(403);
  });

  it("Review Focus #5: retorna 503 AI_NOT_CONFIGURED sem configuração do OpenRouter", async () => {
    vi.mocked(authorizeAiRequest).mockResolvedValueOnce({
      ok: true,
      userId: "u1",
      email: "patrick@example.com",
      mode: "supabase",
    });
    vi.mocked(isAiConfigured).mockReturnValueOnce(false);

    const req = new NextRequest("http://localhost/api/ai/explain-error", {
      method: "POST",
      body: JSON.stringify({
        statement: "Q?",
        selectedOption: "A",
        correctOption: "B",
        explanation: "Porque B.",
      }),
      headers: { "content-type": "application/json" },
    });
    const res = await explainPost(req);
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.code).toBe("AI_NOT_CONFIGURED");
  });

  it("Review Focus #4: rejeita MIME inválido (400) e arquivo > 1,5 MB (413) em solve-question", async () => {
    vi.mocked(authorizeAiRequest).mockResolvedValue({
      ok: true,
      userId: "u1",
      email: "patrick@example.com",
      mode: "supabase",
    });
    vi.mocked(isAiConfigured).mockReturnValue(true);
    vi.mocked(checkAndConsumeAiQuota).mockResolvedValue({ ok: true, remaining: 49, limit: 50 });

    const formPdf = new FormData();
    formPdf.append("subjectId", "matematica-financeira");
    formPdf.append("image", new File([new Uint8Array([1, 2, 3])], "a.pdf", { type: "application/pdf" }));
    const reqPdf = new NextRequest("http://localhost/api/ai/solve-question", {
      method: "POST",
      body: formPdf,
    });
    const resPdf = await solvePost(reqPdf);
    expect(resPdf.status).toBe(400);

    const formBig = new FormData();
    formBig.append("subjectId", "matematica-financeira");
    formBig.append("image", new File([new Uint8Array(1_600_000)], "big.jpg", { type: "image/jpeg" }));
    const reqBig = new NextRequest("http://localhost/api/ai/solve-question", {
      method: "POST",
      body: formBig,
    });
    const resBig = await solvePost(reqBig);
    expect(resBig.status).toBe(413);
  });

  it("retorna 429 quando cota diária excedida", async () => {
    vi.mocked(authorizeAiRequest).mockResolvedValueOnce({
      ok: true,
      userId: "u1",
      email: "patrick@example.com",
      mode: "supabase",
    });
    vi.mocked(isAiConfigured).mockReturnValueOnce(true);
    vi.mocked(checkAndConsumeAiQuota).mockResolvedValueOnce({
      ok: false,
      reason: "exceeded",
      remaining: 0,
      limit: 50,
    });

    const form = new FormData();
    form.append("subjectId", "matematica-financeira");
    form.append("text", "Qual o montante de 1000 a 10% por 2 meses?");
    const req = new NextRequest("http://localhost/api/ai/solve-question", {
      method: "POST",
      body: form,
    });
    const res = await solvePost(req);
    expect(res.status).toBe(429);
    const body = await res.json();
    expect(body.code).toBe("AI_QUOTA_EXCEEDED");
  });

  it("retorna JSON validado por Zod nos três endpoints quando autorizado", async () => {
    vi.mocked(authorizeAiRequest).mockResolvedValue({
      ok: true,
      userId: "u1",
      email: "patrick@example.com",
      mode: "supabase",
    });
    vi.mocked(isAiConfigured).mockReturnValue(true);
    vi.mocked(checkAndConsumeAiQuota).mockResolvedValue({ ok: true, remaining: 48, limit: 50 });

    vi.mocked(solveQuestionWithAi).mockResolvedValueOnce({
      extractedQuestion: "Montante de 1000 a 10% a.m. por 2 meses",
      directAnswer: "R$ 1.210,00",
      confidence: "alta",
      steps: ["M = 1000 × (1,10)²", "M = 1000 × 1,21 = 1210"],
      trapOrRule: "Juros compostos incidem sobre o montante acumulado.",
      suggestedFlashcard: {
        front: "Fórmula do montante em juros compostos",
        back: "M = C × (1 + i)^n",
      },
    });

    const form = new FormData();
    form.append("subjectId", "matematica-financeira");
    form.append("text", "Montante de 1000 a 10% a.m. por 2 meses");
    const resSolve = await solvePost(
      new NextRequest("http://localhost/api/ai/solve-question", { method: "POST", body: form })
    );
    expect(resSolve.status).toBe(200);
    const solved = await resSolve.json();
    expect(solved.directAnswer).toBe("R$ 1.210,00");

    vi.mocked(explainErrorWithAi).mockResolvedValueOnce({
      trap: "Confundiu CMN (normativo) com Bacen (supervisor).",
      rule: "CMN define normas; Banco Central fiscaliza e executa.",
      quickExample: "Se a questão falar em fiscalizar bancos, marque Bacen.",
    });

    const resExplain = await explainPost(
      new NextRequest("http://localhost/api/ai/explain-error", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          statement: "Quem fiscaliza bancos?",
          selectedOption: "CMN",
          correctOption: "Banco Central",
          explanation: "Bacen supervisiona o SFN.",
        }),
      })
    );
    expect(resExplain.status).toBe(200);
    expect((await resExplain.json()).rule).toContain("Banco Central");

    vi.mocked(generateModuleWithAi).mockResolvedValueOnce({
      id: "ai-mod-1",
      trackId: "bancario-comercial",
      subjectId: "conhecimentos-bancarios",
      title: "Garantias Reais e Pessoais",
      order: 4,
      source: "ai_generated",
      theoryCards: [
        { id: "t1", title: "Aval vs Fiança", body: "Aval é título de crédito.", examTrap: "Fiança é contrato." },
        { id: "t2", title: "Hipoteca", body: "Bem imóvel.", examTrap: "Penhor é móvel." },
        { id: "t3", title: "Alienação Fiduciária", body: "Posse direta com devedor.", examTrap: "Propriedade resolúvel do credor." },
      ],
      questions: [1, 2, 3, 4, 5].map((i) => ({
        id: `aq-${i}`,
        statement: `Questão ${i} sobre garantias`,
        options: ["A", "B", "C", "D", "E"] as [string, string, string, string, string],
        correctIndex: 1,
        explanation: "Explicação objetiva da garantia.",
      })),
      flashcards: [1, 2, 3, 4].map((i) => ({
        id: `af-${i}`,
        front: `Frente ${i}`,
        back: `Verso ${i}`,
      })),
    });

    const resGen = await generatePost(
      new NextRequest("http://localhost/api/ai/generate-module", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          trackId: "bancario-comercial",
          subjectId: "conhecimentos-bancarios",
          subjectName: "Conhecimentos Bancários",
          topic: "Garantias Reais e Pessoais",
        }),
      })
    );
    expect(resGen.status).toBe(200);
    const generated = await resGen.json();
    expect(generated.source).toBe("ai_generated");
    expect(generated.questions).toHaveLength(5);
  });
});
