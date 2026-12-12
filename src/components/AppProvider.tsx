"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { getEffectiveCatalog, type EffectiveCatalog } from "@/content/catalog";
import { getDueReviewItems, makeReviewItemKey, rateReviewItem } from "@/domain/sm2";
import {
  calculateDailyStats,
  createBlockPlan,
  getLocalDateKey,
  hasSnapshotItems,
  sliceElapsedSecondsByLocalDay,
  type BlockRecommendation,
  type DailyStats,
} from "@/domain/study-engine";
import {
  DEFAULT_USER_SETTINGS,
  type BlockDuration,
  type CustomModuleRecord,
  type CustomTrackRecord,
  type Module,
  type QuestionAttempt,
  type ReviewItem,
  type ReviewRating,
  type SessionItemSnapshot,
  type SolvedQuestion,
  type StudySession,
  type StudyTimeSlice,
  type Subject,
  type SyncStatus,
  type UserSettings,
} from "@/domain/types";
import { createLocalStore, type LocalStore, type StoreScope } from "@/storage/local-store";
import { hasGuestPersonal, moveGuestPersonal } from "@/storage/device-store";
import { createBrowserSupabaseClient, getSupabaseConfig } from "@/sync/supabase-client";
import { createSupabaseSyncTransport, syncWithCloud } from "@/sync/sync-coordinator";

export interface AuthUserInfo {
  id: string;
  email: string | null;
}

export type AuthVerificationState =
  | "unconfigured"
  | "guest"
  | "local_unverified"
  | "confirmed";

interface PendingSignOutOp {
  id: string;
  userId: string | null;
  userEmail: string | null;
}

interface UnexpectedGuestSignOutMeta {
  guestEpoch: number;
  fromEpoch: number;
  fromUserId: string;
}

interface AppContextValue {
  ready: boolean;
  settings: UserSettings;
  catalog: EffectiveCatalog;
  sessions: StudySession[];
  timeSlices: StudyTimeSlice[];
  attempts: QuestionAttempt[];
  reviews: ReviewItem[];
  dueReviews: ReviewItem[];
  solvedQuestions: SolvedQuestion[];
  customTracks: CustomTrackRecord[];
  customModules: CustomModuleRecord[];
  dailyStats: DailyStats;
  inProgressSession: StudySession | null;
  recommendation: BlockRecommendation;
  recommendedSnapshot: SessionItemSnapshot;
  supabaseConfigured: boolean;
  aiAvailable: boolean;
  user: AuthUserInfo | null;
  guestMode: boolean;
  enterGuestMode: () => void;
  authState: AuthVerificationState;
  accountConfirmed: boolean;
  remoteAiAllowed: boolean;
  authNotice: string | null;
  syncStatus: SyncStatus;
  hasGuestData: boolean;
  updateSettings: (patch: Partial<UserSettings>) => Promise<void>;
  startRecommendedBlock: (opts?: { duration?: BlockDuration; subjectId?: string | null; moduleId?: string | null }) => Promise<StudySession | null>;
  saveSession: (session: StudySession) => Promise<void>;
  recordAttempt: (attempt: QuestionAttempt) => Promise<void>;
  rateReview: (item: ReviewItem | { itemType: ReviewItem["itemType"]; itemId: string; subjectId: string; moduleId: string | null; frontOverride?: string | null; backOverride?: string | null }, rating: ReviewRating) => Promise<void>;
  softDeleteReviewItem: (itemId: string) => Promise<void>;
  flushActiveSeconds: (sourceType: "block" | "review", sessionId: string | null, startIso: string, endIso: string, activeSeconds: number) => Promise<void>;
  saveSolvedQuestion: (solved: SolvedQuestion) => Promise<void>;
  saveSolvedAsFlashcard: (solved: SolvedQuestion, flashcard: { front: string; back: string }) => Promise<void>;
  softDeleteSolvedQuestion: (id: string) => Promise<void>;
  createCustomTrack: (input: { name: string; description: string; subjects: Subject[] }) => Promise<CustomTrackRecord>;
  softDeleteCustomTrack: (trackId: string) => Promise<void>;
  saveCustomModule: (mod: Module) => Promise<CustomModuleRecord>;
  softDeleteCustomModule: (moduleId: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;
  mergeGuestData: () => Promise<number>;
  getAccessToken: () => Promise<string | null>;
  scopeEpoch: number;
  scopeKey: string;
  scopeSignal: AbortSignal;
  isScopeActive: (epoch: number) => boolean;
}

const AppContext = createContext<AppContextValue | null>(null);

function makeUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function isNetworkOrRetryableAuthError(err: unknown): boolean {
  if (!err) return false;
  if (typeof err === "object") {
    const record = err as { name?: unknown; status?: unknown; code?: unknown; message?: unknown };
    const name = typeof record.name === "string" ? record.name : "";
    const status = typeof record.status === "number" ? record.status : null;
    const code = typeof record.code === "string" ? record.code.toLowerCase() : "";
    const message = typeof record.message === "string" ? record.message : "";

    if (
      name === "AuthSessionMissingError" ||
      status === 400 ||
      status === 401 ||
      status === 403 ||
      status === 404
    ) {
      return false;
    }
    if (
      /invalid_grant|invalid_jwt|bad_jwt|session_not_found|user_not_found|refresh_token/i.test(
        `${code} ${message}`
      )
    ) {
      return false;
    }
    if (name === "AuthRetryableFetchError" || name === "AbortError") {
      return true;
    }
    if (status !== null && (status === 0 || status >= 500)) {
      return true;
    }
    if (/fetch|network|offline|timeout|aborted|econn|enotfound|load failed/i.test(message)) {
      return true;
    }
    if (err instanceof TypeError) {
      return true;
    }
    if (status === null && typeof navigator !== "undefined" && navigator.onLine === false) {
      return true;
    }
  }
  return false;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const supabaseConfigured = Boolean(getSupabaseConfig());
  const [guestMode, setGuestMode] = useState(false);
  const enterGuestMode = useCallback(() => {
    try { sessionStorage.setItem("foco-bancario:guest-mode", "1"); } catch { /* Só nesta página. */ }
    setGuestMode(true);
  }, []);
  const leaveGuestMode = useCallback(() => {
    try { sessionStorage.removeItem("foco-bancario:guest-mode"); } catch { /* Armazenamento restrito. */ }
    setGuestMode(false);
  }, []);
  useEffect(() => {
    try {
      if (sessionStorage.getItem("foco-bancario:guest-mode") === "1") queueMicrotask(() => setGuestMode(true));
    } catch { /* Armazenamento restrito. */ }
  }, []);
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<AuthUserInfo | null>(null);
  const [authState, setAuthState] = useState<AuthVerificationState>(
    supabaseConfigured ? "guest" : "unconfigured"
  );
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [aiAvailable, setAiAvailable] = useState(false);
  const [hasGuestData, setHasGuestData] = useState(false);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_USER_SETTINGS);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [timeSlices, setTimeSlices] = useState<StudyTimeSlice[]>([]);
  const [attempts, setAttempts] = useState<QuestionAttempt[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [solvedQuestions, setSolvedQuestions] = useState<SolvedQuestion[]>([]);
  const [customTracks, setCustomTracks] = useState<CustomTrackRecord[]>([]);
  const [customModules, setCustomModules] = useState<CustomModuleRecord[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({
    state: "local",
    pendingCount: 0,
    lastSyncedAt: null,
    lastError: null,
  });

  const mountedRef = useRef(true);
  const storeRef = useRef<LocalStore>(createLocalStore("guest"));
  const scopeEpochRef = useRef(0);
  const [scopeEpoch, setScopeEpoch] = useState(0);
  const [scopeController, setScopeController] = useState<AbortController>(
    () => new AbortController()
  );
  const scopeAbortControllerRef = useRef<AbortController | null>(null);
  const invalidationNoticeRef = useRef<string | null>(null);
  const pendingSignOutRef = useRef<PendingSignOutOp | null>(null);
  const supersededSignOutOpsRef = useRef<Set<PendingSignOutOp>>(new Set());
  const inFlightDeliberateSignInRef = useRef<{ count: number; email: string | null }>({
    count: 0,
    email: null,
  });
  const unexpectedGuestTransitionRef = useRef<UnexpectedGuestSignOutMeta | null>(null);
  const initializedScopeRef = useRef<StoreScope | null>(null);
  const userRef = useRef<AuthUserInfo | null>(null);
  const authStateRef = useRef<AuthVerificationState>(
    supabaseConfigured ? "guest" : "unconfigured"
  );
  const confirmedUserRef = useRef<AuthUserInfo | null>(null);
  const inFlightVerifyRef = useRef<{
    epoch: number;
    userId: string | null;
    promise: Promise<AuthUserInfo | null>;
  } | null>(null);
  const inFlightSyncEpochRef = useRef<number | null>(null);
  const queuedSyncRef = useRef<{ user: AuthUserInfo; epoch: number } | null>(null);

  const resetScopeUiState = useCallback((nextAuth: AuthVerificationState) => {
    setSettings(DEFAULT_USER_SETTINGS);
    setSessions([]);
    setTimeSlices([]);
    setAttempts([]);
    setReviews([]);
    setSolvedQuestions([]);
    setCustomTracks([]);
    setCustomModules([]);
    setHasGuestData(false);
    setSyncStatus({
      state: nextAuth === "local_unverified" ? "offline" : "local",
      pendingCount: 0,
      lastSyncedAt: null,
      lastError: null,
    });
  }, []);

  const loadFromStore = useCallback(
    async (store: LocalStore, expectedEpoch?: number): Promise<boolean> => {
      const epoch = expectedEpoch ?? scopeEpochRef.current;
      const expectedScope = store.scope;
      const [s, sess, slices, att, rev, solved, tracks, mods, outbox] = await Promise.all([
        store.getSettings(),
        store.getSessions(),
        store.getTimeSlices(),
        store.getQuestionAttempts(),
        store.getReviewItems(),
        store.getSolvedQuestions(),
        store.getCustomTracks(),
        store.getCustomModules(),
        store.readOutbox(),
      ]);
      if (
        !mountedRef.current ||
        epoch !== scopeEpochRef.current ||
        storeRef.current.scope !== expectedScope
      ) {
        return false;
      }
      setSettings(s);
      setSessions(sess);
      setTimeSlices(slices);
      setAttempts(att);
      setReviews(rev);
      setSolvedQuestions(solved);
      setCustomTracks(tracks);
      setCustomModules(mods);
      const currentAuth = authStateRef.current;
      setSyncStatus((prev) => ({
        ...prev,
        pendingCount: outbox.length,
        state:
          currentAuth === "unconfigured" || currentAuth === "guest"
            ? "local"
            : currentAuth === "local_unverified"
              ? "offline"
              : prev.state === "syncing"
                ? "syncing"
                : outbox.length > 0
                  ? "pending"
                  : prev.lastSyncedAt
                    ? "synced"
                    : "local",
      }));
      return true;
    },
    []
  );

  // Keeps ref synced with current controller and aborts pending calls on switch or unmount
  useEffect(() => {
    scopeAbortControllerRef.current = scopeController;
    return () => {
      scopeController.abort();
    };
  }, [scopeController]);

  const isScopeActive = useCallback(
    (expectedEpoch: number) => mountedRef.current && scopeEpochRef.current === expectedEpoch,
    []
  );

  // Register PWA Service Worker safely
  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, []);

  // Apply light/dark theme to html element
  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.classList.toggle("dark", settings.theme === "dark");
  }, [settings.theme]);

  // Check server /api/health for AI capability (never leaks keys)
  useEffect(() => {
    fetch("/api/health", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.features && mountedRef.current) {
          setAiAvailable(Boolean(data.features.aiConfigured));
        }
      })
      .catch(() => undefined);
  }, []);

  const activateScope = useCallback(
    async (
      nextUser: AuthUserInfo | null,
      nextAuth: AuthVerificationState,
      opts?: {
        authNotice?: string | null;
        unexpectedGuestTransition?: { fromEpoch: number; fromUserId: string } | null;
      }
    ): Promise<number | null> => {
      const nextScope: StoreScope = nextUser ? (`user:${nextUser.id}` as const) : "guest";
      const epoch = ++scopeEpochRef.current;
      initializedScopeRef.current = nextScope;
      storeRef.current = createLocalStore(nextScope);
      userRef.current = nextUser;
      authStateRef.current = nextAuth;
      confirmedUserRef.current = nextAuth === "confirmed" ? nextUser : null;
      inFlightVerifyRef.current = null;
      queuedSyncRef.current = null;
      if (nextUser) {
        invalidationNoticeRef.current = null;
        unexpectedGuestTransitionRef.current = null;
      } else if (opts?.unexpectedGuestTransition) {
        unexpectedGuestTransitionRef.current = {
          guestEpoch: epoch,
          fromEpoch: opts.unexpectedGuestTransition.fromEpoch,
          fromUserId: opts.unexpectedGuestTransition.fromUserId,
        };
      } else {
        unexpectedGuestTransitionRef.current = null;
      }

      scopeAbortControllerRef.current?.abort();
      const nextController = new AbortController();
      scopeAbortControllerRef.current = nextController;
      setScopeEpoch(epoch);
      setScopeController(nextController);

      setUser(nextUser);
      setAuthState(nextAuth);
      setAuthNotice(opts?.authNotice ?? null);
      setReady(false);
      resetScopeUiState(nextAuth);

      const loaded = await loadFromStore(storeRef.current, epoch);
      if (!mountedRef.current || !loaded || epoch !== scopeEpochRef.current) {
        return null;
      }

      if (nextUser) {
        const guestHas = await createLocalStore("guest").hasAnyData() || await hasGuestPersonal();
        if (!mountedRef.current || epoch !== scopeEpochRef.current) {
          return null;
        }
        setHasGuestData(guestHas);
      } else {
        setHasGuestData(false);
      }

      setReady(true);
      return epoch;
    },
    [loadFromStore, resetScopeUiState]
  );

  const runSync = useCallback(
    async (activeUser: AuthUserInfo | null, expectedEpoch?: number) => {
      if (!activeUser) return;
      const epoch = expectedEpoch ?? scopeEpochRef.current;
      const expectedScope: StoreScope = `user:${activeUser.id}`;
      if (
        !mountedRef.current ||
        epoch !== scopeEpochRef.current ||
        authStateRef.current !== "confirmed" ||
        confirmedUserRef.current?.id !== activeUser.id ||
        storeRef.current.scope !== expectedScope
      ) {
        return;
      }
      const client = createBrowserSupabaseClient();
      if (!client) return;
      if (inFlightSyncEpochRef.current === epoch) {
        queuedSyncRef.current = { user: activeUser, epoch };
        return;
      }
      inFlightSyncEpochRef.current = epoch;
      try {
        const store = storeRef.current;
        if (store.scope !== expectedScope) return;
        setSyncStatus((prev) => ({ ...prev, state: "syncing", lastError: null }));
        const transport = createSupabaseSyncTransport(client);
        const result = await syncWithCloud(store, transport, activeUser.id);
        if (
          !mountedRef.current ||
          epoch !== scopeEpochRef.current ||
          storeRef.current.scope !== expectedScope
        ) {
          return;
        }
        await loadFromStore(store, epoch);
        const pending = (await store.readOutbox()).length;
        if (
          !mountedRef.current ||
          epoch !== scopeEpochRef.current ||
          storeRef.current.scope !== expectedScope
        ) {
          return;
        }
        if (result.ok) {
          setSyncStatus({
            state: pending > 0 ? "pending" : "synced",
            pendingCount: pending,
            lastSyncedAt: result.syncedAt,
            lastError: null,
          });
        } else {
          setSyncStatus((prev) => ({
            state: "error",
            pendingCount: pending,
            lastSyncedAt: prev.lastSyncedAt,
            lastError: result.error ?? "Falha ao sincronizar",
          }));
        }
      } finally {
        if (inFlightSyncEpochRef.current === epoch) {
          inFlightSyncEpochRef.current = null;
        }
        const queued = queuedSyncRef.current;
        if (queued && queued.epoch === scopeEpochRef.current && mountedRef.current) {
          queuedSyncRef.current = null;
          void runSync(queued.user, queued.epoch);
        } else if (queued && queued.epoch !== scopeEpochRef.current) {
          queuedSyncRef.current = null;
        }
      }
    },
    [loadFromStore]
  );

  const verifyRemoteIdentity = useCallback(
    async (
      expectedUser: AuthUserInfo | null,
      expectedEpoch: number
    ): Promise<AuthUserInfo | null> => {
      const expectedUserId = expectedUser?.id ?? null;
      const currentInFlight = inFlightVerifyRef.current;
      if (
        currentInFlight &&
        currentInFlight.epoch === expectedEpoch &&
        currentInFlight.userId === expectedUserId
      ) {
        return currentInFlight.promise;
      }

      const promise = (async (): Promise<AuthUserInfo | null> => {
        if (!mountedRef.current || expectedEpoch !== scopeEpochRef.current) {
          return null;
        }
        const client = createBrowserSupabaseClient();
        if (!client) return null;

        let verifiedUser: AuthUserInfo | null = null;
        let authError: unknown = null;

        try {
          const { data, error } = await client.auth.getUser();
          authError = error;
          if (data?.user) {
            verifiedUser = { id: data.user.id, email: data.user.email ?? null };
          }
        } catch (err) {
          authError = err;
        }

        if (!mountedRef.current) {
          return null;
        }
        if (expectedEpoch !== scopeEpochRef.current) {
          // No @supabase/ssr real, error_code=session_not_found (401/403) faz getUser() chamar
          // _removeSession() e emitir SIGNED_OUT antes de resolver a promessa.
          const unexpected = unexpectedGuestTransitionRef.current;
          if (
            expectedUser &&
            !verifiedUser &&
            !isNetworkOrRetryableAuthError(authError) &&
            !pendingSignOutRef.current &&
            userRef.current === null &&
            initializedScopeRef.current === "guest" &&
            unexpected &&
            unexpected.guestEpoch === scopeEpochRef.current &&
            unexpected.fromEpoch === expectedEpoch &&
            unexpected.fromUserId === expectedUser.id
          ) {
            const invalidationNotice =
              "Sua sessão foi encerrada ou invalidada. Entre novamente para acessar sua conta.";
            invalidationNoticeRef.current = invalidationNotice;
            unexpectedGuestTransitionRef.current = null;
            setAuthNotice(invalidationNotice);
          }
          return null;
        }

        if (verifiedUser) {
          if (expectedUser && verifiedUser.id === expectedUser.id) {
            confirmedUserRef.current = verifiedUser;
            userRef.current = verifiedUser;
            authStateRef.current = "confirmed";
            setUser(verifiedUser);
            setAuthState("confirmed");
            setAuthNotice(null);
            const guestHas = await createLocalStore("guest").hasAnyData() || await hasGuestPersonal();
            if (!mountedRef.current || expectedEpoch !== scopeEpochRef.current) {
              return null;
            }
            setHasGuestData(guestHas);
            const outboxLen = (await storeRef.current.readOutbox()).length;
            if (!mountedRef.current || expectedEpoch !== scopeEpochRef.current) {
              return null;
            }
            setSyncStatus((prev) => ({
              ...prev,
              pendingCount: outboxLen,
              state:
                prev.state === "syncing"
                  ? "syncing"
                  : outboxLen > 0
                    ? "pending"
                    : prev.lastSyncedAt
                      ? "synced"
                      : "local",
              lastError: null,
            }));
            return verifiedUser;
          }

          await activateScope(verifiedUser, "confirmed", { authNotice: null });
          return verifiedUser;
        }

        const retryable = isNetworkOrRetryableAuthError(authError);
        if (retryable) {
          if (expectedUser) {
            setAuthNotice(
              "Modo offline: progresso local da conta disponível. IA, mesclagem e sincronização aguardam confirmação online."
            );
            setSyncStatus((prev) => ({
              ...prev,
              state: "offline",
              lastError: null,
            }));
          }
          return null;
        }

        // Invalidação confirmada pelo servidor (401/403/sessão ausente): oculta conta e usa convidado sem copiar dados.
        if (expectedUser) {
          const invalidationNotice =
            "Sua sessão foi encerrada ou invalidada. Entre novamente para acessar sua conta.";
          invalidationNoticeRef.current = invalidationNotice;
          try {
            await client.auth.signOut({ scope: "local" });
          } catch {
            // Ignora falha ao limpar armazenamento local em mocks mínimos
          }
          if (!mountedRef.current) {
            return null;
          }
          if (userRef.current && userRef.current.id !== expectedUser.id) {
            return null;
          }
          if (
            userRef.current === null &&
            initializedScopeRef.current === "guest" &&
            invalidationNoticeRef.current === invalidationNotice
          ) {
            setAuthNotice(invalidationNotice);
            return null;
          }
          if (expectedEpoch !== scopeEpochRef.current) {
            return null;
          }
          await activateScope(null, "guest", {
            authNotice: invalidationNotice,
          });
        }
        return null;
      })();

      inFlightVerifyRef.current = { epoch: expectedEpoch, userId: expectedUserId, promise };
      try {
        return await promise;
      } finally {
        if (inFlightVerifyRef.current?.promise === promise) {
          inFlightVerifyRef.current = null;
        }
      }
    },
    [activateScope]
  );

  // Boot auth & scoped local store
  useEffect(() => {
    mountedRef.current = true;
    let effectActive = true;
    const bootClient = createBrowserSupabaseClient();

    if (!bootClient) {
      const epoch = ++scopeEpochRef.current;
      initializedScopeRef.current = "guest";
      storeRef.current = createLocalStore("guest");
      userRef.current = null;
      confirmedUserRef.current = null;
      authStateRef.current = "unconfigured";
      void (async () => {
        const loaded = await loadFromStore(storeRef.current, epoch);
        if (effectActive && mountedRef.current && loaded && epoch === scopeEpochRef.current) {
          if (scopeAbortControllerRef.current?.signal.aborted) {
            const nextController = new AbortController();
            scopeAbortControllerRef.current = nextController;
            setScopeController(nextController);
          }
          setScopeEpoch(epoch);
          setUser(null);
          setAuthState("unconfigured");
          setAuthNotice(null);
          setReady(true);
        }
      })();
      return () => {
        effectActive = false;
        mountedRef.current = false;
      };
    }

    const initEpochAtStart = scopeEpochRef.current;

    const init = async () => {
      let localSessionUser: AuthUserInfo | null = null;
      let sessionError: unknown = null;
      try {
        const { data, error } = await bootClient.auth.getSession();
        sessionError = error;
        if (data?.session?.user) {
          localSessionUser = {
            id: data.session.user.id,
            email: data.session.user.email ?? null,
          };
        }
      } catch (err) {
        sessionError = err;
      }

      if (!effectActive || !mountedRef.current || scopeEpochRef.current !== initEpochAtStart) {
        return;
      }

      if (localSessionUser) {
        const activeEpoch = await activateScope(localSessionUser, "local_unverified");
        if (!activeEpoch || !effectActive || !mountedRef.current || activeEpoch !== scopeEpochRef.current) {
          return;
        }
        const confirmed = await verifyRemoteIdentity(localSessionUser, activeEpoch);
        if (confirmed && effectActive && mountedRef.current && activeEpoch === scopeEpochRef.current) {
          void runSync(confirmed, activeEpoch);
        }
        return;
      }

      const expiredOffline = Boolean(sessionError && isNetworkOrRetryableAuthError(sessionError));
      const notice = expiredOffline
        ? "Sua sessão expirou e não pôde ser revalidada offline. O progresso salvo na conta permanece preservado neste aparelho; conecte-se e entre novamente para acessá-lo."
        : null;

      const guestEpoch = await activateScope(null, "guest", { authNotice: notice });
      if (!guestEpoch || !effectActive || !mountedRef.current || guestEpoch !== scopeEpochRef.current) {
        return;
      }

      if (!sessionError) {
        const confirmed = await verifyRemoteIdentity(null, guestEpoch);
        if (confirmed && effectActive && mountedRef.current) {
          void runSync(confirmed, scopeEpochRef.current);
        }
      }
    };

    void init();

    const subscription = bootClient.auth.onAuthStateChange(async (event, session) => {
      if (!effectActive || !mountedRef.current) return;
      const nextUser = session?.user
        ? { id: session.user.id, email: session.user.email ?? null }
        : null;

      if (event === "INITIAL_SESSION") {
        if (initializedScopeRef.current !== null) {
          if (!nextUser && userRef.current === null) return;
          if (nextUser && userRef.current?.id === nextUser.id) return;
        }
      }

      if (event === "SIGNED_OUT" || !nextUser) {
        // Ignora SIGNED_OUT tardio de um signOut antigo substituído por login deliberado
        if (
          event === "SIGNED_OUT" &&
          supersededSignOutOpsRef.current.size > 0 &&
          !pendingSignOutRef.current &&
          userRef.current !== null &&
          !invalidationNoticeRef.current
        ) {
          return;
        }
        confirmedUserRef.current = null;
        const preservedNotice = invalidationNoticeRef.current;
        if (userRef.current === null && initializedScopeRef.current === "guest") {
          if (preservedNotice) {
            setAuthNotice(preservedNotice);
          }
          return;
        }
        const prevEpoch = scopeEpochRef.current;
        const prevUser = userRef.current;
        const unexpectedGuestTransition =
          event === "SIGNED_OUT" &&
          prevUser !== null &&
          !pendingSignOutRef.current &&
          !preservedNotice
            ? { fromEpoch: prevEpoch, fromUserId: prevUser.id }
            : null;
        await activateScope(null, "guest", {
          authNotice: preservedNotice ?? null,
          unexpectedGuestTransition,
        });
        return;
      }

      const activePendingOut = pendingSignOutRef.current;
      if (activePendingOut) {
        const deliberateIn = inFlightDeliberateSignInRef.current;
        const allowedDeliberateSignIn =
          deliberateIn.count > 0 &&
          event === "SIGNED_IN" &&
          (!activePendingOut.userId ||
            nextUser.id !== activePendingOut.userId ||
            !deliberateIn.email ||
            deliberateIn.email === activePendingOut.userEmail);
        if (!allowedDeliberateSignIn) {
          return;
        }
        supersededSignOutOpsRef.current.add(activePendingOut);
        pendingSignOutRef.current = null;
      }

      if (
        userRef.current?.id === nextUser.id &&
        initializedScopeRef.current === `user:${nextUser.id}`
      ) {
        const epoch = scopeEpochRef.current;
        const confirmed = await verifyRemoteIdentity(nextUser, epoch);
        if (confirmed && effectActive && mountedRef.current && epoch === scopeEpochRef.current) {
          void runSync(confirmed, epoch);
        }
        return;
      }

      const newEpoch = await activateScope(nextUser, "local_unverified");
      if (!newEpoch || !effectActive || !mountedRef.current || newEpoch !== scopeEpochRef.current) {
        return;
      }
      const confirmed = await verifyRemoteIdentity(nextUser, newEpoch);
      if (confirmed && effectActive && mountedRef.current && newEpoch === scopeEpochRef.current) {
        void runSync(confirmed, newEpoch);
      }
    });

    return () => {
      effectActive = false;
      mountedRef.current = false;
      subscription?.data.subscription.unsubscribe();
    };
  }, [activateScope, loadFromStore, runSync, verifyRemoteIdentity]);

  const reconcileOnlineAndSync = useCallback(async () => {
    const client = createBrowserSupabaseClient();
    if (!client) return;
    if (pendingSignOutRef.current || inFlightDeliberateSignInRef.current.count > 0) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return;

    const epoch = scopeEpochRef.current;
    const activeUser = userRef.current;

    if (!activeUser) {
      // Se havia sessão expirada offline preservada pelo SDK, tenta recuperar ao reconectar
      try {
        const { data } = await client.auth.getSession();
        if (
          !mountedRef.current ||
          epoch !== scopeEpochRef.current ||
          pendingSignOutRef.current ||
          inFlightDeliberateSignInRef.current.count > 0
        ) {
          return;
        }
        if (data?.session?.user) {
          const recoveredUser = {
            id: data.session.user.id,
            email: data.session.user.email ?? null,
          };
          const newEpoch = await activateScope(recoveredUser, "local_unverified");
          if (newEpoch && mountedRef.current && newEpoch === scopeEpochRef.current) {
            const confirmed = await verifyRemoteIdentity(recoveredUser, newEpoch);
            if (confirmed && mountedRef.current && newEpoch === scopeEpochRef.current) {
              await runSync(confirmed, newEpoch);
            }
          }
        }
      } catch {
        // Permanece em modo convidado se não recuperar sessão
      }
      return;
    }

    const confirmed = await verifyRemoteIdentity(activeUser, epoch);
    if (confirmed && mountedRef.current && epoch === scopeEpochRef.current) {
      await runSync(confirmed, epoch);
    }
  }, [activateScope, runSync, verifyRemoteIdentity]);

  // Auto-sync when coming back online or refocusing window (always confirming active account first)
  useEffect(() => {
    if (!supabaseConfigured) return;
    const trigger = () => {
      if (typeof navigator === "undefined" || navigator.onLine) {
        void reconcileOnlineAndSync();
      }
    };
    window.addEventListener("online", trigger);
    window.addEventListener("focus", trigger);
    return () => {
      window.removeEventListener("online", trigger);
      window.removeEventListener("focus", trigger);
    };
  }, [reconcileOnlineAndSync, supabaseConfigured]);

  const catalog = useMemo(
    () => getEffectiveCatalog(customTracks, customModules),
    [customTracks, customModules]
  );

  const activeTrack = useMemo(
    () => catalog.tracks.find((t) => t.id === settings.activeTrackId) ?? catalog.tracks[0],
    [catalog.tracks, settings.activeTrackId]
  );

  const dailyStats = useMemo(
    () => calculateDailyStats(timeSlices, sessions, settings, getLocalDateKey()),
    [timeSlices, sessions, settings]
  );

  const dueReviews = useMemo(
    () => getDueReviewItems(reviews, new Date().toISOString()),
    [reviews]
  );

  const inProgressSession = useMemo(() => {
    const activeOnes = sessions
      .filter((s) => s.status === "in_progress")
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
    return activeOnes[0] ?? null;
  }, [sessions]);

  const nextBlockPlan = useMemo(
    () => ({
      ...createBlockPlan({
        track: activeTrack,
        modules: catalog.modules,
        sessions,
        attempts,
        reviews,
        nowIso: new Date().toISOString(),
        duration: settings.blockDurationMinutes,
      }),
      duration: settings.blockDurationMinutes,
    }),
    [activeTrack, catalog.modules, sessions, attempts, reviews, settings.blockDurationMinutes]
  );
  const recommendation = nextBlockPlan.recommendation;
  const recommendedSnapshot = nextBlockPlan.snapshot;

  const afterMutate = useCallback(
    async (
      targetStore: LocalStore = storeRef.current,
      capturedEpoch: number = scopeEpochRef.current
    ) => {
      if (!mountedRef.current || capturedEpoch !== scopeEpochRef.current) return;
      await loadFromStore(targetStore, capturedEpoch);
      if (
        capturedEpoch === scopeEpochRef.current &&
        authStateRef.current === "confirmed" &&
        confirmedUserRef.current &&
        storeRef.current.scope === `user:${confirmedUserRef.current.id}` &&
        typeof navigator !== "undefined" &&
        navigator.onLine
      ) {
        void runSync(confirmedUserRef.current, capturedEpoch);
      }
    },
    [loadFromStore, runSync]
  );

  const updateSettings = useCallback(
    async (patch: Partial<UserSettings>) => {
      if (!mountedRef.current || scopeEpoch !== scopeEpochRef.current) return;
      const targetStore = storeRef.current;
      const epoch = scopeEpoch;
      const next: UserSettings = {
        ...settings,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      setSettings(next);
      await targetStore.saveSettings(next);
      await afterMutate(targetStore, epoch);
    },
    [afterMutate, scopeEpoch, settings]
  );

  const startRecommendedBlock = useCallback(
    async (opts?: { duration?: BlockDuration; subjectId?: string | null; moduleId?: string | null }) => {
      if (!mountedRef.current || scopeEpoch !== scopeEpochRef.current) return null;
      const duration = opts?.duration ?? settings.blockDurationMinutes;
      const nowIso = new Date().toISOString();
      const usesDisplayedRecommendation = !opts?.subjectId && !opts?.moduleId;
      // Preserve the displayed recommendation across click-time review expirations on the same day,
      // while applying explicit duration overrides (such as the 15-min shortcut) without shifting subject/mode.
      const { recommendation: rec, snapshot } = usesDisplayedRecommendation
        ? duration === nextBlockPlan.duration
          ? nextBlockPlan
          : createBlockPlan({
              track: activeTrack,
              modules: catalog.modules,
              sessions,
              attempts,
              reviews,
              nowIso,
              duration,
              recommendationOverride: nextBlockPlan.recommendation,
            })
        : createBlockPlan({
            track: activeTrack,
            modules: catalog.modules,
            sessions,
            attempts,
            reviews,
            nowIso,
            duration,
            preferredSubjectId: opts?.subjectId ?? null,
            moduleId: opts?.moduleId ?? null,
          });
      if (!hasSnapshotItems(snapshot)) return null;
      const initialStage =
        snapshot.theoryCardIds.length > 0
          ? "theory"
          : snapshot.questionIds.length > 0
            ? "questions"
            : "flashcards";

      const newSession: StudySession = {
        id: makeUuid(),
        sessionType: rec.sessionType,
        trackId: rec.trackId,
        subjectId: rec.subjectId,
        moduleId: rec.moduleId,
        status: "in_progress",
        targetMinutes: duration,
        activeSeconds: 0,
        currentStage: initialStage,
        stageIndex: 0,
        itemSnapshot: snapshot,
        startedAt: nowIso,
        completedAt: null,
        updatedAt: nowIso,
      };

      const targetStore = storeRef.current;
      const epoch = scopeEpoch;
      await targetStore.upsertSession(newSession);
      await afterMutate(targetStore, epoch);
      return newSession;
    },
    [activeTrack, afterMutate, attempts, catalog.modules, nextBlockPlan, reviews, scopeEpoch, sessions, settings.blockDurationMinutes]
  );

  const saveSession = useCallback(
    async (session: StudySession) => {
      if (!mountedRef.current || scopeEpoch !== scopeEpochRef.current) return;
      const targetStore = storeRef.current;
      const epoch = scopeEpoch;
      await targetStore.upsertSession(session);
      await afterMutate(targetStore, epoch);
    },
    [afterMutate, scopeEpoch]
  );

  const recordAttempt = useCallback(
    async (attempt: QuestionAttempt) => {
      if (!mountedRef.current || scopeEpoch !== scopeEpochRef.current) return;
      const targetStore = storeRef.current;
      const epoch = scopeEpoch;
      const inserted = await targetStore.appendQuestionAttempt(attempt);
      if (epoch !== scopeEpochRef.current) return;
      if (!inserted) {
        await loadFromStore(targetStore, epoch);
        return;
      }
      if (!attempt.isCorrect) {
        const key = makeReviewItemKey("question", attempt.questionId);
        const existing = reviews.find((r) => r.id === key) ?? null;
        const mod = catalog.modules.find((m) => m.id === attempt.moduleId);
        const q = mod?.questions.find((item) => item.id === attempt.questionId);
        if (mod && q) {
          const updated = rateReviewItem(
            existing,
            {
              itemType: "question",
              itemId: q.id,
              subjectId: mod.subjectId,
              moduleId: mod.id,
              frontOverride: q.statement,
              backOverride: `${q.options[q.correctIndex]} — ${q.explanation}`,
            },
            "again",
            attempt.answeredAt
          );
          await targetStore.upsertReviewItem(updated);
        }
      }
      await afterMutate(targetStore, epoch);
    },
    [afterMutate, catalog.modules, loadFromStore, reviews, scopeEpoch]
  );

  const rateReview = useCallback(
    async (
      item:
        | ReviewItem
        | {
            itemType: ReviewItem["itemType"];
            itemId: string;
            subjectId: string;
            moduleId: string | null;
            frontOverride?: string | null;
            backOverride?: string | null;
          },
      rating: ReviewRating
    ) => {
      if (!mountedRef.current || scopeEpoch !== scopeEpochRef.current) return;
      const targetStore = storeRef.current;
      const epoch = scopeEpoch;
      const key = makeReviewItemKey(item.itemType, item.itemId);
      const existing = reviews.find((r) => r.id === key) ?? null;
      const updated = rateReviewItem(existing, item, rating, new Date().toISOString());
      await targetStore.upsertReviewItem(updated);
      await afterMutate(targetStore, epoch);
    },
    [afterMutate, reviews, scopeEpoch]
  );

  const softDeleteReviewItem = useCallback(
    async (itemId: string) => {
      if (!mountedRef.current || scopeEpoch !== scopeEpochRef.current) return;
      const targetStore = storeRef.current;
      const epoch = scopeEpoch;
      const existing = reviews.find((r) => r.id === itemId);
      if (!existing) return;
      const nowIso = new Date().toISOString();
      await targetStore.upsertReviewItem({
        ...existing,
        updatedAt: nowIso,
        deletedAt: nowIso,
      });
      await afterMutate(targetStore, epoch);
    },
    [afterMutate, reviews, scopeEpoch]
  );

  const flushActiveSeconds = useCallback(
    async (
      sourceType: "block" | "review",
      sessionId: string | null,
      startIso: string,
      endIso: string,
      activeSeconds: number
    ) => {
      if (activeSeconds <= 0) return;
      if (!mountedRef.current || scopeEpoch !== scopeEpochRef.current) return;
      const targetStore = storeRef.current;
      const epoch = scopeEpoch;
      const split = sliceElapsedSecondsByLocalDay(startIso, endIso, activeSeconds);
      for (const part of split) {
        if (epoch !== scopeEpochRef.current) return;
        await targetStore.appendTimeSlice({
          id: makeUuid(),
          sourceType,
          sessionId,
          studyDate: part.studyDate,
          activeSeconds: part.activeSeconds,
          createdAt: endIso,
        });
      }
      await afterMutate(targetStore, epoch);
    },
    [afterMutate, scopeEpoch]
  );

  const saveSolvedQuestion = useCallback(
    async (solved: SolvedQuestion) => {
      if (!mountedRef.current || scopeEpoch !== scopeEpochRef.current) return;
      const targetStore = storeRef.current;
      const epoch = scopeEpoch;
      await targetStore.upsertSolvedQuestion(solved);
      await afterMutate(targetStore, epoch);
    },
    [afterMutate, scopeEpoch]
  );

  const saveSolvedAsFlashcard = useCallback(
    async (solved: SolvedQuestion, flashcard: { front: string; back: string }) => {
      if (!mountedRef.current || scopeEpoch !== scopeEpochRef.current) return;
      const targetStore = storeRef.current;
      const epoch = scopeEpoch;
      const nowIso = new Date().toISOString();
      const review: ReviewItem = {
        id: makeReviewItemKey("solved_question", solved.id),
        itemType: "solved_question",
        itemId: solved.id,
        subjectId: solved.subjectId,
        moduleId: null,
        frontOverride: flashcard.front,
        backOverride: flashcard.back,
        repetitions: 0,
        intervalDays: 1,
        easeFactor: 2.5,
        dueAt: nowIso,
        lastRating: "again",
        updatedAt: nowIso,
        deletedAt: null,
      };
      await targetStore.upsertReviewItem(review);
      if (epoch !== scopeEpochRef.current) return;
      await targetStore.upsertSolvedQuestion({
        ...solved,
        savedAsFlashcard: true,
        updatedAt: nowIso,
      });
      await afterMutate(targetStore, epoch);
    },
    [afterMutate, scopeEpoch]
  );

  const softDeleteSolvedQuestion = useCallback(
    async (id: string) => {
      if (!mountedRef.current || scopeEpoch !== scopeEpochRef.current) return;
      const targetStore = storeRef.current;
      const epoch = scopeEpoch;
      const existing = solvedQuestions.find((s) => s.id === id);
      if (!existing) return;
      const nowIso = new Date().toISOString();
      await targetStore.upsertSolvedQuestion({
        ...existing,
        updatedAt: nowIso,
        deletedAt: nowIso,
      });
      await afterMutate(targetStore, epoch);
    },
    [afterMutate, scopeEpoch, solvedQuestions]
  );

  const createCustomTrack = useCallback(
    async (input: { name: string; description: string; subjects: Subject[] }) => {
      const nowIso = new Date().toISOString();
      const record: CustomTrackRecord = {
        id: `track-${makeUuid().slice(0, 8)}`,
        name: input.name.trim(),
        description: input.description.trim(),
        subjects: input.subjects,
        createdAt: nowIso,
        updatedAt: nowIso,
        deletedAt: null,
      };
      if (!mountedRef.current || scopeEpoch !== scopeEpochRef.current) {
        return record;
      }
      const targetStore = storeRef.current;
      const epoch = scopeEpoch;
      await targetStore.upsertCustomTrack(record);
      await afterMutate(targetStore, epoch);
      return record;
    },
    [afterMutate, scopeEpoch]
  );

  const softDeleteCustomTrack = useCallback(
    async (trackId: string) => {
      if (!mountedRef.current || scopeEpoch !== scopeEpochRef.current) return;
      const targetStore = storeRef.current;
      const epoch = scopeEpoch;
      const existing = customTracks.find((t) => t.id === trackId);
      if (!existing) return;
      const nowIso = new Date().toISOString();
      await targetStore.upsertCustomTrack({
        ...existing,
        updatedAt: nowIso,
        deletedAt: nowIso,
      });
      if (epoch === scopeEpochRef.current && settings.activeTrackId === trackId) {
        await targetStore.saveSettings({
          ...settings,
          activeTrackId: "bancario-comercial",
          updatedAt: nowIso,
        });
      }
      await afterMutate(targetStore, epoch);
    },
    [afterMutate, customTracks, scopeEpoch, settings]
  );

  const saveCustomModule = useCallback(
    async (mod: Module) => {
      const nowIso = new Date().toISOString();
      const record: CustomModuleRecord = {
        id: mod.id,
        trackId: mod.trackId,
        subjectId: mod.subjectId,
        title: mod.title,
        source: mod.source === "manual" ? "manual" : "ai_generated",
        content: mod,
        createdAt: nowIso,
        updatedAt: nowIso,
        deletedAt: null,
      };
      if (!mountedRef.current || scopeEpoch !== scopeEpochRef.current) {
        return record;
      }
      const targetStore = storeRef.current;
      const epoch = scopeEpoch;
      await targetStore.upsertCustomModule(record);
      await afterMutate(targetStore, epoch);
      return record;
    },
    [afterMutate, scopeEpoch]
  );

  const softDeleteCustomModule = useCallback(
    async (moduleId: string) => {
      if (!mountedRef.current || scopeEpoch !== scopeEpochRef.current) return;
      const targetStore = storeRef.current;
      const epoch = scopeEpoch;
      const existing = customModules.find((m) => m.id === moduleId);
      if (!existing) return;
      const nowIso = new Date().toISOString();
      await targetStore.upsertCustomModule({
        ...existing,
        updatedAt: nowIso,
        deletedAt: nowIso,
      });
      await afterMutate(targetStore, epoch);
    },
    [afterMutate, customModules, scopeEpoch]
  );

  const signIn = useCallback(async (email: string, password: string) => {
    const client = createBrowserSupabaseClient();
    if (!client) {
      return { ok: false, error: "Supabase ainda não configurado neste ambiente." };
    }
    invalidationNoticeRef.current = null;
    unexpectedGuestTransitionRef.current = null;
    inFlightDeliberateSignInRef.current.count += 1;
    inFlightDeliberateSignInRef.current.email = email.trim().toLowerCase() || null;
    try {
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (error) {
        return { ok: false, error: "E-mail ou senha inválidos." };
      }
      if (pendingSignOutRef.current) {
        supersededSignOutOpsRef.current.add(pendingSignOutRef.current);
        pendingSignOutRef.current = null;
      }
      leaveGuestMode();
      return { ok: true };
    } finally {
      inFlightDeliberateSignInRef.current.count = Math.max(
        0,
        inFlightDeliberateSignInRef.current.count - 1
      );
      if (inFlightDeliberateSignInRef.current.count === 0) {
        inFlightDeliberateSignInRef.current.email = null;
      }
    }
  }, [leaveGuestMode]);

  const signOut = useCallback(async () => {
    leaveGuestMode();
    const client = createBrowserSupabaseClient();
    invalidationNoticeRef.current = null;
    const signOutOp: PendingSignOutOp = {
      id: makeUuid(),
      userId: userRef.current?.id ?? null,
      userEmail: userRef.current?.email?.trim().toLowerCase() ?? null,
    };
    pendingSignOutRef.current = signOutOp;
    // Oculta imediatamente dados da conta, invalida tokens e aborta chamadas em curso
    await activateScope(null, "guest", { authNotice: null });
    try {
      if (client) {
        let signOutErr: unknown = null;
        try {
          const res = await client.auth.signOut();
          signOutErr = res?.error ?? null;
        } catch (err) {
          signOutErr = err;
        }
        const superseded =
          supersededSignOutOpsRef.current.has(signOutOp) ||
          pendingSignOutRef.current !== signOutOp;
        if (signOutErr && !superseded) {
          try {
            await client.auth.signOut({ scope: "local" });
          } catch {
            // Segue para convidado mesmo sem rede
          }
        }
      }
    } finally {
      if (pendingSignOutRef.current === signOutOp) {
        pendingSignOutRef.current = null;
      }
      if (supersededSignOutOpsRef.current.has(signOutOp)) {
        await Promise.resolve();
        await Promise.resolve();
        supersededSignOutOpsRef.current.delete(signOutOp);
      }
    }
  }, [activateScope, leaveGuestMode]);

  const syncNow = useCallback(async () => {
    await reconcileOnlineAndSync();
  }, [reconcileOnlineAndSync]);

  const mergeGuestData = useCallback(async () => {
    const epoch = scopeEpochRef.current;
    const currentUser = userRef.current;
    if (!currentUser) return 0;

    let confirmed = authStateRef.current === "confirmed" ? confirmedUserRef.current : null;
    if (!confirmed || confirmed.id !== currentUser.id) {
      confirmed = await verifyRemoteIdentity(currentUser, epoch);
    }
    if (
      !mountedRef.current ||
      epoch !== scopeEpochRef.current ||
      !confirmed ||
      confirmed.id !== currentUser.id ||
      authStateRef.current !== "confirmed" ||
      storeRef.current.scope !== `user:${confirmed.id}`
    ) {
      return 0;
    }

    const guestStore = createLocalStore("guest");
    const personal = await moveGuestPersonal(confirmed.id);
    if (!mountedRef.current || epoch !== scopeEpochRef.current) return 0;
    const count = personal + await guestStore.mergeGuestIntoUser(confirmed.id);
    if (!mountedRef.current || epoch !== scopeEpochRef.current) {
      return 0;
    }
    await guestStore.clearScope();
    if (!mountedRef.current || epoch !== scopeEpochRef.current) {
      return 0;
    }
    setHasGuestData(false);
    await loadFromStore(storeRef.current, epoch);
    await runSync(confirmed, epoch);
    return count;
  }, [loadFromStore, runSync, verifyRemoteIdentity]);

  const getAccessToken = useCallback(async () => {
    const client = createBrowserSupabaseClient();
    if (!client) return null;
    // Sessão local apenas informativa nunca libera token para chamadas remotas.
    if (
      !mountedRef.current ||
      scopeEpoch !== scopeEpochRef.current ||
      authStateRef.current !== "confirmed" ||
      !confirmedUserRef.current
    ) {
      return null;
    }
    const expectedId = confirmedUserRef.current.id;
    const { data } = await client.auth.getSession();
    if (
      !mountedRef.current ||
      scopeEpoch !== scopeEpochRef.current ||
      authStateRef.current !== "confirmed" ||
      data.session?.user?.id !== expectedId
    ) {
      return null;
    }
    return data.session?.access_token ?? null;
  }, [scopeEpoch]);

  const accountConfirmed = authState === "confirmed";
  const remoteAiAllowed = authState === "unconfigured" || authState === "confirmed";
  const scopeKey = `${scopeEpoch}:${user?.id ?? "guest"}`;
  const scopeSignal = scopeController.signal;

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      settings,
      catalog,
      sessions,
      timeSlices,
      attempts,
      reviews,
      dueReviews,
      solvedQuestions: solvedQuestions.filter((s) => !s.deletedAt),
      customTracks,
      customModules,
      dailyStats,
      inProgressSession,
      recommendation,
      recommendedSnapshot,
      supabaseConfigured,
      aiAvailable,
      user,
      authState,
      guestMode,
      enterGuestMode,
      accountConfirmed,
      remoteAiAllowed,
      authNotice,
      syncStatus,
      hasGuestData,
      updateSettings,
      startRecommendedBlock,
      saveSession,
      recordAttempt,
      rateReview,
      softDeleteReviewItem,
      flushActiveSeconds,
      saveSolvedQuestion,
      saveSolvedAsFlashcard,
      softDeleteSolvedQuestion,
      createCustomTrack,
      softDeleteCustomTrack,
      saveCustomModule,
      softDeleteCustomModule,
      signIn,
      signOut,
      syncNow,
      mergeGuestData,
      getAccessToken,
      scopeEpoch,
      scopeKey,
      scopeSignal,
      isScopeActive,
    }),
    [
      ready,
      settings,
      catalog,
      sessions,
      timeSlices,
      attempts,
      reviews,
      dueReviews,
      solvedQuestions,
      customTracks,
      customModules,
      dailyStats,
      inProgressSession,
      recommendation,
      recommendedSnapshot,
      supabaseConfigured,
      aiAvailable,
      user,
      authState,
      guestMode,
      enterGuestMode,
      accountConfirmed,
      remoteAiAllowed,
      authNotice,
      syncStatus,
      hasGuestData,
      updateSettings,
      startRecommendedBlock,
      saveSession,
      recordAttempt,
      rateReview,
      softDeleteReviewItem,
      flushActiveSeconds,
      saveSolvedQuestion,
      saveSolvedAsFlashcard,
      softDeleteSolvedQuestion,
      createCustomTrack,
      softDeleteCustomTrack,
      saveCustomModule,
      softDeleteCustomModule,
      signIn,
      signOut,
      syncNow,
      mergeGuestData,
      getAccessToken,
      scopeEpoch,
      scopeKey,
      scopeSignal,
      isScopeActive,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp deve ser usado dentro de AppProvider");
  }
  return ctx;
}
