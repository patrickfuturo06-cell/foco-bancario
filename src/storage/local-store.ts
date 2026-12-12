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
  appendQuestionAttempt(attempt: QuestionAttempt, opts?: WriteOptions): Promise<boolean>;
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
  getSyncCursors(): Promise<Partial<Record<SyncableTable, string | null>>>;
  setTableSyncCursor(table: SyncableTable, cursorIso: string | null): Promise<void>;
  clearLegacySyncCursor(): Promise<void>;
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

const TIMESTAMP_PATTERN =
  /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}:\d{2})(?:\.(\d+))?(Z|[+-]\d{2}(?::?\d{2})?)?$/i;

/**
 * Converte timestamps ISO/PostgreSQL (incluindo microssegundos) para nanossegundos Unix,
 * preservando precisão submilissegundo perdida por Date.parse.
 */
export function parseTimestampNs(raw: string): bigint | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const match = TIMESTAMP_PATTERN.exec(trimmed);
  if (match) {
    const [, datePart, timePart, fracPart = "", tzPart = "Z"] = match;
    let normalizedTz = tzPart.toUpperCase();
    if (normalizedTz !== "Z" && /^[+-]\d{2}$/.test(normalizedTz)) {
      normalizedTz = `${normalizedTz}:00`;
    } else if (/^[+-]\d{4}$/.test(normalizedTz)) {
      normalizedTz = `${normalizedTz.slice(0, 3)}:${normalizedTz.slice(3)}`;
    }
    const baseMs = Date.parse(`${datePart}T${timePart}${normalizedTz}`);
    if (!Number.isNaN(baseMs)) {
      const subSecondNs = BigInt(fracPart.slice(0, 9).padEnd(9, "0"));
      return BigInt(baseMs) * 1_000_000n + subSecondNs;
    }
  }

  const fallbackMs = Date.parse(trimmed);
  if (Number.isNaN(fallbackMs)) return null;
  return BigInt(fallbackMs) * 1_000_000n;
}

/**
 * Compara dois timestamps considerando precisão submilissegundo quando disponível.
 */
export function compareTimestamps(a: string, b: string): number {
  const nsA = parseTimestampNs(a);
  const nsB = parseTimestampNs(b);
  if (nsA !== null && nsB !== null) {
    if (nsA > nsB) return 1;
    if (nsA < nsB) return -1;
    return 0;
  }
  const msA = Date.parse(a);
  const msB = Date.parse(b);
  if (!Number.isNaN(msA) && !Number.isNaN(msB)) {
    if (msA > msB) return 1;
    if (msA < msB) return -1;
    return 0;
  }
  if (nsA !== null || !Number.isNaN(msA)) return 1;
  if (nsB !== null || !Number.isNaN(msB)) return -1;
  return 0;
}

function mergeByUpdatedAt<
  T extends { id: string; updatedAt: string; deletedAt?: string | null },
>(list: T[], incoming: T, opts?: WriteOptions): T[] {
  const idx = list.findIndex((item) => item.id === incoming.id);
  if (idx === -1) return [...list, incoming];
  const existing = list[idx];
  const cmp = compareTimestamps(incoming.updatedAt, existing.updatedAt);
  if (cmp < 0) {
    return list;
  }
  if (cmp === 0 && opts?.fromSync) {
    // Em empate de timestamp vindo do pull, preserva estado local,
    // exceto quando a nuvem traz remoção (tombstone) para um item ainda ativo.
    if (existing.deletedAt || !incoming.deletedAt) {
      return list;
    }
  }
  const next = [...list];
  next[idx] = incoming;
  return next;
}

const scopeLocks = new Map<string, Promise<unknown>>();

function runSerialized<T>(scope: string, task: () => Promise<T>): Promise<T> {
  const previous = scopeLocks.get(scope) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(task);
  const tracked = next
    .catch(() => undefined)
    .finally(() => {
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
        if (current && opts?.fromSync && compareTimestamps(current.updatedAt, settings.updatedAt) >= 0) {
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
        const current = list.find(s=>s.id===session.id);
        if(current?.status==="completed" && session.status!=="completed")return;
        if (opts?.fromSync && current && current.status!=="completed" && session.status==="completed") {
          await backend.set("study_sessions", list.map(s=>s===current?session:s));
          return;
        }
        const next = mergeByUpdatedAt(list, session, opts);
        if (next === list) return;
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
        if (
          list.some(
            (a) =>
              a.id === attempt.id ||
              (a.sessionId === attempt.sessionId && a.questionId === attempt.questionId)
          )
        ) {
          return false;
        }
        await backend.set("question_attempts", [...list, attempt]);
        if (!opts?.fromSync) {
          await enqueueUnlocked("question_attempts", attempt.id, attempt as unknown as Record<string, unknown>);
        }
        return true;
      });
    },

    async getReviewItems() {
      return (await backend.get<ReviewItem[]>("review_items")) ?? [];
    },

    upsertReviewItem(item, opts) {
      return locked(async () => {
        const list = (await backend.get<ReviewItem[]>("review_items")) ?? [];
        const next = mergeByUpdatedAt(list, item, opts);
        if (next === list) return;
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
        const existing = list.find((s) => s.id === item.id);
        // Preserva miniatura local somente-dispositivo quando o pull/atualização omite o campo.
        const candidate =
          existing &&
          item.localThumbnailDataUrl === undefined &&
          existing.localThumbnailDataUrl !== undefined
            ? { ...item, localThumbnailDataUrl: existing.localThumbnailDataUrl }
            : item;
        const next = mergeByUpdatedAt(list, candidate, opts);
        if (next === list) return;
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
        const next = mergeByUpdatedAt(list, track, opts);
        if (next === list) return;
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
        const next = mergeByUpdatedAt(list, mod, opts);
        if (next === list) return;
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

    getSyncCursor() {
      return locked(async () => (await backend.get<string | null>("sync_cursor")) ?? null);
    },

    setSyncCursor(cursorIso) {
      return locked(async () => {
        await backend.set("sync_cursor", cursorIso);
      });
    },

    getSyncCursors() {
      return locked(async () => {
        const saved =
          await backend.get<Partial<Record<SyncableTable, string | null>>>("sync_cursors");
        return saved ? { ...saved } : {};
      });
    },

    setTableSyncCursor(table, cursorIso) {
      return locked(async () => {
        const current =
          (await backend.get<Partial<Record<SyncableTable, string | null>>>("sync_cursors")) ?? {};
        await backend.set("sync_cursors", { ...current, [table]: cursorIso });
      });
    },

    clearLegacySyncCursor() {
      return locked(async () => {
        await backend.set("sync_cursor", null);
      });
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
      if (compareTimestamps(guestSettings.updatedAt, existingSettings.updatedAt) > 0) {
        await userStore.saveSettings(guestSettings);
      }

      return count;
    },
  };

  return store;
}
