import {
  DEFAULT_USER_SETTINGS,
  type CustomModuleRecord,
  type CustomTrackRecord,
  type OutboxEntry,
  type QuestionAttempt,
  type ReviewItem,
  type SolvedQuestion,
  type StudySession,
  type StudyTimeSlice,
  type SyncableTable,
  type UserSettings,
} from "@/domain/types";

export type StoreScope = "guest" | `user:${string}`;

export interface WriteOptions {
  fromSync?: boolean;
}

export interface LocalStore {
  readonly scope: StoreScope;
  getSettings(): Promise<UserSettings>;
  saveSettings(settings: UserSettings, opts?: WriteOptions): Promise<void>;
  getSessions(): Promise<StudySession[]>;
  upsertSession(session: StudySession, opts?: WriteOptions): Promise<void>;
  getTimeSlices(): Promise<StudyTimeSlice[]>;
  appendTimeSlice(slice: StudyTimeSlice, opts?: WriteOptions): Promise<void>;
  getQuestionAttempts(): Promise<QuestionAttempt[]>;
  appendQuestionAttempt(attempt: QuestionAttempt, opts?: WriteOptions): Promise<void>;
  getReviewItems(): Promise<ReviewItem[]>;
  upsertReviewItem(item: ReviewItem, opts?: WriteOptions): Promise<void>;
  getSolvedQuestions(): Promise<SolvedQuestion[]>;
  upsertSolvedQuestion(item: SolvedQuestion, opts?: WriteOptions): Promise<void>;
  getCustomTracks(): Promise<CustomTrackRecord[]>;
  upsertCustomTrack(track: CustomTrackRecord, opts?: WriteOptions): Promise<void>;
  getCustomModules(): Promise<CustomModuleRecord[]>;
  upsertCustomModule(mod: CustomModuleRecord, opts?: WriteOptions): Promise<void>;
  readOutbox(): Promise<OutboxEntry[]>;
  ackOutbox(entryIds: string[]): Promise<void>;
  getSyncCursor(): Promise<string | null>;
  setSyncCursor(cursorIso: string | null): Promise<void>;
  hasAnyData(): Promise<boolean>;
  clearScope(): Promise<void>;
  mergeGuestIntoUser(userId: string): Promise<number>;
}

const DB_VERSION = 1;
const KV_STORE = "kv";

interface KeyValueBackend {
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T): Promise<void>;
  clear(): Promise<void>;
}

function createIdbBackend(dbName: string): KeyValueBackend {
  let dbPromise: Promise<IDBDatabase> | null = null;

  const openDb = (): Promise<IDBDatabase> => {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(dbName, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(KV_STORE)) {
          db.createObjectStore(KV_STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("IndexedDB open failed"));
    });
    return dbPromise;
  };

  return {
    async get<T>(key: string): Promise<T | undefined> {
      const db = await openDb();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(KV_STORE, "readonly");
        const store = tx.objectStore(KV_STORE);
        const req = store.get(key);
        req.onsuccess = () => resolve(req.result as T | undefined);
        req.onerror = () => reject(req.error);
      });
    },
    async set<T>(key: string, value: T): Promise<void> {
      const db = await openDb();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(KV_STORE, "readwrite");
        const store = tx.objectStore(KV_STORE);
        store.put(value, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    },
    async clear(): Promise<void> {
      const db = await openDb();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(KV_STORE, "readwrite");
        tx.objectStore(KV_STORE).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    },
  };
}

function createFallbackBackend(prefix: string): KeyValueBackend {
  const memory = new Map<string, string>();

  const hasLocalStorage = () => {
    try {
      return typeof globalThis.localStorage !== "undefined" && globalThis.localStorage !== null;
    } catch {
      return false;
    }
  };

  return {
    async get<T>(key: string): Promise<T | undefined> {
      const fullKey = `${prefix}:${key}`;
      const raw = hasLocalStorage() ? globalThis.localStorage.getItem(fullKey) : memory.get(fullKey) ?? null;
      if (!raw) return undefined;
      return JSON.parse(raw) as T;
    },
    async set<T>(key: string, value: T): Promise<void> {
      const fullKey = `${prefix}:${key}`;
      const serialized = JSON.stringify(value);
      if (hasLocalStorage()) {
        globalThis.localStorage.setItem(fullKey, serialized);
      } else {
        memory.set(fullKey, serialized);
      }
    },
    async clear(): Promise<void> {
      if (hasLocalStorage()) {
        const toDelete: string[] = [];
        for (let i = 0; i < globalThis.localStorage.length; i++) {
          const k = globalThis.localStorage.key(i);
          if (k && k.startsWith(`${prefix}:`)) toDelete.push(k);
        }
        toDelete.forEach((k) => globalThis.localStorage.removeItem(k));
      } else {
        memory.clear();
      }
    },
  };
}

function getBackend(scope: StoreScope): KeyValueBackend {
  const dbName = `foco-bancario::${scope}`;
  if (typeof globalThis.indexedDB !== "undefined" && globalThis.indexedDB !== null) {
    return createIdbBackend(dbName);
  }
  return createFallbackBackend(dbName);
}

function makeId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `evt-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function mergeByUpdatedAt<T extends { id: string; updatedAt: string }>(
  list: T[],
  incoming: T
): T[] {
  const idx = list.findIndex((item) => item.id === incoming.id);
  if (idx === -1) return [...list, incoming];
  if (Date.parse(incoming.updatedAt) >= Date.parse(list[idx].updatedAt)) {
    const next = [...list];
    next[idx] = incoming;
    return next;
  }
  return list;
}

const scopeLocks = new Map<string, Promise<unknown>>();

function runSerialized<T>(scope: string, task: () => Promise<T>): Promise<T> {
  const previous = scopeLocks.get(scope) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(task);
  const tracked = next.finally(() => {
    if (scopeLocks.get(scope) === tracked) {
      scopeLocks.delete(scope);
    }
  });
  scopeLocks.set(scope, tracked);
  return next;
}

export function createLocalStore(scope: StoreScope): LocalStore {
  const backend = getBackend(scope);
  const locked = <T,>(task: () => Promise<T>) => runSerialized(scope, task);

  const enqueueUnlocked = async (
    table: SyncableTable,
    entityId: string,
    payload: Record<string, unknown>
  ) => {
    const outbox = (await backend.get<OutboxEntry[]>("outbox")) ?? [];
    const filtered = outbox.filter((e) => !(e.table === table && e.entityId === entityId));
    const entry: OutboxEntry = {
      id: makeId(),
      table,
      entityId,
      payload,
      createdAt: new Date().toISOString(),
    };
    await backend.set("outbox", [...filtered, entry]);
  };

  const store: LocalStore = {
    scope,

    async getSettings() {
      const saved = await backend.get<UserSettings>("user_settings");
      return saved ? { ...DEFAULT_USER_SETTINGS, ...saved } : { ...DEFAULT_USER_SETTINGS };
    },

    saveSettings(settings, opts) {
      return locked(async () => {
        const current = await backend.get<UserSettings>("user_settings");
        if (current && opts?.fromSync && Date.parse(current.updatedAt) > Date.parse(settings.updatedAt)) {
          return;
        }
        await backend.set("user_settings", settings);
        if (!opts?.fromSync) {
          await enqueueUnlocked("user_settings", "settings", settings as unknown as Record<string, unknown>);
        }
      });
    },

    async getSessions() {
      return (await backend.get<StudySession[]>("study_sessions")) ?? [];
    },

    upsertSession(session, opts) {
      return locked(async () => {
        const list = (await backend.get<StudySession[]>("study_sessions")) ?? [];
        const next = mergeByUpdatedAt(list, session);
        await backend.set("study_sessions", next);
        if (!opts?.fromSync) {
          await enqueueUnlocked("study_sessions", session.id, session as unknown as Record<string, unknown>);
        }
      });
    },

    async getTimeSlices() {
      return (await backend.get<StudyTimeSlice[]>("study_time_slices")) ?? [];
    },

    appendTimeSlice(slice, opts) {
      return locked(async () => {
        const list = (await backend.get<StudyTimeSlice[]>("study_time_slices")) ?? [];
        if (list.some((s) => s.id === slice.id)) return;
        await backend.set("study_time_slices", [...list, slice]);
        if (!opts?.fromSync) {
          await enqueueUnlocked("study_time_slices", slice.id, slice as unknown as Record<string, unknown>);
        }
      });
    },

    async getQuestionAttempts() {
      return (await backend.get<QuestionAttempt[]>("question_attempts")) ?? [];
    },

    appendQuestionAttempt(attempt, opts) {
      return locked(async () => {
        const list = (await backend.get<QuestionAttempt[]>("question_attempts")) ?? [];
        if (list.some((a) => a.id === attempt.id)) return;
        await backend.set("question_attempts", [...list, attempt]);
        if (!opts?.fromSync) {
          await enqueueUnlocked("question_attempts", attempt.id, attempt as unknown as Record<string, unknown>);
        }
      });
    },

    async getReviewItems() {
      return (await backend.get<ReviewItem[]>("review_items")) ?? [];
    },

    upsertReviewItem(item, opts) {
      return locked(async () => {
        const list = (await backend.get<ReviewItem[]>("review_items")) ?? [];
        const next = mergeByUpdatedAt(list, item);
        await backend.set("review_items", next);
        if (!opts?.fromSync) {
          await enqueueUnlocked("review_items", item.id, item as unknown as Record<string, unknown>);
        }
      });
    },

    async getSolvedQuestions() {
      return (await backend.get<SolvedQuestion[]>("solved_questions")) ?? [];
    },

    upsertSolvedQuestion(item, opts) {
      return locked(async () => {
        const list = (await backend.get<SolvedQuestion[]>("solved_questions")) ?? [];
        const next = mergeByUpdatedAt(list, item);
        await backend.set("solved_questions", next);
        if (!opts?.fromSync) {
          // Strip local thumbnail before syncing to cloud (text-only sync)
          const cloudPayload: Record<string, unknown> = { ...item };
          delete cloudPayload.localThumbnailDataUrl;
          await enqueueUnlocked("solved_questions", item.id, cloudPayload);
        }
      });
    },

    async getCustomTracks() {
      return (await backend.get<CustomTrackRecord[]>("custom_tracks")) ?? [];
    },

    upsertCustomTrack(track, opts) {
      return locked(async () => {
        const list = (await backend.get<CustomTrackRecord[]>("custom_tracks")) ?? [];
        const next = mergeByUpdatedAt(list, track);
        await backend.set("custom_tracks", next);
        if (!opts?.fromSync) {
          await enqueueUnlocked("custom_tracks", track.id, track as unknown as Record<string, unknown>);
        }
      });
    },

    async getCustomModules() {
      return (await backend.get<CustomModuleRecord[]>("custom_modules")) ?? [];
    },

    upsertCustomModule(mod, opts) {
      return locked(async () => {
        const list = (await backend.get<CustomModuleRecord[]>("custom_modules")) ?? [];
        const next = mergeByUpdatedAt(list, mod);
        await backend.set("custom_modules", next);
        if (!opts?.fromSync) {
          await enqueueUnlocked("custom_modules", mod.id, mod as unknown as Record<string, unknown>);
        }
      });
    },

    readOutbox() {
      return locked(async () => (await backend.get<OutboxEntry[]>("outbox")) ?? []);
    },

    ackOutbox(entryIds) {
      return locked(async () => {
        if (entryIds.length === 0) return;
        const ackSet = new Set(entryIds);
        const outbox = (await backend.get<OutboxEntry[]>("outbox")) ?? [];
        await backend.set(
          "outbox",
          outbox.filter((entry) => !ackSet.has(entry.id))
        );
      });
    },

    async getSyncCursor() {
      return (await backend.get<string | null>("sync_cursor")) ?? null;
    },

    async setSyncCursor(cursorIso) {
      await backend.set("sync_cursor", cursorIso);
    },

    async hasAnyData() {
      const [sessions, slices, attempts, reviews, solved, tracks, modules] = await Promise.all([
        store.getSessions(),
        store.getTimeSlices(),
        store.getQuestionAttempts(),
        store.getReviewItems(),
        store.getSolvedQuestions(),
        store.getCustomTracks(),
        store.getCustomModules(),
      ]);
      return (
        sessions.length +
          slices.length +
          attempts.length +
          reviews.length +
          solved.length +
          tracks.length +
          modules.length >
        0
      );
    },

    async clearScope() {
      await backend.clear();
    },

    async mergeGuestIntoUser(userId: string) {
      const guestStore = scope === "guest" ? store : createLocalStore("guest");
      const userStore = createLocalStore(`user:${userId}`);

      const [sessions, slices, attempts, reviews, solved, tracks, modules, guestSettings] =
        await Promise.all([
          guestStore.getSessions(),
          guestStore.getTimeSlices(),
          guestStore.getQuestionAttempts(),
          guestStore.getReviewItems(),
          guestStore.getSolvedQuestions(),
          guestStore.getCustomTracks(),
          guestStore.getCustomModules(),
          guestStore.getSettings(),
        ]);

      let count = 0;
      for (const t of tracks) {
        await userStore.upsertCustomTrack(t);
        count++;
      }
      for (const m of modules) {
        await userStore.upsertCustomModule(m);
        count++;
      }
      for (const s of sessions) {
        await userStore.upsertSession(s);
        count++;
      }
      for (const sl of slices) {
        await userStore.appendTimeSlice(sl);
        count++;
      }
      for (const a of attempts) {
        await userStore.appendQuestionAttempt(a);
        count++;
      }
      for (const r of reviews) {
        await userStore.upsertReviewItem(r);
        count++;
      }
      for (const sq of solved) {
        await userStore.upsertSolvedQuestion(sq);
        count++;
      }

      const existingSettings = await userStore.getSettings();
      if (Date.parse(guestSettings.updatedAt) > Date.parse(existingSettings.updatedAt)) {
        await userStore.saveSettings(guestSettings);
      }

      return count;
    },
  };

  return store;
}
