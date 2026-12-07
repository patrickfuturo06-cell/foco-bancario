import { useEffect } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QuestionScannerView } from "@/components/QuestionScannerView";
import { FocusBlockRunner } from "@/components/FocusBlockRunner";
import { AppProvider, useApp } from "@/components/AppProvider";
import { ProgressView } from "@/components/ProgressView";
import StaticFocusBlockPage from "@/app/bloco/page";
import ScannerPage from "@/app/scanner/page";
import TrilhasPage from "@/app/trilhas/page";
import { CURATED_MODULES, CURATED_TRACKS } from "@/content/catalog";
import { createLocalStore } from "@/storage/local-store";
import type { SolvedQuestion, StudySession } from "@/domain/types";

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (err: unknown) => void;
}

function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (err: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

interface MockAuthUser {
  id: string;
  email: string;
}

interface MockSession {
  access_token: string;
  user: MockAuthUser;
}

type AuthListener = (event: string, session: MockSession | null) => void | Promise<void>;

const mockState = {
  supabaseConfigured: true,
  searchParams: new URLSearchParams(),
  pathname: "/",
  listeners: new Set<AuthListener>(),
  getSessionImpl: vi.fn<() => Promise<{ data: { session: MockSession | null }; error: unknown }>>(),
  getUserImpl: vi.fn<() => Promise<{ data: { user: MockAuthUser | null }; error: unknown }>>(),
  signInImpl: vi.fn(),
  signOutImpl: vi.fn(),
  syncWithCloudImpl: vi.fn(),
  slowSessionsReadScope: null as string | null,
  slowSessionsDeferred: null as Deferred<void> | null,
};

vi.mock("@/storage/local-store", async () => {
  const actual = await vi.importActual<typeof import("@/storage/local-store")>("@/storage/local-store");
  return {
    ...actual,
    createLocalStore: (scope: import("@/storage/local-store").StoreScope) => {
      const base = actual.createLocalStore(scope);
      return {
        ...base,
        async getSessions() {
          if (mockState.slowSessionsReadScope === scope && mockState.slowSessionsDeferred) {
            await mockState.slowSessionsDeferred.promise;
          }
          return base.getSessions();
        },
      };
    },
  };
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => mockState.pathname,
  useSearchParams: () => mockState.searchParams,
}));

vi.mock("@/sync/supabase-client", () => ({
  getSupabaseConfig: () =>
    mockState.supabaseConfigured
      ? { url: "https://example.supabase.co", publishableKey: "sb_publishable_fake" }
      : null,
  createBrowserSupabaseClient: () => {
    if (!mockState.supabaseConfigured) return null;
    return {
      auth: {
        getSession: () => mockState.getSessionImpl(),
        getUser: () => mockState.getUserImpl(),
        signInWithPassword: (creds: { email: string; password: string }) =>
          mockState.signInImpl(creds),
        signOut: (opts?: { scope?: string }) => mockState.signOutImpl(opts),
        onAuthStateChange: (cb: AuthListener) => {
          mockState.listeners.add(cb);
          return {
            data: {
              subscription: {
                unsubscribe: () => mockState.listeners.delete(cb),
              },
            },
          };
        },
      },
    };
  },
}));

vi.mock("@/sync/sync-coordinator", () => ({
  createSupabaseSyncTransport: vi.fn(() => ({ mockTransport: true })),
  syncWithCloud: (...args: unknown[]) => mockState.syncWithCloudImpl(...args),
}));

function makeSessionRecord(id: string, status: "in_progress" | "completed" = "in_progress"): StudySession {
  const mod = CURATED_MODULES[0];
  return {
    id,
    sessionType: "module",
    trackId: "bancario-comercial",
    subjectId: mod.subjectId,
    moduleId: mod.id,
    status,
    targetMinutes: 15,
    activeSeconds: 60,
    currentStage: "questions",
    stageIndex: 0,
    itemSnapshot: {
      theoryCardIds: [],
      questionIds: [mod.questions[0].id],
      flashcardIds: [mod.flashcards[0].id],
    },
    startedAt: "2026-12-07T10:00:00.000Z",
    completedAt: status === "completed" ? "2026-12-07T10:15:00.000Z" : null,
    updatedAt: "2026-12-07T10:00:00.000Z",
  };
}

function makeSolvedRecord(id: string, title: string): SolvedQuestion {
  return {
    id,
    subjectId: "conhecimentos-bancarios",
    userPrompt: title,
    userNotes: "",
    extractedQuestion: title,
    directAnswer: "Resposta simulada",
    confidence: "alta",
    steps: ["Passo 1", "Passo 2"],
    trapOrRule: "Regra simulada",
    savedAsFlashcard: false,
    createdAt: "2026-12-07T10:00:00.000Z",
    updatedAt: "2026-12-07T10:00:00.000Z",
    deletedAt: null,
  };
}

function emitAuth(event: string, session: MockSession | null) {
  for (const cb of mockState.listeners) {
    void cb(event, session);
  }
}

function Harness({
  onContext,
}: {
  onContext?: (ctx: ReturnType<typeof useApp>) => void;
}) {
  const ctx = useApp();
  useEffect(() => {
    onContext?.(ctx);
  }, [ctx, onContext]);
  return (
    <div>
      <div data-testid="ready">{String(ctx.ready)}</div>
      <div data-testid="user-id">{ctx.user?.id ?? "guest"}</div>
      <div data-testid="sync-state">{ctx.syncStatus.state}</div>
      <div data-testid="sessions">{ctx.sessions.map((s) => s.id).join(",")}</div>
      <div data-testid="solved">{ctx.solvedQuestions.map((s) => s.id).join(",")}</div>
      <div data-testid="has-guest">{String(ctx.hasGuestData)}</div>
      <ProgressView
        stats={ctx.dailyStats}
        settings={ctx.settings}
        subjects={CURATED_TRACKS[0].subjects}
        modules={CURATED_MODULES}
        attempts={ctx.attempts}
        reviews={ctx.reviews}
        sessions={ctx.sessions}
        supabaseConfigured={ctx.supabaseConfigured}
        user={ctx.user}
        accountConfirmed={
          (ctx as { accountConfirmed?: boolean }).accountConfirmed
        }
        authNotice={(ctx as { authNotice?: string | null }).authNotice}
        syncStatus={ctx.syncStatus}
        hasGuestData={ctx.hasGuestData}
        onUpdateSettings={ctx.updateSettings}
        onSignIn={ctx.signIn}
        onSignOut={ctx.signOut}
        onSyncNow={ctx.syncNow}
        onMergeGuest={ctx.mergeGuestData}
      />
    </div>
  );
}

describe("AppProvider — abertura offline com sessão local, isolamento e segurança remota", () => {
  const sessionA: MockSession = {
    access_token: "token-a",
    user: { id: "conta-a", email: "a@exemplo.test" },
  };
  const sessionB: MockSession = {
    access_token: "token-b",
    user: { id: "conta-b", email: "b@exemplo.test" },
  };

  beforeEach(() => {
    mockState.supabaseConfigured = true;
    mockState.searchParams = new URLSearchParams();
    mockState.pathname = "/";
    mockState.listeners.clear();
    mockState.getSessionImpl.mockReset();
    mockState.getUserImpl.mockReset();
    mockState.signInImpl.mockReset();
    mockState.signOutImpl.mockReset();
    mockState.syncWithCloudImpl.mockReset();
    mockState.slowSessionsReadScope = null;
    mockState.slowSessionsDeferred = null;
    mockState.signOutImpl.mockResolvedValue({ error: null });
    mockState.syncWithCloudImpl.mockResolvedValue({
      ok: true,
      pushed: 0,
      pulled: 0,
      syncedAt: "2026-12-07T12:00:00.000Z",
    });

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input instanceof Request ? input.url : String(input);
      if (url.includes("/api/health")) {
        return new Response(
          JSON.stringify({
            ok: true,
            features: { aiConfigured: true, supabaseConfigured: mockState.supabaseConfigured, allowlistConfigured: true },
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      }
      return new Response(
        JSON.stringify({
          extractedQuestion: "Questão teste",
          directAnswer: "R$ 100",
          confidence: "alta",
          steps: ["Passo 1"],
          trapOrRule: "Regra teste",
          suggestedFlashcard: { front: "Frente", back: "Verso" },
          trap: "Pegadinha",
          rule: "Regra",
          quickExample: "Exemplo",
          id: "mod-ai",
          trackId: "bancario-comercial",
          subjectId: "conhecimentos-bancarios",
          title: "Módulo IA",
          order: 99,
          source: "ai_generated",
          estimatedMinutes: 15,
          theoryCards: [],
          questions: [],
          flashcards: [],
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    });
  });

  afterEach(async () => {
    cleanup();
    await createLocalStore("guest").clearScope();
    await createLocalStore("user:conta-a").clearScope();
    await createLocalStore("user:conta-b").clearScope();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("1. recarga offline com sessão local reconhecível de A carrega histórico de A e grava novos estudos no escopo de A", async () => {
    const storeA = createLocalStore("user:conta-a");
    const storeGuest = createLocalStore("guest");
    await storeA.upsertSession(makeSessionRecord("sess-a-offline"));
    await storeA.upsertSolvedQuestion(makeSolvedRecord("sq-a-offline", "Dúvida salva de A"));
    await storeGuest.upsertSession(makeSessionRecord("sess-guest-only"));

    mockState.getSessionImpl.mockResolvedValue({ data: { session: sessionA }, error: null });
    mockState.getUserImpl.mockRejectedValue(new TypeError("Failed to fetch"));

    let latestCtx!: ReturnType<typeof useApp>;
    render(
      <AppProvider>
        <Harness
          onContext={(ctx) => {
            latestCtx = ctx;
          }}
        />
      </AppProvider>
    );

    await waitFor(() => expect(screen.getByTestId("ready")).toHaveTextContent("true"));
    expect(screen.getByTestId("user-id")).toHaveTextContent("conta-a");
    expect(screen.getByTestId("sessions")).toHaveTextContent("sess-a-offline");
    expect(screen.getByTestId("sessions")).not.toHaveTextContent("sess-guest-only");
    expect(screen.getByTestId("solved")).toHaveTextContent("sq-a-offline");
    expect(screen.getByTestId("sync-state")).toHaveTextContent("offline");
    expect(mockState.syncWithCloudImpl).not.toHaveBeenCalled();

    // Novo estudo offline vai estritamente para user:conta-a, nunca para guest
    await act(async () => {
      await latestCtx.saveSession(makeSessionRecord("sess-a-created-offline", "completed"));
    });
    expect((await storeA.getSessions()).map((s) => s.id)).toContain("sess-a-created-offline");
    expect((await storeGuest.getSessions()).map((s) => s.id)).toEqual(["sess-guest-only"]);

    // Não persiste credencial ou ID solto de "último usuário"
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i) ?? "";
      expect(key).not.toMatch(/last[_-]?user/i);
    }
  });

  it("1b. em rede lenta habilita o estudo no /bloco sem aguardar getUser ou syncWithCloud", async () => {
    const storeA = createLocalStore("user:conta-a");
    const mod = CURATED_MODULES[0];
    await storeA.upsertSession(makeSessionRecord("sess-slow-net"));

    mockState.pathname = "/bloco";
    mockState.searchParams = new URLSearchParams("id=sess-slow-net");

    const getUserDeferred = createDeferred<{ data: { user: MockAuthUser | null }; error: unknown }>();
    const syncDeferred = createDeferred<{ ok: boolean; pushed: number; pulled: number; syncedAt: string }>();

    mockState.getSessionImpl.mockResolvedValue({ data: { session: sessionA }, error: null });
    mockState.getUserImpl.mockReturnValue(getUserDeferred.promise);
    mockState.syncWithCloudImpl.mockReturnValue(syncDeferred.promise);

    render(
      <AppProvider>
        <StaticFocusBlockPage />
      </AppProvider>
    );

    // Bloco deve abrir imediatamente a partir do armazenamento local enquanto rede segue pendente
    await screen.findByText(mod.questions[0].statement);
    expect(mockState.syncWithCloudImpl).not.toHaveBeenCalled();

    // Confirmação remota posterior libera sync sem interromper o bloco aberto
    await act(async () => {
      getUserDeferred.resolve({ data: { user: sessionA.user }, error: null });
    });
    await waitFor(() => expect(mockState.syncWithCloudImpl).toHaveBeenCalledTimes(1));

    await act(async () => {
      syncDeferred.resolve({ ok: true, pushed: 0, pulled: 0, syncedAt: "2026-12-07T12:05:00.000Z" });
    });
    expect(screen.getByText(mod.questions[0].statement)).toBeInTheDocument();
  });

  it("2. sessão somente local nunca dispara POST de IA nem mescla/apaga convidado sem confirmação; preserva fluxo sem Supabase", async () => {
    const storeGuest = createLocalStore("guest");
    await storeGuest.upsertSession(makeSessionRecord("sess-guest-preserve"));

    mockState.getSessionImpl.mockResolvedValue({ data: { session: sessionA }, error: null });
    const pendingGetUser = createDeferred<{ data: { user: MockAuthUser | null }; error: unknown }>();
    mockState.getUserImpl.mockReturnValue(pendingGetUser.promise);

    const ctxRef: { current: ReturnType<typeof useApp> | null } = { current: null };
    const explainSession = makeSessionRecord("sess-explain-local");
    const explainMod = CURATED_MODULES[0];
    const explainQuestion = explainMod.questions[0];

    function AiAndMergeProbe() {
      const app = useApp();
      useEffect(() => {
        ctxRef.current = app;
      }, [app]);
      return (
        <div>
          <div data-testid="scanner-box">
            <ScannerPage />
          </div>
          <div data-testid="trilhas-box">
            <TrilhasPage />
          </div>
          <div data-testid="runner-box">
            <FocusBlockRunner
              session={explainSession}
              modules={CURATED_MODULES}
              attempts={[]}
              reviews={[]}
              subjectName="Conhecimentos Bancários"
              aiAvailable={app.aiAvailable}
              remoteAiAllowed={app.remoteAiAllowed}
              getAccessToken={app.getAccessToken}
              onSaveSession={app.saveSession}
              onRecordAttempt={app.recordAttempt}
              onRateReview={app.rateReview}
              onFlushSeconds={async () => undefined}
              onExit={() => undefined}
            />
          </div>
        </div>
      );
    }

    render(
      <AppProvider>
        <AiAndMergeProbe />
      </AppProvider>
    );

    await waitFor(() => expect(ctxRef.current?.ready).toBe(true));
    await waitFor(() => expect(ctxRef.current?.aiAvailable).toBe(true));

    // Token permanece nulo em estado somente local
    expect(await ctxRef.current!.getAccessToken()).toBeNull();

    // Tentar usar Scanner em estado somente local não dispara POST /api/ai/solve-question
    const scannerBox = within(screen.getByTestId("scanner-box"));
    fireEvent.change(scannerBox.getByLabelText(/enunciado ou dúvida/i), {
      target: { value: "Calcule 10% de 500" },
    });
    const scannerForm = scannerBox.getByRole("button", { name: /resolver passo a passo/i }).closest("form")!;
    fireEvent.submit(scannerForm);
    await waitFor(() => expect(scannerBox.getAllByRole("alert").length).toBeGreaterThan(0));

    // Tentar gerar módulo com IA em Trilhas não dispara POST /api/ai/generate-module
    const trilhasBox = within(screen.getByTestId("trilhas-box"));
    fireEvent.click(trilhasBox.getByRole("button", { name: /gerar módulo/i }));
    fireEvent.change(screen.getByPlaceholderText(/mercado de capitais/i), {
      target: { value: "Sistemas de amortização" },
    });
    const genForm = screen.getByRole("button", { name: /gerar e salvar módulo/i }).closest("form")!;
    fireEvent.submit(genForm);
    await waitFor(() =>
      expect(screen.getAllByRole("alert").some((el) => /online|confirme|offline|local/i.test(el.textContent ?? ""))).toBe(true)
    );

    // Tentar destravar erro com IA no bloco não dispara POST /api/ai/explain-error e sinaliza indisponibilidade
    const runnerBox = within(screen.getByTestId("runner-box"));
    const optButtons = runnerBox.getAllByRole("button").filter((b) => /^[A-E]/.test(b.textContent ?? ""));
    fireEvent.click(optButtons[(explainQuestion.correctIndex + 1) % 5]);
    fireEvent.click(runnerBox.getByRole("button", { name: /confirmar resposta/i }));
    await runnerBox.findByText(/gabarito: letra/i);
    expect(runnerBox.getByText(/indisponível no modo offline ou sem confirmação online/i)).toBeInTheDocument();
    const explainBtn = runnerBox.queryByRole("button", { name: /destravar erro com ia/i });
    expect(explainBtn).toBeNull();

    const fetchMock = vi.mocked(globalThis.fetch);
    const aiPostCalls = fetchMock.mock.calls.filter(([url]) => String(url).includes("/api/ai/"));
    expect(aiPostCalls).toHaveLength(0);

    // Mesclagem chamada antes da confirmação NÃO apaga guest enquanto getUser está pendente
    let mergePromise!: Promise<number>;
    act(() => {
      mergePromise = ctxRef.current!.mergeGuestData();
    });
    expect(await storeGuest.hasAnyData()).toBe(true);

    // Se falhar offline, guest segue intacto
    await act(async () => {
      pendingGetUser.reject(new TypeError("Failed to fetch"));
    });
    expect(await mergePromise).toBe(0);
    expect(await storeGuest.hasAnyData()).toBe(true);

    // Caso 2b: quando getUser pendente CONFIRMA conta-a, mesclagem aguardando conclusão executa e limpa guest
    cleanup();
    const pendingConfirm = createDeferred<{ data: { user: MockAuthUser | null }; error: unknown }>();
    mockState.getUserImpl.mockReturnValue(pendingConfirm.promise);
    ctxRef.current = null;
    render(
      <AppProvider>
        <Harness
          onContext={(c) => {
            ctxRef.current = c;
          }}
        />
      </AppProvider>
    );
    await waitFor(() => expect(ctxRef.current?.ready).toBe(true));
    let confirmMergePromise!: Promise<number>;
    act(() => {
      confirmMergePromise = ctxRef.current!.mergeGuestData();
    });
    // Enquanto getUser está pendente, guest continua intocado
    expect(await storeGuest.hasAnyData()).toBe(true);
    await act(async () => {
      pendingConfirm.resolve({ data: { user: sessionA.user }, error: null });
    });
    const mergedCount = await confirmMergePromise;
    expect(mergedCount).toBeGreaterThanOrEqual(1);
    expect(await storeGuest.hasAnyData()).toBe(false);
    expect((await createLocalStore("user:conta-a").getSessions()).map((s) => s.id)).toContain(
      "sess-guest-preserve"
    );

    // Fluxo sem Supabase configurado preserva IA normalmente
    cleanup();
    fetchMock.mockClear();
    mockState.supabaseConfigured = false;
    render(
      <AppProvider>
        <ScannerPage />
      </AppProvider>
    );
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /resolver passo a passo/i })).toBeEnabled()
    );
    fireEvent.change(screen.getByLabelText(/enunciado ou dúvida/i), {
      target: { value: "Teste local sem Supabase" },
    });
    fireEvent.click(screen.getByRole("button", { name: /resolver passo a passo/i }));
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(([url]) => String(url).includes("/api/ai/solve-question"))
      ).toBe(true)
    );
  });

  it("2b. invalidação confirmada, logout offline e sessão expirada offline ocultam histórico sem apagar ou copiar dados", async () => {
    const storeA = createLocalStore("user:conta-a");
    const storeGuest = createLocalStore("guest");
    await storeA.upsertSession(makeSessionRecord("sess-a-secret"));

    // Caso 1: Invalidação confirmada (401 no getUser)
    mockState.getSessionImpl.mockResolvedValue({ data: { session: sessionA }, error: null });
    mockState.getUserImpl.mockResolvedValue({
      data: { user: null },
      error: { status: 401, message: "Invalid JWT", name: "AuthApiError" },
    });

    const first = render(
      <AppProvider>
        <Harness />
      </AppProvider>
    );

    await waitFor(() => expect(mockState.signOutImpl).toHaveBeenCalledWith({ scope: "local" }));
    await waitFor(() => expect(screen.getByTestId("user-id")).toHaveTextContent("guest"));
    await waitFor(() => expect(screen.getByTestId("ready")).toHaveTextContent("true"));
    expect(screen.getByTestId("sessions")).toBeEmptyDOMElement();
    expect(await storeGuest.getSessions()).toHaveLength(0);
    expect((await storeA.getSessions()).map((s) => s.id)).toEqual(["sess-a-secret"]);
    expect(screen.getByRole("button", { name: /entrar/i })).toBeInTheDocument();
    first.unmount();

    // Caso 2: Sessão expirada offline não reconhecida pelo SDK (AuthRetryableFetchError em getSession)
    mockState.getSessionImpl.mockResolvedValue({
      data: { session: null },
      error: { name: "AuthRetryableFetchError", message: "Failed to fetch", status: 0 },
    });
    render(
      <AppProvider>
        <Harness />
      </AppProvider>
    );

    await waitFor(() => expect(screen.getByTestId("ready")).toHaveTextContent("true"));
    expect(screen.getByTestId("user-id")).toHaveTextContent("guest");
    expect(screen.getByTestId("sessions")).toBeEmptyDOMElement();
    expect(screen.getByRole("status")).toHaveTextContent(/expirou|offline|revalida/i);
    expect((await storeA.getSessions()).map((s) => s.id)).toEqual(["sess-a-secret"]);
  });

  it("3. troca A -> B ou convidado oculta escopo anterior e ignora respostas atrasadas de auth, leitura, sync e online de A", async () => {
    const storeA = createLocalStore("user:conta-a");
    const storeB = createLocalStore("user:conta-b");
    const storeGuest = createLocalStore("guest");

    await storeA.upsertSession(makeSessionRecord("sess-only-a"));
    await storeB.upsertSession(makeSessionRecord("sess-only-b"));
    await storeGuest.upsertSession(makeSessionRecord("sess-only-guest"));

    // Etapa 3a: leitura lenta de storeA em voo durante troca A -> B não pode publicar A em B
    const slowAGetSessions = createDeferred<void>();
    mockState.slowSessionsReadScope = "user:conta-a";
    mockState.slowSessionsDeferred = slowAGetSessions;
    mockState.getSessionImpl.mockResolvedValue({ data: { session: sessionA }, error: null });
    mockState.getUserImpl.mockResolvedValue({ data: { user: sessionB.user }, error: null });

    const phase3a = render(
      <AppProvider>
        <Harness />
      </AppProvider>
    );

    // Garante que activateScope(A) já iniciou leitura pendente em storeA e troca imediatamente A -> B
    await waitFor(() => expect(screen.getByTestId("user-id")).toHaveTextContent("conta-a"));
    await act(async () => {
      emitAuth("SIGNED_IN", sessionB);
    });
    await waitFor(() => expect(screen.getByTestId("user-id")).toHaveTextContent("conta-b"));
    await waitFor(() => expect(screen.getByTestId("sessions")).toHaveTextContent("sess-only-b"));

    // Agora resolve a leitura atrasada de A -> não pode sobrescrever o estado de B
    await act(async () => {
      slowAGetSessions.resolve();
    });
    await waitFor(() => expect(screen.getByTestId("sessions")).toHaveTextContent("sess-only-b"));
    expect(screen.getByTestId("sessions")).not.toHaveTextContent("sess-only-a");
    phase3a.unmount();

    // Etapa 3b: getUser atrasado de A (inclusive devolvendo 401/A tarde) e sync atrasado de A durante A -> B -> guest
    mockState.slowSessionsReadScope = null;
    mockState.slowSessionsDeferred = null;
    mockState.listeners.clear();
    mockState.getSessionImpl.mockClear();
    mockState.getUserImpl.mockClear();
    mockState.syncWithCloudImpl.mockClear();

    const getUserADeferred = createDeferred<{ data: { user: MockAuthUser | null }; error: unknown }>();
    const syncADeferred = createDeferred<{ ok: boolean; pushed: number; pulled: number; syncedAt: string }>();
    const syncAfterSwitchUserIds: string[] = [];

    mockState.getSessionImpl.mockResolvedValue({ data: { session: sessionA }, error: null });
    mockState.getUserImpl.mockReturnValueOnce(getUserADeferred.promise);

    const phase3b = render(
      <AppProvider>
        <Harness />
      </AppProvider>
    );

    // Aguarda getUser de A (etapa 3b) estar pendente e troca A -> B
    await waitFor(() => expect(mockState.getUserImpl).toHaveBeenCalledTimes(1));
    mockState.getUserImpl.mockResolvedValue({ data: { user: sessionB.user }, error: null });
    await act(async () => {
      emitAuth("SIGNED_IN", sessionB);
    });
    await waitFor(() => expect(screen.getByTestId("user-id")).toHaveTextContent("conta-b"));
    await waitFor(() => expect(screen.getByTestId("sessions")).toHaveTextContent("sess-only-b"));
    await waitFor(() => expect(mockState.getUserImpl).toHaveBeenCalledTimes(2));

    // Agora o getUser antigo de A responde 401 tarde -> NÃO pode derrubar B para guest nem carregar A
    await act(async () => {
      getUserADeferred.resolve({
        data: { user: null },
        error: { status: 401, message: "late 401", name: "AuthApiError" },
      });
    });
    expect(screen.getByTestId("user-id")).toHaveTextContent("conta-b");
    expect(screen.getByTestId("sessions")).toHaveTextContent("sess-only-b");
    phase3b.unmount();

    // Etapa 3c: syncWithCloud de A em voo durante troca A -> B, evento online e troca B -> convidado
    mockState.listeners.clear();
    mockState.getUserImpl.mockClear();
    mockState.syncWithCloudImpl.mockClear();
    mockState.getSessionImpl.mockResolvedValue({ data: { session: sessionA }, error: null });
    mockState.getUserImpl.mockResolvedValue({ data: { user: sessionA.user }, error: null });
    mockState.syncWithCloudImpl.mockImplementation((_store, _transport, uid: string) => {
      if (uid === "conta-a") return syncADeferred.promise;
      syncAfterSwitchUserIds.push(uid);
      return Promise.resolve({ ok: true, pushed: 0, pulled: 0, syncedAt: "2026-12-07T12:15:00.000Z" });
    });

    render(
      <AppProvider>
        <Harness />
      </AppProvider>
    );

    await waitFor(() =>
      expect(mockState.syncWithCloudImpl).toHaveBeenCalledWith(expect.anything(), expect.anything(), "conta-a")
    );

    const delayedBConfirm = createDeferred<{ data: { user: MockAuthUser | null }; error: unknown }>();
    mockState.getUserImpl.mockReturnValue(delayedBConfirm.promise);
    await act(async () => {
      emitAuth("SIGNED_IN", sessionB);
    });

    await waitFor(() => expect(screen.getByTestId("user-id")).toHaveTextContent("conta-b"));
    await waitFor(() => expect(screen.getByTestId("sessions")).toHaveTextContent("sess-only-b"));
    expect(screen.getByTestId("sessions")).not.toHaveTextContent("sess-only-a");

    await act(async () => {
      window.dispatchEvent(new Event("online"));
    });

    await act(async () => {
      delayedBConfirm.resolve({ data: { user: sessionB.user }, error: null });
      syncADeferred.resolve({ ok: true, pushed: 5, pulled: 5, syncedAt: "2026-12-07T12:00:00.000Z" });
    });

    await waitFor(() => expect(syncAfterSwitchUserIds).toContain("conta-b"));
    expect(syncAfterSwitchUserIds).not.toContain("conta-a");
    expect(screen.getByTestId("user-id")).toHaveTextContent("conta-b");
    expect(screen.getByTestId("sessions")).toHaveTextContent("sess-only-b");
    expect(screen.getByTestId("sessions")).not.toHaveTextContent("sess-only-a");
    expect((await storeB.getSessions()).map((s) => s.id)).toEqual(["sess-only-b"]);

    // Troca B -> convidado (logout offline também funciona sem copiar B para convidado)
    mockState.signOutImpl.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /sair/i }));
    });

    await waitFor(() => expect(screen.getByTestId("user-id")).toHaveTextContent("guest"));
    await waitFor(() => expect(screen.getByTestId("sessions")).toHaveTextContent("sess-only-guest"));
    expect(screen.getByTestId("sessions")).not.toHaveTextContent("sess-only-b");
    expect((await storeGuest.getSessions()).map((s) => s.id)).toEqual(["sess-only-guest"]);
  });

  it("4 (P1): resposta pendente de IA (Scanner, Trilhas e Explicar Erro) é descartada na troca A -> B e A -> convidado e reinicia latestResult", async () => {
    const storeA = createLocalStore("user:conta-a");
    const storeB = createLocalStore("user:conta-b");
    const storeGuest = createLocalStore("guest");
    const mod = CURATED_MODULES[0];
    const q1 = mod.questions[0];

    await storeA.upsertSession(makeSessionRecord("sess-ai-a"));
    await storeB.upsertSession(makeSessionRecord("sess-ai-b"));
    const bOutboxBefore = await storeB.readOutbox();

    const solveDeferredA1 = createDeferred<Response>();
    const generateDeferredA = createDeferred<Response>();
    const explainDeferredA = createDeferred<Response>();
    const inFlightSignals: AbortSignal[] = [];

    mockState.getSessionImpl.mockResolvedValue({ data: { session: sessionA }, error: null });
    mockState.getUserImpl.mockResolvedValue({ data: { user: sessionA.user }, error: null });

    let solveCallCount = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = typeof input === "string" ? input : input instanceof Request ? input.url : String(input);
      if (url.includes("/api/health")) {
        return new Response(
          JSON.stringify({
            ok: true,
            features: { aiConfigured: true, supabaseConfigured: true, allowlistConfigured: true },
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      }
      if (url.includes("/api/ai/solve-question")) {
        solveCallCount += 1;
        if (solveCallCount === 1) {
          // Primeira resolução conclui dentro de A para testar reset de latestResult ao trocar para B
          return new Response(
            JSON.stringify({
              extractedQuestion: "PRIMEIRA_SOLUCAO_DE_A",
              directAnswer: "A-100",
              confidence: "alta",
              steps: ["Passo A1"],
              trapOrRule: "Regra A1",
              suggestedFlashcard: { front: "Frente A1", back: "Verso A1" },
            }),
            { status: 200, headers: { "content-type": "application/json" } }
          );
        }
        if (init?.signal) inFlightSignals.push(init.signal);
        return solveDeferredA1.promise;
      }
      if (url.includes("/api/ai/generate-module")) {
        if (init?.signal) inFlightSignals.push(init.signal);
        return generateDeferredA.promise;
      }
      if (url.includes("/api/ai/explain-error")) {
        if (init?.signal) inFlightSignals.push(init.signal);
        return explainDeferredA.promise;
      }
      return new Response("{}", { status: 404 });
    });

    mockState.pathname = "/bloco";
    mockState.searchParams = new URLSearchParams("id=sess-ai-a");

    function MultiAiView() {
      const app = useApp();
      return (
        <div>
          <div data-testid="ctx-scope">{app.user?.id ?? "guest"}</div>
          <div data-testid="scanner-zone">
            <ScannerPage />
          </div>
          <div data-testid="trilhas-zone">
            <TrilhasPage />
          </div>
          <div data-testid="block-zone">
            <StaticFocusBlockPage />
          </div>
        </div>
      );
    }

    const first = render(
      <AppProvider>
        <MultiAiView />
      </AppProvider>
    );

    await waitFor(() => expect(screen.getByTestId("ctx-scope")).toHaveTextContent("conta-a"));
    const scannerZone = within(screen.getByTestId("scanner-zone"));
    await waitFor(() =>
      expect(scannerZone.getByRole("button", { name: /resolver passo a passo/i })).toBeEnabled()
    );

    // 1. Primeira solução de A cria latestResult na tela de A
    fireEvent.change(scannerZone.getByLabelText(/enunciado ou dúvida/i), {
      target: { value: "Questão A1" },
    });
    fireEvent.click(scannerZone.getByRole("button", { name: /resolver passo a passo/i }));
    await scannerZone.findByText("A-100");
    expect(scannerZone.getByRole("button", { name: /salvar na revisão/i })).toBeInTheDocument();

    // 2. Inicia 2ª ação de Scanner + 1 ação de Trilhas + 1 ação de Explicar Erro em A, ainda em voo
    fireEvent.change(scannerZone.getByLabelText(/enunciado ou dúvida/i), {
      target: { value: "SEGREDO_SCANNER_CONTA_A" },
    });
    fireEvent.click(scannerZone.getByRole("button", { name: /resolver passo a passo/i }));

    const trilhasZone = within(screen.getByTestId("trilhas-zone"));
    fireEvent.click(trilhasZone.getByRole("button", { name: /gerar módulo/i }));
    fireEvent.change(screen.getByPlaceholderText(/mercado de capitais/i), {
      target: { value: "MODULO_SEGREDO_A" },
    });
    fireEvent.click(screen.getByRole("button", { name: /gerar e salvar módulo/i }));

    const blockZone = within(screen.getByTestId("block-zone"));
    const qBtns = blockZone.getAllByRole("button").filter((b) => /^[A-E]/.test(b.textContent ?? ""));
    fireEvent.click(qBtns[(q1.correctIndex + 1) % 5]);
    fireEvent.click(blockZone.getByRole("button", { name: /confirmar resposta/i }));
    await blockZone.findByRole("button", { name: /destravar erro com ia/i });
    fireEvent.click(blockZone.getByRole("button", { name: /destravar erro com ia/i }));

    // Aguarda todas as 3 requisições em voo terem sido iniciadas em A
    await waitFor(() => expect(solveCallCount).toBe(2));

    // 3. Troca A -> B enquanto as 3 ações de IA estão pendentes
    mockState.getSessionImpl.mockResolvedValue({ data: { session: sessionB }, error: null });
    mockState.getUserImpl.mockResolvedValue({ data: { user: sessionB.user }, error: null });
    mockState.searchParams = new URLSearchParams("id=sess-ai-b");
    await act(async () => {
      emitAuth("SIGNED_IN", sessionB);
    });

    await waitFor(() => expect(screen.getByTestId("ctx-scope")).toHaveTextContent("conta-b"));
    // Estado anterior de A (latestResult A-100 / Salvar na revisão) sumiu da tela de B
    expect(scannerZone.queryByText("A-100")).not.toBeInTheDocument();
    expect(scannerZone.queryByRole("button", { name: /salvar na revisão/i })).not.toBeInTheDocument();

    // 4. Respostas atrasadas de A resolvem após troca para B -> descartadas sem gravar em B nem mudar UI
    await act(async () => {
      solveDeferredA1.resolve(
        new Response(
          JSON.stringify({
            extractedQuestion: "SEGREDO_SCANNER_CONTA_A",
            directAnswer: "VAZAMENTO_A",
            confidence: "alta",
            steps: ["Passo vazado"],
            trapOrRule: "Regra vazada",
            suggestedFlashcard: { front: "Frente vazada", back: "Verso vazado" },
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        )
      );
      generateDeferredA.resolve(
        new Response(
          JSON.stringify({
            id: "mod-ai-vazado-a",
            trackId: "bancario-comercial",
            subjectId: "conhecimentos-bancarios",
            title: "Módulo Vazado de A",
            order: 99,
            source: "ai_generated",
            estimatedMinutes: 15,
            theoryCards: [],
            questions: [],
            flashcards: [],
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        )
      );
      explainDeferredA.resolve(
        new Response(
          JSON.stringify({
            trap: "PEGADINHA_VAZADA_A",
            rule: "Regra vazada",
            quickExample: "Exemplo vazado",
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        )
      );
    });

    await waitFor(async () => {
      expect(inFlightSignals).toHaveLength(3);
      expect(inFlightSignals.every((s) => s.aborted)).toBe(true);
      expect(await storeB.getSolvedQuestions()).toEqual([]);
      expect(await storeB.getCustomModules()).toEqual([]);
      expect(await storeB.readOutbox()).toEqual(bOutboxBefore);
    });
    expect(scannerZone.queryByText("VAZAMENTO_A")).not.toBeInTheDocument();
    expect(scannerZone.queryByRole("button", { name: /salvar na revisão/i })).not.toBeInTheDocument();
    expect(screen.queryByText("PEGADINHA_VAZADA_A")).not.toBeInTheDocument();
    first.unmount();

    // 5. Também testa A -> convidado com Scanner/Trilhas pendentes (sem vazar para guest)
    await storeA.clearScope();
    await storeB.clearScope();
    await storeGuest.clearScope();
    const solveToGuest = createDeferred<Response>();
    const generateToGuest = createDeferred<Response>();
    mockState.getSessionImpl.mockResolvedValue({ data: { session: sessionA }, error: null });
    mockState.getUserImpl.mockResolvedValue({ data: { user: sessionA.user }, error: null });
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input instanceof Request ? input.url : String(input);
      if (url.includes("/api/health")) {
        return new Response(
          JSON.stringify({
            ok: true,
            features: { aiConfigured: true, supabaseConfigured: true, allowlistConfigured: true },
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      }
      if (url.includes("/api/ai/solve-question")) return solveToGuest.promise;
      if (url.includes("/api/ai/generate-module")) return generateToGuest.promise;
      return new Response("{}", { status: 404 });
    });

    render(
      <AppProvider>
        <div data-testid="scanner-guest-check">
          <ScannerPage />
        </div>
        <div data-testid="trilhas-guest-check">
          <TrilhasPage />
        </div>
      </AppProvider>
    );

    const sCheck = within(screen.getByTestId("scanner-guest-check"));
    await waitFor(() =>
      expect(sCheck.getByRole("button", { name: /resolver passo a passo/i })).toBeEnabled()
    );
    fireEvent.change(sCheck.getByLabelText(/enunciado ou dúvida/i), {
      target: { value: "SEGREDO_PARA_GUEST" },
    });
    fireEvent.click(sCheck.getByRole("button", { name: /resolver passo a passo/i }));

    const tCheck = within(screen.getByTestId("trilhas-guest-check"));
    fireEvent.click(tCheck.getByRole("button", { name: /gerar módulo/i }));
    fireEvent.change(screen.getByPlaceholderText(/mercado de capitais/i), {
      target: { value: "MODULO_PARA_GUEST" },
    });
    fireEvent.click(screen.getByRole("button", { name: /gerar e salvar módulo/i }));

    await act(async () => {
      emitAuth("SIGNED_OUT", null);
    });
    await act(async () => {
      solveToGuest.resolve(
        new Response(
          JSON.stringify({
            extractedQuestion: "SEGREDO_PARA_GUEST",
            directAnswer: "VAZOU_GUEST",
            confidence: "alta",
            steps: ["Passo"],
            trapOrRule: "Regra",
            suggestedFlashcard: { front: "F", back: "V" },
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        )
      );
      generateToGuest.resolve(
        new Response(
          JSON.stringify({
            id: "mod-vazado-guest",
            trackId: "bancario-comercial",
            subjectId: "conhecimentos-bancarios",
            title: "Módulo Vazado Guest",
            order: 99,
            source: "ai_generated",
            estimatedMinutes: 15,
            theoryCards: [],
            questions: [],
            flashcards: [],
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        )
      );
    });

    expect(await storeGuest.getSolvedQuestions()).toEqual([]);
    expect(await storeGuest.getCustomModules()).toEqual([]);
    expect(await storeGuest.readOutbox()).toEqual([]);
  });

  it("5 (P1): com Supabase configurado e token nulo ou conta encerrada durante getAccessToken, nenhuma das 3 ações dispara POST", async () => {
    const storeA = createLocalStore("user:conta-a");
    const mod = CURATED_MODULES[0];
    const q1 = mod.questions[0];
    await storeA.upsertSession(makeSessionRecord("sess-token-race"));

    const fetchMock = vi.mocked(globalThis.fetch);

    // 5a. Token nulo direto em componentes com supabaseConfigured=true nunca dispara POST
    const nullToken = vi.fn().mockResolvedValue(null);
    const standaloneBlock = makeSessionRecord("sess-standalone");
    const direct = render(
      <div>
        <div data-testid="direct-scanner">
          <QuestionScannerView
            subjects={CURATED_TRACKS[0].subjects}
            aiAvailable={true}
            remoteAiAllowed={true}
            supabaseConfigured={true}
            history={[]}
            getAccessToken={nullToken}
            onSaveSolved={vi.fn()}
            onSaveAsFlashcard={vi.fn()}
            onDeleteSolved={vi.fn()}
          />
        </div>
        <div data-testid="direct-runner">
          <FocusBlockRunner
            session={standaloneBlock}
            modules={CURATED_MODULES}
            attempts={[]}
            reviews={[]}
            subjectName="Conhecimentos Bancários"
            aiAvailable={true}
            remoteAiAllowed={true}
            supabaseConfigured={true}
            getAccessToken={nullToken}
            onSaveSession={vi.fn().mockResolvedValue(undefined)}
            onRecordAttempt={vi.fn().mockResolvedValue(undefined)}
            onRateReview={vi.fn()}
            onFlushSeconds={vi.fn()}
            onExit={vi.fn()}
          />
        </div>
      </div>
    );

    const ds = within(screen.getByTestId("direct-scanner"));
    fireEvent.change(ds.getByLabelText(/enunciado ou dúvida/i), {
      target: { value: "Não deve disparar sem token" },
    });
    fireEvent.click(ds.getByRole("button", { name: /resolver passo a passo/i }));
    await ds.findByRole("alert");

    const dr = within(screen.getByTestId("direct-runner"));
    const btns = dr.getAllByRole("button").filter((b) => /^[A-E]/.test(b.textContent ?? ""));
    fireEvent.click(btns[(q1.correctIndex + 1) % 5]);
    fireEvent.click(dr.getByRole("button", { name: /confirmar resposta/i }));
    await dr.findByRole("button", { name: /destravar erro com ia/i });
    fireEvent.click(dr.getByRole("button", { name: /destravar erro com ia/i }));
    await waitFor(() => expect(nullToken).toHaveBeenCalledTimes(2));

    expect(fetchMock.mock.calls.filter(([url]) => String(url).includes("/api/ai/"))).toHaveLength(0);
    direct.unmount();

    // 5b. Com AppProvider e Supabase configurado, trocar/sair enquanto getSession() (getAccessToken) está pendente não dispara POST em nenhuma das 3 ações
    fetchMock.mockClear();
    const pendingTokenSession = createDeferred<{ data: { session: MockSession | null }; error: unknown }>();
    mockState.getSessionImpl.mockResolvedValueOnce({ data: { session: sessionA }, error: null });
    mockState.getUserImpl.mockResolvedValue({ data: { user: sessionA.user }, error: null });
    mockState.pathname = "/bloco";
    mockState.searchParams = new URLSearchParams("id=sess-token-race");

    render(
      <AppProvider>
        <div data-testid="race-scanner">
          <ScannerPage />
        </div>
        <div data-testid="race-trilhas">
          <TrilhasPage />
        </div>
        <div data-testid="race-block">
          <StaticFocusBlockPage />
        </div>
      </AppProvider>
    );

    const rs = within(screen.getByTestId("race-scanner"));
    await waitFor(() =>
      expect(rs.getByRole("button", { name: /resolver passo a passo/i })).toBeEnabled()
    );

    // Próximas chamadas de getSession (dentro de getAccessToken) aguardam promessa controlada
    mockState.getSessionImpl.mockReturnValue(pendingTokenSession.promise);

    fireEvent.change(rs.getByLabelText(/enunciado ou dúvida/i), {
      target: { value: "Payload bloqueado na saída" },
    });
    fireEvent.click(rs.getByRole("button", { name: /resolver passo a passo/i }));

    const rt = within(screen.getByTestId("race-trilhas"));
    fireEvent.click(rt.getByRole("button", { name: /gerar módulo/i }));
    fireEvent.change(screen.getByPlaceholderText(/mercado de capitais/i), {
      target: { value: "Tema bloqueado na saída" },
    });
    fireEvent.click(screen.getByRole("button", { name: /gerar e salvar módulo/i }));

    const rb = within(screen.getByTestId("race-block"));
    const rBtns = rb.getAllByRole("button").filter((b) => /^[A-E]/.test(b.textContent ?? ""));
    fireEvent.click(rBtns[(q1.correctIndex + 1) % 5]);
    fireEvent.click(rb.getByRole("button", { name: /confirmar resposta/i }));
    await rb.findByRole("button", { name: /destravar erro com ia/i });
    fireEvent.click(rb.getByRole("button", { name: /destravar erro com ia/i }));

    // Usuário sai / troca para B antes da promessa de getSession resolver
    await act(async () => {
      emitAuth("SIGNED_OUT", null);
    });
    await act(async () => {
      pendingTokenSession.resolve({ data: { session: sessionA }, error: null });
    });

    expect(fetchMock.mock.calls.filter(([url]) => String(url).includes("/api/ai/"))).toHaveLength(0);
  });

  it("6 (P2 e P3): preserva authNotice de 401 quando signOut local emite SIGNED_OUT e oculta dados de A imediatamente em logout lento sem reativar", async () => {
    const storeA = createLocalStore("user:conta-a");
    await storeA.upsertSession(makeSessionRecord("sess-a-notice"));

    // Parte P2: SDK real emite SIGNED_OUT de dentro de signOut({ scope: "local" }) ao tratar 401
    mockState.getSessionImpl.mockResolvedValue({ data: { session: sessionA }, error: null });
    mockState.getUserImpl.mockResolvedValue({
      data: { user: null },
      error: { status: 401, message: "session_not_found", name: "AuthApiError" },
    });
    mockState.signOutImpl.mockImplementation(async () => {
      emitAuth("SIGNED_OUT", null);
      return { error: null };
    });

    const p2View = render(
      <AppProvider>
        <Harness />
      </AppProvider>
    );

    await waitFor(() => expect(screen.getByTestId("user-id")).toHaveTextContent("guest"));
    await waitFor(() => expect(screen.getByTestId("ready")).toHaveTextContent("true"));
    expect(screen.getByTestId("sessions")).toBeEmptyDOMElement();
    expect(screen.getByRole("status")).toHaveTextContent(/encerrada|invalidada/i);
    p2View.unmount();

    // Parte P3: logout em rede lenta/pendente oculta dados de A e invalida ações imediatamente
    mockState.listeners.clear();
    const slowSignOut = createDeferred<{ error: unknown }>();
    mockState.getSessionImpl.mockResolvedValue({ data: { session: sessionA }, error: null });
    mockState.getUserImpl.mockResolvedValue({ data: { user: sessionA.user }, error: null });
    mockState.signOutImpl.mockReturnValueOnce(slowSignOut.promise);

    let ctxRef: ReturnType<typeof useApp> | null = null;
    render(
      <AppProvider>
        <Harness
          onContext={(c) => {
            ctxRef = c;
          }}
        />
      </AppProvider>
    );

    await waitFor(() => expect(screen.getByTestId("user-id")).toHaveTextContent("conta-a"));
    await waitFor(() => expect(screen.getByTestId("sessions")).toHaveTextContent("sess-a-notice"));
    await waitFor(() => expect(ctxRef?.remoteAiAllowed).toBe(true));

    // Pede logout enquanto signOut remoto ainda está pendente
    let signOutPromise!: Promise<void>;
    await act(async () => {
      signOutPromise = ctxRef!.signOut();
    });

    // Dados de A já sumiram e IA/token já foram invalidados ANTES da rede responder
    expect(screen.getByTestId("user-id")).toHaveTextContent("guest");
    expect(screen.getByTestId("sessions")).toBeEmptyDOMElement();
    expect(ctxRef!.remoteAiAllowed).toBe(false);
    expect(await ctxRef!.getAccessToken()).toBeNull();

    // Evento de foco/online durante logout lento não pode reativar A mesmo se getSession ainda responder A
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      window.dispatchEvent(new Event("online"));
    });
    expect(screen.getByTestId("user-id")).toHaveTextContent("guest");

    // Quando o SDK finalmente conclui e emite SIGNED_OUT, permanece em guest sem apagar ou reverter
    await act(async () => {
      emitAuth("SIGNED_OUT", null);
      slowSignOut.resolve({ error: null });
      await signOutPromise;
    });
    expect(screen.getByTestId("user-id")).toHaveTextContent("guest");
    expect(screen.getByTestId("sessions")).toBeEmptyDOMElement();
    expect((await storeA.getSessions()).map((s) => s.id)).toEqual(["sess-a-notice"]);
  });

  it("7 (P2): 401/403 session_not_found emitindo SIGNED_OUT dentro de getUser preserva aviso sem gerar falso aviso em saída manual, guest inicial ou troca A -> B", async () => {
    const storeA = createLocalStore("user:conta-a");
    await storeA.upsertSession(makeSessionRecord("sess-a-snf"));

    // 7a. Emissão de SIGNED_OUT de dentro de getUser (caso canônico session_not_found 403/401)
    mockState.getSessionImpl.mockResolvedValue({ data: { session: sessionA }, error: null });
    mockState.getUserImpl.mockImplementationOnce(async () => {
      emitAuth("SIGNED_OUT", null);
      return {
        data: { user: null },
        error: { status: 403, code: "session_not_found", message: "Auth session missing!", name: "AuthSessionMissingError" },
      };
    });

    const view1 = render(
      <AppProvider>
        <Harness />
      </AppProvider>
    );
    await waitFor(() => expect(screen.getByTestId("user-id")).toHaveTextContent("guest"));
    await waitFor(() => expect(screen.getByTestId("ready")).toHaveTextContent("true"));
    expect(screen.getByTestId("sessions")).toBeEmptyDOMElement();
    expect(screen.getByRole("status")).toHaveTextContent(/encerrada|invalidada/i);
    view1.unmount();

    // 7b. Negative check: boot inicial em guest sem sessão NÃO mostra aviso
    mockState.listeners.clear();
    mockState.getSessionImpl.mockResolvedValue({ data: { session: null }, error: null });
    mockState.getUserImpl.mockResolvedValue({
      data: { user: null },
      error: { status: 400, message: "Auth session missing!", name: "AuthSessionMissingError" },
    });
    const viewGuest = render(
      <AppProvider>
        <Harness />
      </AppProvider>
    );
    await waitFor(() => expect(screen.getByTestId("ready")).toHaveTextContent("true"));
    expect(screen.getByTestId("user-id")).toHaveTextContent("guest");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    viewGuest.unmount();

    // 7c. Negative check: saída manual ou troca A -> B durante getUser pendente que rejeita com session_not_found NÃO gera aviso indevido
    mockState.listeners.clear();
    const pendingGetUserA = createDeferred<{ data: { user: MockAuthUser | null }; error: unknown }>();
    mockState.getSessionImpl.mockResolvedValue({ data: { session: sessionA }, error: null });
    mockState.getUserImpl.mockReset();
    mockState.getUserImpl.mockReturnValueOnce(pendingGetUserA.promise);

    const ctxSwitchRef: { current: ReturnType<typeof useApp> | null } = { current: null };
    const viewSwitch = render(
      <AppProvider>
        <Harness
          onContext={(c) => {
            ctxSwitchRef.current = c;
          }}
        />
      </AppProvider>
    );
    await waitFor(() => expect(screen.getByTestId("ready")).toHaveTextContent("true"));
    await waitFor(() => expect(mockState.getUserImpl).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId("user-id")).toHaveTextContent("conta-a");

    mockState.getSessionImpl.mockResolvedValue({ data: { session: sessionB }, error: null });
    mockState.getUserImpl.mockResolvedValue({ data: { user: sessionB.user }, error: null });
    await act(async () => {
      emitAuth("SIGNED_IN", sessionB);
    });
    await waitFor(() => expect(ctxSwitchRef.current?.accountConfirmed).toBe(true));
    expect(screen.getByTestId("user-id")).toHaveTextContent("conta-b");
    await act(async () => {
      pendingGetUserA.resolve({
        data: { user: null },
        error: { status: 401, code: "session_not_found", name: "AuthSessionMissingError" },
      });
    });
    expect(screen.getByTestId("user-id")).toHaveTextContent("conta-b");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(ctxSwitchRef.current?.accountConfirmed).toBe(true);
    viewSwitch.unmount();

    // 7d. Negative check: saída manual clicada durante getUser pendente que rejeita com session_not_found NÃO gera aviso
    mockState.listeners.clear();
    const pendingGetUserManual = createDeferred<{ data: { user: MockAuthUser | null }; error: unknown }>();
    mockState.getSessionImpl.mockResolvedValue({ data: { session: sessionA }, error: null });
    mockState.getUserImpl.mockReset();
    mockState.getUserImpl.mockReturnValueOnce(pendingGetUserManual.promise);
    let ctxManual: ReturnType<typeof useApp> | null = null;
    const viewManual = render(
      <AppProvider>
        <Harness
          onContext={(c) => {
            ctxManual = c;
          }}
        />
      </AppProvider>
    );
    await waitFor(() => expect(screen.getByTestId("ready")).toHaveTextContent("true"));
    await waitFor(() => expect(mockState.getUserImpl).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId("user-id")).toHaveTextContent("conta-a");
    await act(async () => {
      await ctxManual!.signOut();
    });
    await act(async () => {
      emitAuth("SIGNED_OUT", null);
      pendingGetUserManual.resolve({
        data: { user: null },
        error: { status: 403, code: "session_not_found", name: "AuthSessionMissingError" },
      });
    });
    expect(screen.getByTestId("user-id")).toHaveTextContent("guest");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    viewManual.unmount();
  });

  it("8 (P3): bloqueia SIGNED_IN espontâneo durante logout pendente e preserva login deliberado sem ser derrubado pela resposta tardia do logout", async () => {
    const storeA = createLocalStore("user:conta-a");
    const storeB = createLocalStore("user:conta-b");
    await storeA.upsertSession(makeSessionRecord("sess-a-p3"));
    await storeB.upsertSession(makeSessionRecord("sess-b-p3"));

    // 8a. SIGNED_IN espontâneo de A durante logout lento NÃO pode reabrir A
    const slowSignOut1 = createDeferred<{ error: unknown }>();
    mockState.getSessionImpl.mockResolvedValue({ data: { session: sessionA }, error: null });
    mockState.getUserImpl.mockResolvedValue({ data: { user: sessionA.user }, error: null });
    mockState.signOutImpl.mockReturnValueOnce(slowSignOut1.promise);

    let ctxRef: ReturnType<typeof useApp> | null = null;
    const v1 = render(
      <AppProvider>
        <Harness
          onContext={(c) => {
            ctxRef = c;
          }}
        />
      </AppProvider>
    );
    await waitFor(() => expect(screen.getByTestId("user-id")).toHaveTextContent("conta-a"));

    let pOut1!: Promise<void>;
    await act(async () => {
      pOut1 = ctxRef!.signOut();
    });
    expect(screen.getByTestId("user-id")).toHaveTextContent("guest");

    await act(async () => {
      emitAuth("SIGNED_IN", sessionA);
      emitAuth("TOKEN_REFRESHED", sessionA);
      window.dispatchEvent(new Event("focus"));
      window.dispatchEvent(new Event("online"));
    });
    expect(screen.getByTestId("user-id")).toHaveTextContent("guest");
    expect(screen.getByTestId("sessions")).toBeEmptyDOMElement();

    await act(async () => {
      emitAuth("SIGNED_OUT", null);
      slowSignOut1.resolve({ error: null });
      await pOut1;
    });
    expect(screen.getByTestId("user-id")).toHaveTextContent("guest");
    v1.unmount();

    // 8b. Login deliberado para B enquanto logout anterior pende: resposta tardia (500 + SIGNED_OUT) NÃO derruba B
    mockState.listeners.clear();
    const slowSignOut2 = createDeferred<{ error: unknown }>();
    mockState.getSessionImpl.mockResolvedValue({ data: { session: sessionA }, error: null });
    mockState.getUserImpl.mockResolvedValue({ data: { user: sessionA.user }, error: null });
    mockState.signOutImpl.mockReturnValueOnce(slowSignOut2.promise);

    const ctx2Ref: { current: ReturnType<typeof useApp> | null } = { current: null };
    render(
      <AppProvider>
        <Harness
          onContext={(c) => {
            ctx2Ref.current = c;
          }}
        />
      </AppProvider>
    );
    await waitFor(() => expect(screen.getByTestId("user-id")).toHaveTextContent("conta-a"));

    let pOut2!: Promise<void>;
    await act(async () => {
      pOut2 = ctx2Ref.current!.signOut();
    });
    expect(screen.getByTestId("user-id")).toHaveTextContent("guest");

    mockState.getSessionImpl.mockResolvedValue({ data: { session: sessionB }, error: null });
    mockState.getUserImpl.mockResolvedValue({ data: { user: sessionB.user }, error: null });
    mockState.signInImpl.mockImplementationOnce(async () => {
      emitAuth("SIGNED_IN", sessionB);
      return { data: { user: sessionB.user, session: sessionB }, error: null };
    });

    await act(async () => {
      const res = await ctx2Ref.current!.signIn("contab@example.com", "senha-sintetica-b");
      expect(res.ok).toBe(true);
    });
    await waitFor(() => expect(screen.getByTestId("user-id")).toHaveTextContent("conta-b"));
    await waitFor(() => expect(ctx2Ref.current?.accountConfirmed).toBe(true));
    await waitFor(() => expect(screen.getByTestId("sessions")).toHaveTextContent("sess-b-p3"));
    expect(await ctx2Ref.current!.getAccessToken()).toBe(sessionB.access_token);

    // Logout tardio de A falha com 500 e/ou emite SIGNED_OUT atrasado -> NÃO pode zerar token/sync nem derrubar B
    const callsBeforeFinish = mockState.signOutImpl.mock.calls.length;
    await act(async () => {
      emitAuth("SIGNED_OUT", null);
      slowSignOut2.resolve({ error: { status: 500, message: "Server Error" } });
      await pOut2;
    });
    expect(mockState.signOutImpl.mock.calls.length).toBe(callsBeforeFinish);
    expect(screen.getByTestId("user-id")).toHaveTextContent("conta-b");
    expect(screen.getByTestId("sessions")).toHaveTextContent("sess-b-p3");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    // Conta B continua com getAccessToken válido e novas gravações continuam chegando ao transporte simulado
    expect(await ctx2Ref.current!.getAccessToken()).toBe(sessionB.access_token);
    const transportedEntities: Array<{ userId?: string; entityIds: string[] }> = [];
    mockState.syncWithCloudImpl.mockImplementation(
      async (
        store: { scope?: string; readOutbox: () => Promise<Array<{ entityId: string }>> },
        _transport: unknown,
        userId?: string
      ) => {
        const outbox = await store.readOutbox();
        transportedEntities.push({
          userId,
          entityIds: outbox.map((item) => item.entityId),
        });
        return { ok: true, pushed: outbox.length, pulled: 0, syncedAt: "2026-12-07T12:05:00.000Z" };
      }
    );
    const syncCallsBeforeWrite = mockState.syncWithCloudImpl.mock.calls.length;
    await act(async () => {
      await ctx2Ref.current!.saveSession(makeSessionRecord("sess-b-after-late-signout"));
    });
    await waitFor(() =>
      expect(mockState.syncWithCloudImpl.mock.calls.length).toBeGreaterThan(syncCallsBeforeWrite)
    );
    expect(transportedEntities.at(-1)?.userId).toBe("conta-b");
    expect(transportedEntities.at(-1)?.entityIds).toContain("sess-b-after-late-signout");
    expect(screen.getByTestId("sessions")).toHaveTextContent("sess-b-after-late-signout");

    // Saída legítima subsequente limpa confirmação e bloqueia token novamente
    await act(async () => {
      await ctx2Ref.current!.signOut();
    });
    expect(screen.getByTestId("user-id")).toHaveTextContent("guest");
    expect(await ctx2Ref.current!.getAccessToken()).toBeNull();
  });
});
