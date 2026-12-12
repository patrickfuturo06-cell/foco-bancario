import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ComponentType } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppProvider, useApp } from "@/components/AppProvider";
import { NowView } from "@/components/NowView";
import ProgressoPage from "@/app/progresso/page";
import RevisaoPage from "@/app/revisao/page";
import ScannerPage from "@/app/scanner/page";
import TrilhasPage from "@/app/trilhas/page";
import { CURATED_MODULES, CURATED_TRACKS } from "@/content/catalog";
import { getLocalDateKey } from "@/domain/study-engine";
import { DEFAULT_USER_SETTINGS, type BlockDuration, type CustomModuleRecord, type CustomTrackRecord, type ReviewItem, type StudySession } from "@/domain/types";
import { createLocalStore } from "@/storage/local-store";

const pushMock = vi.fn();
let mockPathname = "/";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
  usePathname: () => mockPathname,
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/sync/supabase-client", () => ({
  getSupabaseConfig: () => null,
  createBrowserSupabaseClient: () => null,
}));

function makeCompletedSession(id: string, trackId: string, subjectId: string, moduleId: string): StudySession {
  return {
    id,
    sessionType: "module",
    trackId,
    subjectId,
    moduleId,
    status: "completed",
    targetMinutes: 20,
    activeSeconds: 1200,
    currentStage: "flashcards",
    stageIndex: 0,
    itemSnapshot: { theoryCardIds: [], questionIds: [], flashcardIds: [] },
    startedAt: "2026-12-07T08:00:00.000Z",
    completedAt: "2026-12-07T08:20:00.000Z",
    updatedAt: "2026-12-07T08:20:00.000Z",
  };
}

function makeDueReview(id: string, subjectId: string): ReviewItem {
  return {
    id: `flashcard:${id}`,
    itemType: "flashcard",
    itemId: id,
    subjectId,
    moduleId: null,
    frontOverride: `Pergunta ${id}`,
    backOverride: `Resposta ${id}`,
    repetitions: 1,
    intervalDays: 1,
    easeFactor: 2.5,
    dueAt: "2026-12-01T10:00:00.000Z",
    lastRating: "hard",
    updatedAt: "2026-12-01T10:00:00.000Z",
    deletedAt: null,
  };
}

describe("NowView — meta diária configurada e prévia fiel do próximo bloco", () => {
  beforeEach(async () => {
    mockPathname = "/";
    pushMock.mockReset();
    await createLocalStore("guest").clearScope();
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
      return new Response(
        JSON.stringify({
          ok: true,
          features: { aiConfigured: false, supabaseConfigured: false, allowlistConfigured: false },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    cleanup();
    vi.restoreAllMocks();
  });

  it("recusa início por recomendação, atalho, matéria ou módulo sem persistir bloco vazio", async () => {
    const store = createLocalStore("guest");
    const trackId = "trilha-vazia-teste";
    const subject = CURATED_TRACKS[0].subjects[0];
    await store.upsertCustomTrack({
      id: trackId,
      name: "Trilha vazia de teste",
      description: "",
      subjects: [subject],
      createdAt: "2026-12-07T09:00:00.000Z",
      updatedAt: "2026-12-07T09:00:00.000Z",
      deletedAt: null,
    });
    await store.saveSettings({ ...DEFAULT_USER_SETTINGS, activeTrackId: trackId });
    const originalOutbox = await store.readOutbox();
    const options = [
      undefined,
      { duration: 15 as const },
      { subjectId: subject.id },
      { moduleId: CURATED_MODULES[0].id, subjectId: subject.id },
    ];
    let start: ReturnType<typeof useApp>["startRecommendedBlock"] | undefined;

    function StartHarness() {
      const app = useApp();
      return (
        <button onClick={() => { start = app.startRecommendedBlock; }} disabled={!app.ready}>
          Capturar ação de início
        </button>
      );
    }

    render(<AppProvider><StartHarness /></AppProvider>);
    const capture = screen.getByRole("button", { name: "Capturar ação de início" });
    await waitFor(() => expect(capture).toBeEnabled());
    fireEvent.click(capture);

    const results: unknown[] = [];
    await act(async () => {
      for (const option of options) results.push(await start!(option));
    });

    expect(results).toEqual([null, null, null, null]);
    expect(await store.getSessions()).toEqual([]);
    expect(await store.readOutbox()).toEqual(originalOutbox);
  });

  it.each([
    { goalMinutes: 60, expectedLabel: "1h" },
    { goalMinutes: 90, expectedLabel: "1h30" },
    { goalMinutes: 120, expectedLabel: "2h" },
  ])(
    "reflete a meta configurada de $goalMinutes min ($expectedLabel) no cabeçalho e no aviso de revisões",
    async ({ goalMinutes, expectedLabel }) => {
      const store = createLocalStore("guest");
      await store.saveSettings({
        ...DEFAULT_USER_SETTINGS,
        dailyGoalMinutes: goalMinutes,
        blockDurationMinutes: 20,
      });
      await store.appendTimeSlice({
        id: `slice-${goalMinutes}`,
        sourceType: "block",
        sessionId: null,
        studyDate: getLocalDateKey(),
        activeSeconds: goalMinutes * 60,
        createdAt: new Date().toISOString(),
      });
      await store.upsertReviewItem(makeDueReview("rev-due-1", "conhecimentos-bancarios"));

      render(
        <AppProvider>
          <NowView />
        </AppProvider>
      );

      await waitFor(() =>
        expect(screen.getByText(`Meta ${expectedLabel} batida`)).toBeInTheDocument()
      );
      expect(screen.getByText(`/ ${goalMinutes} min hoje`)).toBeInTheDocument();
      expect(
        screen.getByText(`Revisões avulsas também contam na sua meta de ${expectedLabel}.`)
      ).toBeInTheDocument();
    }
  );

  it.each<BlockDuration>([15, 20, 25, 30])(
    "prévia em modo módulo (%i min) bate exatamente com o bloco salvo ao iniciar",
    async (duration) => {
      const store = createLocalStore("guest");
      await store.saveSettings({
        ...DEFAULT_USER_SETTINGS,
        blockDurationMinutes: duration,
      });

      render(
        <AppProvider>
          <NowView />
        </AppProvider>
      );

      await waitFor(() =>
        expect(screen.getByText(`Próximo bloco · ${duration} min`)).toBeInTheDocument()
      );
      await waitFor(() =>
        expect(screen.getByRole("button", { name: `Começar · ${duration} min` })).toBeEnabled()
      );

      const previewTeoria = screen.getByTestId("preview-theory-count").textContent?.trim();
      const previewQuestoes = screen.getByTestId("preview-questions-count").textContent?.trim();
      const previewRevisao = screen.getByTestId("preview-flashcards-count").textContent?.trim();

      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: `Começar · ${duration} min` }));
      });
      await waitFor(() => expect(pushMock).toHaveBeenCalledTimes(1));

      const createdSessions = await store.getSessions();
      expect(createdSessions).toHaveLength(1);
      const snap = createdSessions[0].itemSnapshot;

      const tCount = snap.theoryCardIds.length;
      const qCount = snap.questionIds.length;
      const fCount = snap.flashcardIds.length;
      expect(previewTeoria).toBe(`${tCount} ${tCount === 1 ? "cartão" : "cartões"}`);
      expect(previewQuestoes).toBe(`${qCount} ${qCount === 1 ? "questão" : "questões"}`);
      expect(previewRevisao).toBe(`${fCount} ${fCount === 1 ? "card" : "cards"}`);
    }
  );

  it.each<BlockDuration>([15, 20, 25, 30])(
    "prévia em modo reforço (%i min) mostra 0 teoria e contagens fiéis ao bloco salvo",
    async (duration) => {
      const store = createLocalStore("guest");
      await store.saveSettings({
        ...DEFAULT_USER_SETTINGS,
        blockDurationMinutes: duration,
      });

      // Conclui todos os módulos de todas as matérias da trilha ativa -> recommendation vira review_mix
      let idx = 0;
      for (const mod of CURATED_MODULES.filter((m) => m.trackId === CURATED_TRACKS[0].id)) {
        idx += 1;
        await store.upsertSession(
          makeCompletedSession(`done-${idx}`, mod.trackId, mod.subjectId, mod.id)
        );
      }

      render(
        <AppProvider>
          <NowView />
        </AppProvider>
      );

      await waitFor(() => expect(screen.getByText("Reforço dinâmico")).toBeInTheDocument());
      await waitFor(() =>
        expect(screen.getByText(`Próximo bloco · ${duration} min`)).toBeInTheDocument()
      );

      const previewTeoria = screen.getByTestId("preview-theory-count").textContent?.trim();
      const previewQuestoes = screen.getByTestId("preview-questions-count").textContent?.trim();
      const previewRevisao = screen.getByTestId("preview-flashcards-count").textContent?.trim();

      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: `Começar · ${duration} min` }));
      });
      await waitFor(() => expect(pushMock).toHaveBeenCalledTimes(1));

      const sessions = await store.getSessions();
      const created = sessions.find((s) => s.status === "in_progress");
      expect(created?.sessionType).toBe("review_mix");
      const snap = created!.itemSnapshot;

      expect(snap.theoryCardIds).toHaveLength(0);
      expect(previewTeoria).toBe("0 cartões");
      expect(previewQuestoes).toBe(
        `${snap.questionIds.length} ${snap.questionIds.length === 1 ? "questão" : "questões"}`
      );
      expect(previewRevisao).toBe(
        `${snap.flashcardIds.length} ${snap.flashcardIds.length === 1 ? "card" : "cards"}`
      );
    }
  );

  it("reflete material escasso com seções zeradas e preserva atalho 15 min, escolha manual e bloco em andamento", async () => {
    const store = createLocalStore("guest");
    const sparseTrack: CustomTrackRecord = {
      id: "track-sparse",
      name: "Trilha Enxuta",
      description: "Pouco material",
      subjects: [{ id: "subj-sparse", name: "Matéria Enxuta", weight: 3, colorToken: "orange" }],
      createdAt: "2026-12-07T09:00:00.000Z",
      updatedAt: "2026-12-07T09:00:00.000Z",
      deletedAt: null,
    };
    const zeroTheoryModule: CustomModuleRecord = {
      id: "mod-sparse-1",
      trackId: sparseTrack.id,
      subjectId: "subj-sparse",
      title: "Módulo Sem Teoria",
      source: "manual",
      content: {
        id: "mod-sparse-1",
        trackId: sparseTrack.id,
        subjectId: "subj-sparse",
        title: "Módulo Sem Teoria",
        order: 1,
        source: "manual",
        theoryCards: [],
        questions: [
          {
            id: "sp-q1",
            statement: "Q1",
            options: ["A", "B", "C", "D", "E"],
            correctIndex: 0,
            explanation: "E1",
          },
          {
            id: "sp-q2",
            statement: "Q2",
            options: ["A", "B", "C", "D", "E"],
            correctIndex: 1,
            explanation: "E2",
          },
        ],
        flashcards: [{ id: "sp-f1", front: "F1", back: "B1" }],
      },
      createdAt: "2026-12-07T09:00:00.000Z",
      updatedAt: "2026-12-07T09:00:00.000Z",
      deletedAt: null,
    };

    await store.upsertCustomTrack(sparseTrack);
    await store.upsertCustomModule(zeroTheoryModule);
    await store.saveSettings({
      ...DEFAULT_USER_SETTINGS,
      activeTrackId: sparseTrack.id,
      blockDurationMinutes: 20,
    });

    const view1 = render(
      <AppProvider>
        <NowView />
      </AppProvider>
    );

    await waitFor(() => expect(screen.getByText("Módulo Sem Teoria")).toBeInTheDocument());
    expect(screen.getByTestId("preview-theory-count")).toHaveTextContent("0 cartões");
    expect(screen.getByTestId("preview-questions-count")).toHaveTextContent("2 questões");
    expect(screen.getByTestId("preview-flashcards-count")).toHaveTextContent("1 card");

    // Atalho de 15 min e escolha manual de matéria seguem funcionando
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /bloco rápido \(15 min\)/i }));
    });
    await waitFor(() => expect(pushMock).toHaveBeenCalledTimes(1));
    const sessionsAfterQuick = await store.getSessions();
    expect(sessionsAfterQuick[0].targetMinutes).toBe(15);
    expect(sessionsAfterQuick[0].itemSnapshot).toEqual({
      theoryCardIds: [],
      questionIds: ["sp-q1", "sp-q2"],
      flashcardIds: ["sp-f1"],
    });
    view1.unmount();

    // Se há bloco em andamento, card de retomada é preservado
    const view2 = render(
      <AppProvider>
        <NowView />
      </AppProvider>
    );
    await waitFor(() => expect(screen.getByText("Bloco em andamento")).toBeInTheDocument());
    expect(screen.getByRole("button", { name: /retomar bloco agora/i })).toBeInTheDocument();
    view2.unmount();

    // Caso 2: módulo com 1 teoria, 1 questão e 0 flashcards
    await store.clearScope();
    const zeroCardsMod: CustomModuleRecord = {
      ...zeroTheoryModule,
      id: "mod-sparse-2",
      title: "Módulo Sem Flashcards",
      content: {
        ...zeroTheoryModule.content,
        id: "mod-sparse-2",
        title: "Módulo Sem Flashcards",
        theoryCards: [{ id: "sp-t1", title: "T1", body: "Resumo", examTrap: "Pegadinha" }],
        questions: [zeroTheoryModule.content.questions[0]],
        flashcards: [],
      },
    };
    await store.upsertCustomTrack(sparseTrack);
    await store.upsertCustomModule(zeroCardsMod);
    await store.saveSettings({
      ...DEFAULT_USER_SETTINGS,
      activeTrackId: sparseTrack.id,
      blockDurationMinutes: 25,
    });

    render(
      <AppProvider>
        <NowView />
      </AppProvider>
    );
    await waitFor(() => expect(screen.getByText("Módulo Sem Flashcards")).toBeInTheDocument());
    expect(screen.getByTestId("preview-theory-count")).toHaveTextContent("1 cartão");
    expect(screen.getByTestId("preview-questions-count")).toHaveTextContent("1 questão");
    expect(screen.getByTestId("preview-flashcards-count")).toHaveTextContent("0 cards");

    // Escolha manual de matéria continua disponível
    fireEvent.click(screen.getByRole("button", { name: /trocar matéria/i }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Matéria Enxuta" }));
    });
    await waitFor(() => expect(pushMock).toHaveBeenCalledTimes(2));
  });

  it("não troca silenciosamente módulo->reforço quando a 8ª revisão vence entre prévia e clique no mesmo dia", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-07T10:00:00.000Z"));

    const store = createLocalStore("guest");
    await store.saveSettings({
      ...DEFAULT_USER_SETTINGS,
      blockDurationMinutes: 20,
    });
    for (let i = 1; i <= 7; i += 1) {
      await store.upsertReviewItem(makeDueReview(`rev-cb-${i}`, "conhecimentos-bancarios"));
    }
    await store.upsertReviewItem({
      ...makeDueReview("rev-cb-8", "conhecimentos-bancarios"),
      dueAt: "2026-12-07T10:01:00.000Z",
    });

    render(
      <AppProvider>
        <NowView />
      </AppProvider>
    );

    await waitFor(() =>
      expect(screen.getByText(/7 cartões vencidos para revisão/i)).toBeInTheDocument()
    );
    expect(screen.getByText("SFN, CMN, Banco Central e Bancos")).toBeInTheDocument();
    expect(screen.getByTestId("preview-theory-count")).toHaveTextContent("3 cartões");
    expect(screen.getByTestId("preview-questions-count")).toHaveTextContent("5 questões");
    expect(screen.getByTestId("preview-flashcards-count")).toHaveTextContent("4 cards");

    // Avança 2 minutos no mesmo dia: a 8ª revisão vence após a prévia já exibida
    vi.setSystemTime(new Date("2026-12-07T10:02:00.000Z"));

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Começar · 20 min" }));
    });
    await waitFor(() => expect(pushMock).toHaveBeenCalledTimes(1));

    const sessionsAfterMain = await store.getSessions();
    expect(sessionsAfterMain).toHaveLength(1);
    expect(sessionsAfterMain[0].sessionType).toBe("module");
    expect(sessionsAfterMain[0].subjectId).toBe("conhecimentos-bancarios");
    expect(sessionsAfterMain[0].moduleId).toBe("cb-mod-1");
    expect(sessionsAfterMain[0].itemSnapshot.theoryCardIds).toHaveLength(3);
    expect(sessionsAfterMain[0].itemSnapshot.questionIds).toHaveLength(5);
    expect(sessionsAfterMain[0].itemSnapshot.flashcardIds).toHaveLength(4);
    expect(sessionsAfterMain[0].startedAt).toBe("2026-12-07T10:02:00.000Z");
  });

  it("atalho Bloco rápido (15 min) respeita a recomendação de origem quando a 8ª revisão vence entre prévia e clique", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-07T10:00:00.000Z"));

    const store = createLocalStore("guest");
    await store.saveSettings({
      ...DEFAULT_USER_SETTINGS,
      blockDurationMinutes: 20,
    });
    for (let i = 1; i <= 7; i += 1) {
      await store.upsertReviewItem(makeDueReview(`rev-q-${i}`, "conhecimentos-bancarios"));
    }
    await store.upsertReviewItem({
      ...makeDueReview("rev-q-8", "conhecimentos-bancarios"),
      dueAt: "2026-12-07T10:01:00.000Z",
    });

    render(
      <AppProvider>
        <NowView />
      </AppProvider>
    );

    await waitFor(() =>
      expect(screen.getByText(/7 cartões vencidos para revisão/i)).toBeInTheDocument()
    );
    expect(screen.getByText("SFN, CMN, Banco Central e Bancos")).toBeInTheDocument();

    vi.setSystemTime(new Date("2026-12-07T10:02:00.000Z"));

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /bloco rápido \(15 min\)/i }));
    });
    await waitFor(() => expect(pushMock).toHaveBeenCalledTimes(1));

    const sessionsAfterQuick = await store.getSessions();
    expect(sessionsAfterQuick).toHaveLength(1);
    expect(sessionsAfterQuick[0].sessionType).toBe("module");
    expect(sessionsAfterQuick[0].subjectId).toBe("conhecimentos-bancarios");
    expect(sessionsAfterQuick[0].moduleId).toBe("cb-mod-1");
    expect(sessionsAfterQuick[0].targetMinutes).toBe(15);
    expect(sessionsAfterQuick[0].itemSnapshot.theoryCardIds).toHaveLength(3);
    expect(sessionsAfterQuick[0].itemSnapshot.questionIds).toHaveLength(3);
    expect(sessionsAfterQuick[0].itemSnapshot.flashcardIds).toHaveLength(3);
    expect(sessionsAfterQuick[0].startedAt).toBe("2026-12-07T10:02:00.000Z");
  });

  it("não troca silenciosamente a matéria recomendada entre prévia e clique quando revisão de outra matéria vence no mesmo dia", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-07T10:00:00.000Z"));

    const store = createLocalStore("guest");
    await store.saveSettings({
      ...DEFAULT_USER_SETTINGS,
      dailyGoalMinutes: 90,
      blockDurationMinutes: 20,
    });
    for (let i = 1; i <= 3; i += 1) {
      await store.upsertReviewItem({
        ...makeDueReview(`rev-vn-${i}`, "vendas-negociacao"),
        dueAt: "2026-12-07T10:01:00.000Z",
      });
    }

    render(
      <AppProvider>
        <NowView />
      </AppProvider>
    );

    // Garante que settings + reviews carregaram do IndexedDB antes de avançar o relógio
    await waitFor(() => expect(screen.getByText("/ 90 min hoje")).toBeInTheDocument());
    expect(screen.getByText("SFN, CMN, Banco Central e Bancos")).toBeInTheDocument();
    expect(screen.getByText("Conhecimentos Bancários")).toBeInTheDocument();

    vi.setSystemTime(new Date("2026-12-07T10:02:00.000Z"));

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Começar · 20 min" }));
    });
    await waitFor(() => expect(pushMock).toHaveBeenCalledTimes(1));

    const sessions = await store.getSessions();
    expect(sessions).toHaveLength(1);
    expect(sessions[0].subjectId).toBe("conhecimentos-bancarios");
    expect(sessions[0].moduleId).toBe("cb-mod-1");
    expect(sessions[0].startedAt).toBe("2026-12-07T10:02:00.000Z");
  });

  it("mostra a fila vazia, o tema inicial e o atalho da revisão", async () => {
    render(<AppProvider><NowView /></AppProvider>);
    await waitFor(() => expect(screen.getByRole("button", { name: "Começar · 20 min" })).toBeEnabled());
    expect(document.documentElement).toHaveClass("dark");
    expect(screen.getByRole("link", { name: /revisões em dia/i })).toHaveAttribute("href", "/revisao");
    expect(screen.getByRole("button", { name: "Trocar matéria" })).toHaveAttribute("aria-expanded", "false");
  });

  it("exibe singular 'falta ~1 bloco' quando resta apenas 1 bloco para a meta", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-07T10:00:00.000Z"));
    const store = createLocalStore("guest");
    await store.saveSettings({
      ...DEFAULT_USER_SETTINGS,
      dailyGoalMinutes: 60,
      blockDurationMinutes: 20,
    });
    await store.appendTimeSlice({
      id: "slice-40m",
      sourceType: "block",
      sessionId: null,
      studyDate: getLocalDateKey(),
      activeSeconds: 40 * 60,
      createdAt: new Date().toISOString(),
    });
    await store.upsertSession(
      makeCompletedSession("sess-1", "bancario-comercial", "conhecimentos-bancarios", "cb-mod-1")
    );

    render(
      <AppProvider>
        <NowView />
      </AppProvider>
    );

    await waitFor(() => expect(screen.getByText("/ 60 min hoje")).toBeInTheDocument());
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuetext", "40 de 60 minutos");
    expect(screen.getByText(/1 bloco concluído · falta ~1 bloco de 20 min/i)).toBeInTheDocument();
  });

  it("exibe a meta configurada no menu desktop também em Progresso, Trilhas, Revisão e Scanner", async () => {
    const store = createLocalStore("guest");
    await store.saveSettings({
      ...DEFAULT_USER_SETTINGS,
      dailyGoalMinutes: 90,
      blockDurationMinutes: 20,
    });

    const routes: Array<{ path: string; Page: ComponentType }> = [
      { path: "/progresso", Page: ProgressoPage },
      { path: "/trilhas", Page: TrilhasPage },
      { path: "/revisao", Page: RevisaoPage },
      { path: "/scanner", Page: ScannerPage },
    ];

    for (const { path, Page } of routes) {
      mockPathname = path;
      const rendered = render(
        <AppProvider>
          <Page />
        </AppProvider>
      );
      await waitFor(() =>
        expect(screen.getByText("Cesgranrio · 1h30/dia")).toBeInTheDocument()
      );
      rendered.unmount();
    }
  });

  it("exclui revisão legada sem conteúdo resolvível da prévia e preserva cartão com texto próprio", async () => {
    const store = createLocalStore("guest");
    const isolatedTrack: CustomTrackRecord = {
      id: "track-orphan-test",
      name: "Trilha Legada",
      description: "Teste de revisão órfã",
      subjects: [{ id: "subj-orf", name: "Matéria Legada", weight: 3, colorToken: "amber" }],
      createdAt: "2026-12-07T09:00:00.000Z",
      updatedAt: "2026-12-07T09:00:00.000Z",
      deletedAt: null,
    };
    const modWithZeroCards: CustomModuleRecord = {
      id: "mod-orf-1",
      trackId: isolatedTrack.id,
      subjectId: "subj-orf",
      title: "Módulo Curado Sem Cards",
      source: "manual",
      updatedAt: "2026-12-07T09:00:00.000Z",
      createdAt: "2026-12-07T09:00:00.000Z",
      deletedAt: null,
      content: {
        id: "mod-orf-1",
        trackId: isolatedTrack.id,
        subjectId: "subj-orf",
        title: "Módulo Curado Sem Cards",
        order: 1,
        source: "manual",
        theoryCards: [{ id: "orf-t1", title: "T1", body: "Corpo", examTrap: "Pegadinha" }],
        questions: [],
        flashcards: [],
      },
    };
    await store.upsertCustomTrack(isolatedTrack);
    await store.upsertCustomModule(modWithZeroCards);
    await store.saveSettings({
      ...DEFAULT_USER_SETTINGS,
      activeTrackId: isolatedTrack.id,
      blockDurationMinutes: 20,
    });
    await store.upsertReviewItem({
      id: "flashcard:legacy-missing-1",
      itemType: "flashcard",
      itemId: "legacy-missing-1",
      subjectId: "subj-orf",
      moduleId: "deleted-mod",
      frontOverride: null,
      backOverride: null,
      repetitions: 1,
      intervalDays: 1,
      easeFactor: 2.5,
      dueAt: "2026-12-01T09:00:00.000Z",
      lastRating: "hard",
      updatedAt: "2026-12-01T09:00:00.000Z",
      deletedAt: null,
    });
    await store.upsertReviewItem({
      ...makeDueReview("override-valid-1", "subj-orf"),
      dueAt: "2026-12-01T10:00:00.000Z",
    });

    render(
      <AppProvider>
        <NowView />
      </AppProvider>
    );

    await waitFor(() =>
      expect(screen.getByText("Módulo Curado Sem Cards")).toBeInTheDocument()
    );
    expect(screen.getByTestId("preview-flashcards-count")).toHaveTextContent("1 card");

    // Registro legado permanece preservado no armazenamento local
    const storedReviews = await store.getReviewItems();
    expect(storedReviews.map((r) => r.itemId)).toEqual(
      expect.arrayContaining(["legacy-missing-1", "override-valid-1"])
    );
  });
});
