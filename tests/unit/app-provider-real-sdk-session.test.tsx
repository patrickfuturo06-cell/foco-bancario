import { useEffect } from "react";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { createBrowserClient } from "@supabase/ssr";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppProvider, useApp } from "@/components/AppProvider";
import { ProgressView } from "@/components/ProgressView";
import { syncWithCloud } from "@/sync/sync-coordinator";
import { CURATED_MODULES, CURATED_TRACKS } from "@/content/catalog";
import { createLocalStore } from "@/storage/local-store";
import type { StudySession } from "@/domain/types";

function makeJwt(sub: string, email: string): string {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({
      sub,
      email,
      role: "authenticated",
      aud: "authenticated",
      session_id: `sess-${sub}`,
      exp: 9999999999,
    })
  ).toString("base64url");
  return `${header}.${payload}.fauxsig`;
}

const SUPABASE_URL = "https://faux-ssr.example.invalid";
const SUPABASE_KEY = "sb_publishable_faux_sdk_key";

const userA = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "usera@example.com",
  aud: "authenticated",
  role: "authenticated",
  created_at: "2026-01-01T00:00:00Z",
};

const userB = {
  id: "22222222-2222-4222-8222-222222222222",
  email: "userb@example.com",
  aud: "authenticated",
  role: "authenticated",
  created_at: "2026-01-01T00:00:00Z",
};

const sdkState = {
  client: null as ReturnType<typeof createBrowserClient> | null,
};

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/progresso",
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/sync/supabase-client", () => ({
  getSupabaseConfig: () => ({ url: SUPABASE_URL, publishableKey: SUPABASE_KEY }),
  createBrowserSupabaseClient: () => sdkState.client,
}));

vi.mock("@/sync/sync-coordinator", () => ({
  createSupabaseSyncTransport: vi.fn(() => ({ mockTransport: true })),
  syncWithCloud: vi.fn(async () => ({ ok: true, pulled: 0, pushed: 0 })),
}));

function makeSessionRecord(id: string): StudySession {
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
      questionIds: [mod.questions[0].id],
      flashcardIds: [mod.flashcards[0].id],
    },
    startedAt: "2026-12-07T10:00:00.000Z",
    completedAt: null,
    updatedAt: "2026-12-07T10:00:00.000Z",
  };
}

function Harness({ onContext }: { onContext?: (ctx: ReturnType<typeof useApp>) => void }) {
  const ctx = useApp();
  useEffect(() => {
    onContext?.(ctx);
  }, [ctx, onContext]);

  return (
    <div>
      <div data-testid="ready">{String(ctx.ready)}</div>
      <div data-testid="user-id">{ctx.user?.id ?? "guest"}</div>
      <div data-testid="auth-state">{ctx.authState}</div>
      <div data-testid="sessions">{ctx.sessions.map((s) => s.id).join(",")}</div>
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
        accountConfirmed={ctx.accountConfirmed}
        authNotice={ctx.authNotice}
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

function clearCookiesAndStorage() {
  for (const part of document.cookie.split(";")) {
    const name = part.split("=")[0]?.trim();
    if (name) {
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
    }
  }
  window.localStorage.clear();
  window.sessionStorage.clear();
}

describe("AppProvider + @supabase/ssr real com transporte HTTP simulado", () => {
  beforeEach(async () => {
    clearCookiesAndStorage();
    await createLocalStore("guest").clearScope();
    await createLocalStore(`user:${userA.id}`).clearScope();
    await createLocalStore(`user:${userB.id}`).clearScope();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    clearCookiesAndStorage();
  });

  it.each([
    { label: "HTTP 401 session_not_found", status: 401, errorCode: "session_not_found" },
    { label: "HTTP 403 session_not_found", status: 403, errorCode: "session_not_found" },
    { label: "HTTP 401 bad_jwt", status: 401, errorCode: "bad_jwt" },
    { label: "HTTP 403 user_not_found", status: 403, errorCode: "user_not_found" },
  ])(
    "P2 SDK real: preserva aviso de sessão invalidada ao receber $label",
    async ({ status, errorCode }) => {
      await createLocalStore(`user:${userA.id}`).upsertSession(makeSessionRecord("sess-real-p2"));

      let userResponseMode: "valid" | "invalid" = "valid";
      const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
        const url =
          typeof input === "string"
            ? input
            : input instanceof Request
              ? input.url
              : String(input);

        if (url.includes("/api/health")) {
          return new Response(
            JSON.stringify({
              ok: true,
              features: { supabaseConfigured: true, aiConfigured: false, allowlistConfigured: true },
            }),
            { status: 200, headers: { "content-type": "application/json" } }
          );
        }
        if (url.includes("/auth/v1/token")) {
          return new Response(
            JSON.stringify({
              access_token: makeJwt(userA.id, userA.email),
              token_type: "bearer",
              expires_in: 3600,
              expires_at: 9999999999,
              refresh_token: "rt-a",
              user: userA,
            }),
            { status: 200, headers: { "content-type": "application/json" } }
          );
        }
        if (url.includes("/auth/v1/user")) {
          if (userResponseMode === "valid") {
            return new Response(JSON.stringify(userA), {
              status: 200,
              headers: { "content-type": "application/json" },
            });
          }
          return new Response(
            JSON.stringify({
              code: status,
              error_code: errorCode,
              msg: `Invalid session: ${errorCode}`,
            }),
            { status, headers: { "content-type": "application/json" } }
          );
        }
        if (url.includes("/auth/v1/logout")) {
          return new Response("", { status: 204 });
        }
        return new Response("{}", { status: 404 });
      });

      sdkState.client = createBrowserClient(SUPABASE_URL, SUPABASE_KEY, {
        isSingleton: false,
        auth: { storageKey: `sb-test-${errorCode}-${status}` },
      });

      // Semente real de sessão no SDK antes de montar AppProvider com erro no /auth/v1/user
      await sdkState.client.auth.signInWithPassword({
        email: userA.email,
        password: "senha-sintetica",
      });
      userResponseMode = "invalid";

      render(
        <AppProvider>
          <Harness />
        </AppProvider>
      );

      await waitFor(() => expect(screen.getByTestId("user-id")).toHaveTextContent("guest"));
      await waitFor(() => expect(screen.getByTestId("ready")).toHaveTextContent("true"));
      expect(screen.getByTestId("sessions")).toBeEmptyDOMElement();
      expect(screen.getByRole("status")).toHaveTextContent(
        "Sua sessão foi encerrada ou invalidada. Entre novamente para acessar sua conta."
      );
      expect(
        fetchMock.mock.calls.some(([url]) => String(url).includes("/auth/v1/user"))
      ).toBe(true);
    }
  );

  it("P2/P3 SDK real: saída manual não gera aviso e logout lento com foco/reconexão mantém guest e aceita login deliberado", async () => {
    await createLocalStore(`user:${userA.id}`).upsertSession(makeSessionRecord("sess-real-a"));
    await createLocalStore(`user:${userB.id}`).upsertSession(makeSessionRecord("sess-real-b"));

    let resolveLogout!: (value: Response) => void;
    let holdLogout = false;

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url =
        typeof input === "string"
          ? input
          : input instanceof Request
            ? input.url
            : String(input);

      if (url.includes("/api/health")) {
        return new Response(
          JSON.stringify({
            ok: true,
            features: { supabaseConfigured: true, aiConfigured: false, allowlistConfigured: true },
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      }
      if (url.includes("/auth/v1/token")) {
        const bodyText = typeof init?.body === "string" ? init.body : "";
        const target = bodyText.includes(userB.email) ? userB : userA;
        return new Response(
          JSON.stringify({
            access_token: makeJwt(target.id, target.email),
            token_type: "bearer",
            expires_in: 3600,
            expires_at: 9999999999,
            refresh_token: `rt-${target.id}`,
            user: target,
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      }
      if (url.includes("/auth/v1/user")) {
        const headers = new Headers(init?.headers);
        const auth = headers.get("authorization") ?? "";
        const isB = auth.includes(makeJwt(userB.id, userB.email));
        return new Response(JSON.stringify(isB ? userB : userA), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.includes("/auth/v1/logout")) {
        if (holdLogout) {
          return await new Promise<Response>((res) => {
            resolveLogout = res;
          });
        }
        return new Response("", { status: 204 });
      }
      return new Response("{}", { status: 404 });
    });

    sdkState.client = createBrowserClient(SUPABASE_URL, SUPABASE_KEY, {
      isSingleton: false,
      auth: { storageKey: "sb-test-p3-real-sdk" },
    });

    await sdkState.client.auth.signInWithPassword({
      email: userA.email,
      password: "senha-sintetica",
    });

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

    await waitFor(() => expect(screen.getByTestId("user-id")).toHaveTextContent(userA.id));
    await waitFor(() => expect(screen.getByTestId("sessions")).toHaveTextContent("sess-real-a"));

    holdLogout = true;
    let logoutPromise!: Promise<void>;
    await act(async () => {
      logoutPromise = ctxRef!.signOut();
    });

    // Oculta imediatamente A e não exibe aviso indevido
    expect(screen.getByTestId("user-id")).toHaveTextContent("guest");
    expect(screen.getByTestId("sessions")).toBeEmptyDOMElement();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    // Foco e evento online durante logout lento não reativam A
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      window.dispatchEvent(new Event("online"));
    });
    expect(screen.getByTestId("user-id")).toHaveTextContent("guest");

    // Conclui logout lento (500 -> fallback local) e faz login deliberado em B
    await act(async () => {
      holdLogout = false;
      resolveLogout(new Response(JSON.stringify({ message: "fail" }), { status: 500 }));
      await logoutPromise;
    });
    expect(screen.getByTestId("user-id")).toHaveTextContent("guest");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    await act(async () => {
      const loginRes = await ctxRef!.signIn(userB.email, "senha-sintetica-b");
      expect(loginRes.ok).toBe(true);
    });
    await waitFor(() => expect(screen.getByTestId("user-id")).toHaveTextContent(userB.id));
    await waitFor(() => expect(ctxRef?.accountConfirmed).toBe(true));
    await waitFor(() => expect(screen.getByTestId("sessions")).toHaveTextContent("sess-real-b"));
    expect(await ctxRef!.getAccessToken()).toBe(makeJwt(userB.id, userB.email));

    const syncCallsBefore = vi.mocked(syncWithCloud).mock.calls.length;
    await act(async () => {
      await ctxRef!.saveSession(makeSessionRecord("sess-real-b-post-logout"));
    });
    await waitFor(() =>
      expect(vi.mocked(syncWithCloud).mock.calls.length).toBeGreaterThan(syncCallsBefore)
    );
    const lastRealSync = vi.mocked(syncWithCloud).mock.calls.at(-1);
    expect(lastRealSync?.[0].scope).toBe(`user:${userB.id}`);
    expect(lastRealSync?.[2]).toBe(userB.id);
  });

  it("P2 negativo SDK real: resposta atrasada de erro de A (após troca para B ou saída manual) não gera aviso indevido nem derruba B", async () => {
    await createLocalStore(`user:${userA.id}`).upsertSession(makeSessionRecord("sess-neg-a"));
    await createLocalStore(`user:${userB.id}`).upsertSession(makeSessionRecord("sess-neg-b"));

    let resolveGetUserA!: (res: Response) => void;
    let holdGetUserA = true;
    let getUserACallStarted!: () => void;
    const getUserAStartedPromise = new Promise<void>((r) => {
      getUserACallStarted = r;
    });

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url =
        typeof input === "string"
          ? input
          : input instanceof Request
            ? input.url
            : String(input);

      if (url.includes("/api/health")) {
        return new Response(
          JSON.stringify({
            ok: true,
            features: { supabaseConfigured: true, aiConfigured: false, allowlistConfigured: true },
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      }
      if (url.includes("/auth/v1/token")) {
        const bodyText = typeof init?.body === "string" ? init.body : "";
        const target = bodyText.includes(userB.email) ? userB : userA;
        return new Response(
          JSON.stringify({
            access_token: makeJwt(target.id, target.email),
            token_type: "bearer",
            expires_in: 3600,
            expires_at: 9999999999,
            refresh_token: `rt-${target.id}`,
            user: target,
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      }
      if (url.includes("/auth/v1/user")) {
        const auth = new Headers(init?.headers).get("authorization") ?? "";
        if (auth.includes(makeJwt(userA.id, userA.email)) && holdGetUserA) {
          getUserACallStarted();
          return await new Promise<Response>((res) => {
            resolveGetUserA = res;
          });
        }
        return new Response(JSON.stringify(userB), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.includes("/auth/v1/logout")) {
        return new Response("", { status: 204 });
      }
      return new Response("{}", { status: 404 });
    });

    sdkState.client = createBrowserClient(SUPABASE_URL, SUPABASE_KEY, {
      isSingleton: false,
      auth: { storageKey: "sb-test-p2-neg-ab" },
    });

    await sdkState.client.auth.signInWithPassword({
      email: userA.email,
      password: "senha-sintetica",
    });

    let ctxRef: ReturnType<typeof useApp> | null = null;
    const viewA = render(
      <AppProvider>
        <Harness
          onContext={(c) => {
            ctxRef = c;
          }}
        />
      </AppProvider>
    );

    await getUserAStartedPromise;
    expect(screen.getByTestId("user-id")).toHaveTextContent(userA.id);

    // 1) Troca deliberada para B enquanto getUser de A ainda está em voo -> bad_jwt atrasado de A não afeta B
    holdGetUserA = false;
    await act(async () => {
      await ctxRef!.signIn(userB.email, "senha-sintetica-b");
    });
    await waitFor(() => expect(screen.getByTestId("user-id")).toHaveTextContent(userB.id));
    await waitFor(() => expect(ctxRef?.accountConfirmed).toBe(true));

    await act(async () => {
      resolveGetUserA(
        new Response(
          JSON.stringify({
            code: 401,
            error_code: "bad_jwt",
            msg: "Token expired",
          }),
          { status: 401, headers: { "content-type": "application/json" } }
        )
      );
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByTestId("user-id")).toHaveTextContent(userB.id);
    expect(screen.getByTestId("sessions")).toHaveTextContent("sess-neg-b");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    viewA.unmount();

    // 2) Com lock FIFO equivalente ao navegador, saída manual seguida de 403 session_not_found pendente não exibe aviso
    clearCookiesAndStorage();
    holdGetUserA = true;
    const getUserManualPromise = new Promise<void>((r) => {
      getUserACallStarted = r;
    });
    let lockTail = Promise.resolve();
    const browserLikeLock = async <R,>(_name: string, _timeout: number, fn: () => Promise<R>): Promise<R> => {
      const prev = lockTail;
      let release!: () => void;
      lockTail = new Promise<void>((r) => {
        release = r;
      });
      await prev;
      try {
        return await fn();
      } finally {
        release();
      }
    };
    sdkState.client = createBrowserClient(SUPABASE_URL, SUPABASE_KEY, {
      isSingleton: false,
      auth: { storageKey: "sb-test-p2-neg-manual", lock: browserLikeLock },
    });
    await sdkState.client.auth.signInWithPassword({
      email: userA.email,
      password: "senha-sintetica",
    });

    let ctxManual: ReturnType<typeof useApp> | null = null;
    render(
      <AppProvider>
        <Harness
          onContext={(c) => {
            ctxManual = c;
          }}
        />
      </AppProvider>
    );
    await getUserManualPromise;
    expect(screen.getByTestId("user-id")).toHaveTextContent(userA.id);

    let signOutPromise!: Promise<void>;
    await act(async () => {
      signOutPromise = ctxManual!.signOut();
    });
    expect(screen.getByTestId("user-id")).toHaveTextContent("guest");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    await act(async () => {
      resolveGetUserA(
        new Response(
          JSON.stringify({
            code: 403,
            error_code: "session_not_found",
            msg: "Session already terminated",
          }),
          { status: 403, headers: { "content-type": "application/json" } }
        )
      );
      await signOutPromise;
    });
    expect(screen.getByTestId("user-id")).toHaveTextContent("guest");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
