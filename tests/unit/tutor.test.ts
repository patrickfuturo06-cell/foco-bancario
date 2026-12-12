// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { CURATED_MODULES } from "@/content/catalog";
import { POST } from "@/app/api/ai/tutor/route";
import { summarizeWeek, moduleMistakes } from "@/domain/tutor";
import { authorizeAiRequest } from "@/server/auth-guard";
import { checkAndConsumeAiQuota } from "@/server/ai-quota";

const generate = vi.hoisted(() => vi.fn());
vi.mock("@google/genai", () => ({
  GoogleGenAI: class { models = { generateContent: generate }; },
}));
vi.mock("@/server/auth-guard", () => ({ authorizeAiRequest: vi.fn() }));
vi.mock("@/server/ai-quota", () => ({ checkAndConsumeAiQuota: vi.fn() }));

const request = (body: object) => POST(new NextRequest("http://localhost/api/ai/tutor", {
  method: "POST", body: JSON.stringify(body),
}));
const chat = { mode: "chat", message: "Como funciona?", context: "CMN", history: [] };
const mod = CURATED_MODULES[0];
const attempt = {
  id: "1", questionId: mod.questions[0].id, moduleId: mod.id, sessionId: "s",
  selectedOption: 0, isCorrect: false, answeredAt: new Date(2026, 11, 6, 12).toISOString(),
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("GEMINI_API_KEY", "fixture");
  vi.mocked(authorizeAiRequest).mockResolvedValue({ ok: true, userId: "local", email: null, mode: "local-dev" });
  vi.mocked(checkAndConsumeAiQuota).mockResolvedValue({ ok: true, remaining: 1, limit: 50 });
});
afterEach(() => { vi.unstubAllEnvs(); });

it("refuses unauthorized, oversized, empty and over-quota requests before generation", async () => {
  vi.mocked(authorizeAiRequest).mockResolvedValueOnce({ ok: false, code: "UNAUTHORIZED", status: 401, message: "Login" });
  expect((await request(chat)).status).toBe(401);
  expect((await request({ ...chat, message: "a".repeat(110000) })).status).toBe(413);
  expect((await request({ ...chat, message: " " })).status).toBe(400);
  expect(checkAndConsumeAiQuota).not.toHaveBeenCalled();
  vi.mocked(checkAndConsumeAiQuota).mockResolvedValueOnce({ ok: false, remaining: 0, limit: 50, reason: "exceeded" });
  expect((await request(chat)).status).toBe(429);
  expect(generate).not.toHaveBeenCalled();
});

it("sends chosen context and prior turns, never caches a reply", async () => {
  generate.mockResolvedValue({ text: JSON.stringify({ answer: "Conselho Monetário Nacional." }) });
  const res = await request({ ...chat, history: [{ question: "Qual norma?", answer: "Diga a matéria." }] });
  expect(res.headers.get("cache-control")).toContain("no-store");
  expect((await res.json()).answer).toContain("Conselho");
  expect(generate.mock.calls[0][0].contents).toContain("Qual norma?");
  expect(generate.mock.calls[0][0].contents).toContain("CMN");
});

it("discards model-supplied IDs, source and track while preserving the input page", async () => {
  generate.mockResolvedValue({ text: JSON.stringify(mod) });
  const res = await request({ mode: "lesson", trackId: "t", subjectId: "s", subjectName: "Economia", order: 7,
    title: "Apostila", page: 3, text: "Conteúdo para criar uma aula.".repeat(6) });
  const result = (await res.json()).lesson;
  expect(result).toMatchObject({ source: "ai_generated", trackId: "t", subjectId: "s", order: 7 });
  expect(result.title).toContain("Apostila · p. 3");
  expect(result.questions[0].id).not.toBe(mod.questions[0].id);
  expect(result.questions[0].id).toContain(result.id);
});

it("requires criterion scores and rewrite and rejects malformed model output without leaking it", async () => {
  const essay = { mode: "essay", topic: "Crédito", criteria: ["Coesão"], text: "Minha tese sobre o crédito.".repeat(6) };
  generate.mockResolvedValueOnce({ text: JSON.stringify({ feedback: "sensitive", rewrite: "teste", rubric: [] }) });
  const res = await request(essay);
  expect(res.status).toBe(502);
  expect(await res.text()).not.toContain("sensitive");
  generate.mockResolvedValueOnce({ text: JSON.stringify({ feedback: "Bom argumento", rewrite: "Versão corrigida", rubric: [{ score: 8, comment: "Boa articulação." }] }) });
  expect((await (await request(essay)).json()).rubric[0]).toMatchObject({ criterion: "Coesão", score: 8 });
});

it("counts local dates including today and six days before, excludes old attempts and irrelevant errors", () => {
  const attempts = [attempt, { ...attempt, id: "2", isCorrect: true, answeredAt: new Date(2026, 11, 12, 8).toISOString() },
    { ...attempt, id: "3", moduleId: "other", answeredAt: new Date(2026, 11, 5, 23, 59).toISOString() }];
  const week = summarizeWeek(attempts, [
    { studyDate: "2026-12-05", activeSeconds: 600 },
    { studyDate: "2026-12-06", activeSeconds: 80 },
  ], [mod], new Date(2026, 11, 12, 10));
  expect(week).toMatchObject({ attempts: 2, correct: 1, seconds: 80 });
  expect(week.topics).toEqual([{ title: mod.title, attempts: 2, correct: 1 }]);
  expect(moduleMistakes(attempts, mod)).toEqual([{
    statement: mod.questions[0].statement, selected: mod.questions[0].options[0],
    correct: mod.questions[0].options[1], explanation: mod.questions[0].explanation,
  }]);
});
