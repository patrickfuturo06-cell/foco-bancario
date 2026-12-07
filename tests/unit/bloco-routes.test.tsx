import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppProvider } from "@/components/AppProvider";
import StaticFocusBlockPage from "@/app/bloco/page";
import LegacyFocusBlockPage from "@/app/bloco/[sessionId]/page";
import { CURATED_MODULES } from "@/content/catalog";
import { createLocalStore } from "@/storage/local-store";
import type { StudySession } from "@/domain/types";

let mockSearchParams = new URLSearchParams();
let mockParams: { sessionId?: string } = {};
let mockPathname = "/bloco";
const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
  useSearchParams: () => mockSearchParams,
  useParams: () => mockParams,
  usePathname: () => mockPathname,
}));

function makeTwoQuestionSession(id: string): StudySession {
  const mod = CURATED_MODULES[0];
  return {
    id,
    sessionType: "module",
    trackId: "bancario-comercial",
    subjectId: mod.subjectId,
    moduleId: mod.id,
    status: "in_progress",
    targetMinutes: 15,
    activeSeconds: 45,
    currentStage: "questions",
    stageIndex: 0,
    itemSnapshot: {
      theoryCardIds: [],
      questionIds: [mod.questions[0].id, mod.questions[1].id],
      flashcardIds: [mod.flashcards[0].id],
    },
    startedAt: "2026-12-07T10:00:00.000Z",
    completedAt: null,
    updatedAt: "2026-12-07T10:00:00.000Z",
  };
}

describe("Rotas /bloco e /bloco/[sessionId] — retomada de questões após reload", () => {
  beforeEach(() => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ ok: true, features: { aiConfigured: false } }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    );
  });

  afterEach(async () => {
    cleanup();
    await createLocalStore("guest").clearScope();
    vi.restoreAllMocks();
    mockPush.mockReset();
  });

  it.each([
    { label: "rota padrão (/bloco?id=...)", mode: "static" as const },
    { label: "rota antiga (/bloco/[sessionId])", mode: "legacy" as const },
  ])("$label mantém alternativa, feedback, avançar e resumo ao recarregar após confirmar", async ({ mode }) => {
    const store = createLocalStore("guest");
    const mod = CURATED_MODULES[0];
    const q1 = mod.questions[0];
    const q2 = mod.questions[1];
    const sessionId = `sess-route-${mode}`;

    await store.upsertSession(makeTwoQuestionSession(sessionId));

    if (mode === "static") {
      mockPathname = "/bloco";
      mockSearchParams = new URLSearchParams(`id=${sessionId}`);
      mockParams = {};
    } else {
      mockPathname = `/bloco/${sessionId}`;
      mockSearchParams = new URLSearchParams();
      mockParams = { sessionId };
    }

    const renderPage = () =>
      render(
        <AppProvider>
          {mode === "static" ? <StaticFocusBlockPage /> : <LegacyFocusBlockPage />}
        </AppProvider>
      );

    // 1a montagem: responde Q1 corretamente e NÃO avança ainda
    const firstRender = renderPage();
    await screen.findByText(q1.statement);

    const q1Buttons = screen.getAllByRole("button").filter((btn) => /^[A-E]/.test(btn.textContent ?? ""));
    fireEvent.click(q1Buttons[q1.correctIndex]);
    fireEvent.click(screen.getByRole("button", { name: /confirmar resposta/i }));

    await screen.findByText(/acertou!/i);
    expect(screen.getByText(q1.explanation)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /próxima questão/i })).toBeEnabled();

    await waitFor(async () => {
      const saved = await store.getQuestionAttempts();
      expect(saved.filter((a) => a.sessionId === sessionId)).toHaveLength(1);
    });

    // Simula reload desmontando e montando novamente a árvore da rota
    firstRender.unmount();
    renderPage();

    await screen.findByText(q1.statement);
    expect(screen.queryByRole("button", { name: /confirmar resposta/i })).not.toBeInTheDocument();
    expect(screen.getByText(/acertou!/i)).toBeInTheDocument();
    expect(screen.getByText(q1.explanation)).toBeInTheDocument();

    const reloadedQ1Buttons = screen
      .getAllByRole("button")
      .filter((btn) => /^[A-E]/.test(btn.textContent ?? ""));
    expect(reloadedQ1Buttons[q1.correctIndex]).toBeDisabled();
    expect(reloadedQ1Buttons[q1.correctIndex]).toHaveAttribute("aria-pressed", "true");

    // Avança para Q2, erra propositalmente e conclui o flashcard -> acerto deve ser 50% (1/2)
    fireEvent.click(screen.getByRole("button", { name: /próxima questão/i }));
    await screen.findByText(q2.statement);

    const wrongIndex = (q2.correctIndex + 1) % 5;
    const q2Buttons = screen.getAllByRole("button").filter((btn) => /^[A-E]/.test(btn.textContent ?? ""));
    fireEvent.click(q2Buttons[wrongIndex]);
    fireEvent.click(screen.getByRole("button", { name: /confirmar resposta/i }));
    await screen.findByRole("button", { name: /ir para revisão/i });
    fireEvent.click(screen.getByRole("button", { name: /ir para revisão/i }));

    await screen.findByText(mod.flashcards[0].front);
    fireEvent.click(screen.getByRole("button", { name: /mostrar resposta/i }));
    fireEvent.click(screen.getByRole("button", { name: /dominei/i }));

    await screen.findByRole("heading", { name: /bloco concluído/i });
    expect(screen.getByText("50%")).toBeInTheDocument();

    const finalAttempts = (await store.getQuestionAttempts()).filter((a) => a.sessionId === sessionId);
    expect(finalAttempts).toHaveLength(2);
    const persistedSession = (await store.getSessions()).find((s) => s.id === sessionId);
    expect(persistedSession?.status).toBe("completed");

    // Recarrega o bloco já concluído e confirma manutenção de status completed e resumo de 50%
    cleanup();
    renderPage();
    await screen.findByRole("heading", { name: /bloco concluído/i });
    expect(screen.getByText("50%")).toBeInTheDocument();
  });
});
