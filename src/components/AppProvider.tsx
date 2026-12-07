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
  buildSessionSnapshot,
  calculateDailyStats,
  getLocalDateKey,
  pickNextRecommendation,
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
  type SolvedQuestion,
  type StudySession,
  type StudyTimeSlice,
  type Subject,
  type SyncStatus,
  type UserSettings,
} from "@/domain/types";
import { createLocalStore, type LocalStore } from "@/storage/local-store";
import { createBrowserSupabaseClient, getSupabaseConfig } from "@/sync/supabase-client";
import { createSupabaseSyncTransport, syncWithCloud } from "@/sync/sync-coordinator";

export interface AuthUserInfo {
  id: string;
  email: string | null;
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
  supabaseConfigured: boolean;
  aiAvailable: boolean;
  user: AuthUserInfo | null;
  syncStatus: SyncStatus;
  hasGuestData: boolean;
  updateSettings: (patch: Partial<UserSettings>) => Promise<void>;
  startRecommendedBlock: (opts?: { duration?: BlockDuration; subjectId?: string | null; moduleId?: string | null }) => Promise<StudySession>;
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
}

const AppContext = createContext<AppContextValue | null>(null);

function makeUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const supabaseConfigured = Boolean(getSupabaseConfig());
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<AuthUserInfo | null>(null);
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

  const storeRef = useRef<LocalStore>(createLocalStore("guest"));
  const syncInFlightRef = useRef<boolean>(false);
  const syncQueuedRef = useRef<boolean>(false);

  const loadFromStore = useCallback(async (store: LocalStore) => {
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
    setSettings(s);
    setSessions(sess);
    setTimeSlices(slices);
    setAttempts(att);
    setReviews(rev);
    setSolvedQuestions(solved);
    setCustomTracks(tracks);
    setCustomModules(mods);
    setSyncStatus((prev) => ({
      ...prev,
      pendingCount: outbox.length,
      state: prev.state === "syncing" ? "syncing" : store.scope === "guest" ? "local" : outbox.length > 0 ? "pending" : prev.lastSyncedAt ? "synced" : "local",
    }));
  }, []);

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
        if (data?.features) {
          setAiAvailable(Boolean(data.features.aiConfigured));
        }
      })
      .catch(() => undefined);
  }, []);

  const runSync = useCallback(
    async (activeUser: AuthUserInfo | null) => {
      if (!activeUser) return;
      const client = createBrowserSupabaseClient();
      if (!client) return;
      if (syncInFlightRef.current) {
        syncQueuedRef.current = true;
        return;
      }
      syncInFlightRef.current = true;
      try {
        const store = storeRef.current;
        setSyncStatus((prev) => ({ ...prev, state: "syncing", lastError: null }));
        const transport = createSupabaseSyncTransport(client);
        const result = await syncWithCloud(store, transport, activeUser.id);
        await loadFromStore(store);
        const pending = (await store.readOutbox()).length;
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
        syncInFlightRef.current = false;
        if (syncQueuedRef.current) {
          syncQueuedRef.current = false;
          void runSync(activeUser);
        }
      }
    },
    [loadFromStore]
  );

  // Boot auth & scoped local store
  useEffect(() => {
    let active = true;
    const init = async () => {
      const client = createBrowserSupabaseClient();
      let currentUser: AuthUserInfo | null = null;
      if (client) {
        const { data } = await client.auth.getUser().catch(() => ({ data: { user: null } }));
        if (data?.user) {
          currentUser = { id: data.user.id, email: data.user.email ?? null };
        }
      }
      if (!active) return;

      const scope = currentUser ? (`user:${currentUser.id}` as const) : "guest";
      storeRef.current = createLocalStore(scope);
      setUser(currentUser);
      await loadFromStore(storeRef.current);

      if (currentUser) {
        const guestHas = await createLocalStore("guest").hasAnyData();
        if (active) setHasGuestData(guestHas);
        await runSync(currentUser);
      }
      if (active) setReady(true);
    };
    init();

    const client = createBrowserSupabaseClient();
    const subscription = client?.auth.onAuthStateChange(async (_event, session) => {
      const nextUser = session?.user
        ? { id: session.user.id, email: session.user.email ?? null }
        : null;
      setUser(nextUser);
      storeRef.current = createLocalStore(nextUser ? `user:${nextUser.id}` : "guest");
      await loadFromStore(storeRef.current);
      if (nextUser) {
        setHasGuestData(await createLocalStore("guest").hasAnyData());
        await runSync(nextUser);
      } else {
        setHasGuestData(false);
        setSyncStatus({ state: "local", pendingCount: 0, lastSyncedAt: null, lastError: null });
      }
    });

    return () => {
      active = false;
      subscription?.data.subscription.unsubscribe();
    };
  }, [loadFromStore, runSync]);

  // Auto-sync when coming back online or refocusing window
  useEffect(() => {
    if (!user) return;
    const trigger = () => {
      if (navigator.onLine) void runSync(user);
    };
    window.addEventListener("online", trigger);
    window.addEventListener("focus", trigger);
    return () => {
      window.removeEventListener("online", trigger);
      window.removeEventListener("focus", trigger);
    };
  }, [user, runSync]);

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

  const recommendation = useMemo(
    () =>
      pickNextRecommendation({
        track: activeTrack,
        modules: catalog.modules,
        sessions,
        attempts,
        reviews,
        nowIso: new Date().toISOString(),
      }),
    [activeTrack, catalog.modules, sessions, attempts, reviews]
  );

  const afterMutate = useCallback(async () => {
    await loadFromStore(storeRef.current);
    if (user && typeof navigator !== "undefined" && navigator.onLine) {
      void runSync(user);
    }
  }, [loadFromStore, runSync, user]);

  const updateSettings = useCallback(
    async (patch: Partial<UserSettings>) => {
      const next: UserSettings = {
        ...settings,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      setSettings(next);
      await storeRef.current.saveSettings(next);
      await afterMutate();
    },
    [afterMutate, settings]
  );

  const startRecommendedBlock = useCallback(
    async (opts?: { duration?: BlockDuration; subjectId?: string | null; moduleId?: string | null }) => {
      const duration = opts?.duration ?? settings.blockDurationMinutes;
      const nowIso = new Date().toISOString();

      let rec: BlockRecommendation;
      if (opts?.moduleId) {
        const mod = catalog.modules.find((m) => m.id === opts.moduleId);
        const subj = activeTrack.subjects.find((s) => s.id === (mod?.subjectId ?? opts.subjectId)) ?? activeTrack.subjects[0];
        rec = {
          sessionType: "module",
          trackId: mod?.trackId ?? activeTrack.id,
          subjectId: subj.id,
          subjectName: subj.name,
          moduleId: mod?.id ?? null,
          title: mod?.title ?? subj.name,
          reason: "Módulo escolhido manualmente.",
          allModulesCompleted: false,
        };
      } else {
        rec = pickNextRecommendation({
          track: activeTrack,
          modules: catalog.modules,
          sessions,
          attempts,
          reviews,
          nowIso,
          preferredSubjectId: opts?.subjectId ?? null,
        });
      }

      const snapshot = buildSessionSnapshot(rec, catalog.modules, reviews, attempts, duration);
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

      await storeRef.current.upsertSession(newSession);
      await afterMutate();
      return newSession;
    },
    [activeTrack, afterMutate, attempts, catalog.modules, reviews, sessions, settings.blockDurationMinutes]
  );

  const saveSession = useCallback(
    async (session: StudySession) => {
      await storeRef.current.upsertSession(session);
      await afterMutate();
    },
    [afterMutate]
  );

  const recordAttempt = useCallback(
    async (attempt: QuestionAttempt) => {
      await storeRef.current.appendQuestionAttempt(attempt);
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
          await storeRef.current.upsertReviewItem(updated);
        }
      }
      await afterMutate();
    },
    [afterMutate, catalog.modules, reviews]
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
      const key = makeReviewItemKey(item.itemType, item.itemId);
      const existing = reviews.find((r) => r.id === key) ?? null;
      const updated = rateReviewItem(existing, item, rating, new Date().toISOString());
      await storeRef.current.upsertReviewItem(updated);
      await afterMutate();
    },
    [afterMutate, reviews]
  );

  const softDeleteReviewItem = useCallback(
    async (itemId: string) => {
      const existing = reviews.find((r) => r.id === itemId);
      if (!existing) return;
      const nowIso = new Date().toISOString();
      await storeRef.current.upsertReviewItem({
        ...existing,
        updatedAt: nowIso,
        deletedAt: nowIso,
      });
      await afterMutate();
    },
    [afterMutate, reviews]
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
      const split = sliceElapsedSecondsByLocalDay(startIso, endIso, activeSeconds);
      for (const part of split) {
        await storeRef.current.appendTimeSlice({
          id: makeUuid(),
          sourceType,
          sessionId,
          studyDate: part.studyDate,
          activeSeconds: part.activeSeconds,
          createdAt: endIso,
        });
      }
      await afterMutate();
    },
    [afterMutate]
  );

  const saveSolvedQuestion = useCallback(
    async (solved: SolvedQuestion) => {
      await storeRef.current.upsertSolvedQuestion(solved);
      await afterMutate();
    },
    [afterMutate]
  );

  const saveSolvedAsFlashcard = useCallback(
    async (solved: SolvedQuestion, flashcard: { front: string; back: string }) => {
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
      await storeRef.current.upsertReviewItem(review);
      await storeRef.current.upsertSolvedQuestion({
        ...solved,
        savedAsFlashcard: true,
        updatedAt: nowIso,
      });
      await afterMutate();
    },
    [afterMutate]
  );

  const softDeleteSolvedQuestion = useCallback(
    async (id: string) => {
      const existing = solvedQuestions.find((s) => s.id === id);
      if (!existing) return;
      const nowIso = new Date().toISOString();
      await storeRef.current.upsertSolvedQuestion({
        ...existing,
        updatedAt: nowIso,
        deletedAt: nowIso,
      });
      await afterMutate();
    },
    [afterMutate, solvedQuestions]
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
      await storeRef.current.upsertCustomTrack(record);
      await afterMutate();
      return record;
    },
    [afterMutate]
  );

  const softDeleteCustomTrack = useCallback(
    async (trackId: string) => {
      const existing = customTracks.find((t) => t.id === trackId);
      if (!existing) return;
      const nowIso = new Date().toISOString();
      await storeRef.current.upsertCustomTrack({
        ...existing,
        updatedAt: nowIso,
        deletedAt: nowIso,
      });
      if (settings.activeTrackId === trackId) {
        await storeRef.current.saveSettings({
          ...settings,
          activeTrackId: "bancario-comercial",
          updatedAt: nowIso,
        });
      }
      await afterMutate();
    },
    [afterMutate, customTracks, settings]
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
      await storeRef.current.upsertCustomModule(record);
      await afterMutate();
      return record;
    },
    [afterMutate]
  );

  const softDeleteCustomModule = useCallback(
    async (moduleId: string) => {
      const existing = customModules.find((m) => m.id === moduleId);
      if (!existing) return;
      const nowIso = new Date().toISOString();
      await storeRef.current.upsertCustomModule({
        ...existing,
        updatedAt: nowIso,
        deletedAt: nowIso,
      });
      await afterMutate();
    },
    [afterMutate, customModules]
  );

  const signIn = useCallback(async (email: string, password: string) => {
    const client = createBrowserSupabaseClient();
    if (!client) {
      return { ok: false, error: "Supabase ainda não configurado neste ambiente." };
    }
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) {
      return { ok: false, error: "E-mail ou senha inválidos." };
    }
    return { ok: true };
  }, []);

  const signOut = useCallback(async () => {
    const client = createBrowserSupabaseClient();
    if (client) {
      await client.auth.signOut();
    }
  }, []);

  const syncNow = useCallback(async () => {
    await runSync(user);
  }, [runSync, user]);

  const mergeGuestData = useCallback(async () => {
    if (!user) return 0;
    const count = await createLocalStore("guest").mergeGuestIntoUser(user.id);
    await createLocalStore("guest").clearScope();
    setHasGuestData(false);
    await loadFromStore(storeRef.current);
    await runSync(user);
    return count;
  }, [loadFromStore, runSync, user]);

  const getAccessToken = useCallback(async () => {
    const client = createBrowserSupabaseClient();
    if (!client) return null;
    const { data } = await client.auth.getSession();
    return data.session?.access_token ?? null;
  }, []);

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
      supabaseConfigured,
      aiAvailable,
      user,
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
      supabaseConfigured,
      aiAvailable,
      user,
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
