import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { compareTimestamps, createLocalStore } from "@/storage/local-store";
import {
  createSupabaseSyncTransport,
  syncWithCloud,
  type CloudSyncTransport,
} from "@/sync/sync-coordinator";
import type { SolvedQuestion, StudySession, StudyTimeSlice, SyncableTable } from "@/domain/types";

function createFakeCloudTransport() {
  const remote = {
    user_settings: new Map<string, Record<string, unknown>>(),
    study_sessions: new Map<string, Record<string, unknown>>(),
    study_time_slices: new Map<string, Record<string, unknown>>(),
    question_attempts: new Map<string, Record<string, unknown>>(),
    review_items: new Map<string, Record<string, unknown>>(),
    solved_questions: new Map<string, Record<string, unknown>>(),
    custom_tracks: new Map<string, Record<string, unknown>>(),
    custom_modules: new Map<string, Record<string, unknown>>(),
  };
  let failNextPush = false;
  let serverNowIso = "2026-12-04T10:00:00.000Z";

  const transport: CloudSyncTransport = {
    async upsertRows(table, rows) {
      if (failNextPush) {
        failNextPush = false;
        throw new Error("network down");
      }
      const bucket = remote[table];
      for (const row of rows) {
        const id = String(row.id ?? row.user_id);
        // Simulate Postgres server trigger stamping server arrival time (synced_at)
        bucket.set(id, { ...row, synced_at: serverNowIso });
      }
    },
    async pullSince(table, _userId, cursorIso) {
      const bucket = remote[table];
      return [...bucket.values()].filter((row) => {
        if (!cursorIso) return true;
        const ts = String(row.synced_at ?? row.updated_at ?? row.created_at ?? row.answered_at ?? "");
        return Date.parse(ts) > Date.parse(cursorIso);
      });
    },
  };

  return {
    remote,
    transport,
    setServerTime(iso: string) {
      serverNowIso = iso;
    },
    failOnce() {
      failNextPush = true;
    },
  };
}

describe("SyncCoordinator (idempotência e tombstones — Review Focus #3)", () => {
  it("realiza push idempotente e mantém outbox se a rede falhar", async () => {
    const store = createLocalStore("user:sync-retry");
    const cloud = createFakeCloudTransport();

    const slice: StudyTimeSlice = {
      id: "slice-sync-1",
      sourceType: "block",
      sessionId: "sess-1",
      studyDate: "2026-12-04",
      activeSeconds: 420,
      createdAt: "2026-12-04T10:00:00.000Z",
    };
    await store.appendTimeSlice(slice);

    cloud.failOnce();
    const failed = await syncWithCloud(store, cloud.transport, "sync-retry");
    expect(failed.ok).toBe(false);
    expect((await store.readOutbox()).length).toBeGreaterThan(0);

    const ok1 = await syncWithCloud(store, cloud.transport, "sync-retry");
    expect(ok1.ok).toBe(true);
    expect(cloud.remote.study_time_slices.size).toBe(1);
    expect(await store.readOutbox()).toHaveLength(0);

    // Repetir sync não duplica
    const ok2 = await syncWithCloud(store, cloud.transport, "sync-retry");
    expect(ok2.ok).toBe(true);
    expect(cloud.remote.study_time_slices.size).toBe(1);
  });

  it("Review Focus #3: propaga tombstone deletedAt e impede ressurreição em outro dispositivo", async () => {
    const phone = createLocalStore("user:sync-tombstone-phone");
    const laptop = createLocalStore("user:sync-tombstone-laptop");
    const cloud = createFakeCloudTransport();

    const solved: SolvedQuestion = {
      id: "sq-1",
      subjectId: "matematica-financeira",
      userPrompt: "Juros compostos 10% a.m.",
      userNotes: "",
      extractedQuestion: "Calcule o montante...",
      directAnswer: "R$ 1.210,00",
      confidence: "alta",
      steps: ["M = 1000 * (1,1)^2"],
      trapOrRule: "Atenção à capitalização mensal.",
      savedAsFlashcard: false,
      createdAt: "2026-12-04T10:00:00.000Z",
      updatedAt: "2026-12-04T10:00:00.000Z",
      deletedAt: null,
    };

    cloud.setServerTime("2026-12-04T10:05:00.000Z");
    await phone.upsertSolvedQuestion(solved);
    await syncWithCloud(phone, cloud.transport, "u1");
    await syncWithCloud(laptop, cloud.transport, "u1");
    expect((await laptop.getSolvedQuestions()).filter((q) => !q.deletedAt)).toHaveLength(1);

    // Celular apaga offline e reconecta depois
    cloud.setServerTime("2026-12-04T11:05:00.000Z");
    await phone.upsertSolvedQuestion({
      ...solved,
      updatedAt: "2026-12-04T11:00:00.000Z",
      deletedAt: "2026-12-04T11:00:00.000Z",
    });

    await syncWithCloud(phone, cloud.transport, "u1");
    await syncWithCloud(laptop, cloud.transport, "u1");

    const laptopActive = (await laptop.getSolvedQuestions()).filter((q) => !q.deletedAt);
    expect(laptopActive).toHaveLength(0);
    // Novo pull no celular também não ressuscita
    await syncWithCloud(phone, cloud.transport, "u1");
    expect((await phone.getSolvedQuestions()).filter((q) => !q.deletedAt)).toHaveLength(0);
  });

  it("Important #2: não perde tombstone offline antigo quando outro aparelho sincronizou no intervalo", async () => {
    const phone = createLocalStore("user:offline-gap-phone");
    const laptop = createLocalStore("user:offline-gap-laptop");
    const cloud = createFakeCloudTransport();

    const solved: SolvedQuestion = {
      id: "sq-gap-1",
      subjectId: "conhecimentos-bancarios",
      userPrompt: "CMN",
      userNotes: "",
      extractedQuestion: "Quem preside o CMN?",
      directAnswer: "Ministro da Fazenda",
      confidence: "alta",
      steps: ["Lei 14.600/2023"],
      trapOrRule: "Não é o Presidente do Bacen.",
      savedAsFlashcard: false,
      createdAt: "2026-12-04T09:00:00.000Z",
      updatedAt: "2026-12-04T09:00:00.000Z",
      deletedAt: null,
    };

    cloud.setServerTime("2026-12-04T09:05:00.000Z");
    await phone.upsertSolvedQuestion(solved);
    await syncWithCloud(phone, cloud.transport, "u2");
    await syncWithCloud(laptop, cloud.transport, "u2");

    // 10:00 — Celular apaga offline (updated_at = 10:00)
    await phone.upsertSolvedQuestion({
      ...solved,
      updatedAt: "2026-12-04T10:00:00.000Z",
      deletedAt: "2026-12-04T10:00:00.000Z",
    });

    // 10:15 — Notebook faz outro estudo e sincroniza online (cursor do notebook vai para 10:15)
    cloud.setServerTime("2026-12-04T10:15:00.000Z");
    await laptop.appendTimeSlice({
      id: "slice-laptop-1015",
      sourceType: "block",
      sessionId: "sess-x",
      studyDate: "2026-12-04",
      activeSeconds: 300,
      createdAt: "2026-12-04T10:15:00.000Z",
    });
    await syncWithCloud(laptop, cloud.transport, "u2");

    // 10:20 — Celular reconecta e envia tombstone das 10:00 (servidor carimba synced_at = 10:20)
    cloud.setServerTime("2026-12-04T10:20:00.000Z");
    await syncWithCloud(phone, cloud.transport, "u2");

    // 10:21 — Notebook sincroniza e DEVE receber o tombstone
    cloud.setServerTime("2026-12-04T10:21:00.000Z");
    await syncWithCloud(laptop, cloud.transport, "u2");
    expect((await laptop.getSolvedQuestions()).filter((q) => !q.deletedAt)).toHaveLength(0);
  });
});

describe("SyncCoordinator (cursor por tabela, reconciliação legada, paginação e precisão)", () => {
  function makeSessionRow(id: string, userId: string, syncedAt: string): Record<string, unknown> {
    return {
      id,
      user_id: userId,
      session_type: "module",
      track_id: "bancario-comercial",
      subject_id: "conhecimentos-bancarios",
      module_id: "cb-mod-1",
      status: "completed",
      target_minutes: 20,
      active_seconds: 1200,
      current_stage: "flashcards",
      stage_index: 2,
      item_snapshot_json: { theoryCardIds: [], questionIds: [], flashcardIds: [] },
      started_at: syncedAt,
      completed_at: syncedAt,
      updated_at: syncedAt,
      synced_at: syncedAt,
    };
  }

  function makeSliceRow(id: string, userId: string, syncedAt: string): Record<string, unknown> {
    return {
      id,
      user_id: userId,
      source_type: "block",
      session_id: "sess-1",
      study_date: "2026-12-07",
      active_seconds: 300,
      created_at: syncedAt,
      synced_at: syncedAt,
    };
  }

  function createMockSupabaseClient(
    seedRows: Partial<Record<SyncableTable, Record<string, unknown>[]>> = {},
    mockOpts?: {
      serverMaxRows?: number;
      onAfterPage?: (ctx: {
        table: SyncableTable;
        tableCallNumber: number;
        rows: Record<string, unknown>[];
        tables: Record<SyncableTable, Record<string, unknown>[]>;
      }) => void;
      failOnTablePage?: { table: SyncableTable; callNumber: number };
    }
  ) {
    const tables: Record<SyncableTable, Record<string, unknown>[]> = {
      user_settings: [...(seedRows.user_settings ?? [])],
      custom_tracks: [...(seedRows.custom_tracks ?? [])],
      custom_modules: [...(seedRows.custom_modules ?? [])],
      study_sessions: [...(seedRows.study_sessions ?? [])],
      study_time_slices: [...(seedRows.study_time_slices ?? [])],
      question_attempts: [...(seedRows.question_attempts ?? [])],
      review_items: [...(seedRows.review_items ?? [])],
      solved_questions: [...(seedRows.solved_questions ?? [])],
    };

    const queryLogs: Array<{
      table: SyncableTable;
      eqs: Array<[string, unknown]>;
      gts: Array<[string, unknown]>;
      gtes: Array<[string, unknown]>;
      orders: Array<{ column: string; ascending: boolean }>;
      ranges: Array<[number, number]>;
      limits: number[];
    }> = [];

    const compareColValues = (col: string, aVal: unknown, bVal: unknown): number => {
      if (col === "synced_at") {
        return compareTimestamps(String(aVal ?? ""), String(bVal ?? ""));
      }
      const as = String(aVal ?? "");
      const bs = String(bVal ?? "");
      if (as < bs) return -1;
      if (as > bs) return 1;
      return 0;
    };

    const serverMaxRows = mockOpts?.serverMaxRows ?? 1000;
    const callsByTable = new Map<SyncableTable, number>();

    const client = {
      from(table: SyncableTable) {
        const log = {
          table,
          eqs: [] as Array<[string, unknown]>,
          gts: [] as Array<[string, unknown]>,
          gtes: [] as Array<[string, unknown]>,
          orders: [] as Array<{ column: string; ascending: boolean }>,
          ranges: [] as Array<[number, number]>,
          limits: [] as number[],
        };

        const executeSelect = () => {
          const tableCallNumber = (callsByTable.get(table) ?? 0) + 1;
          callsByTable.set(table, tableCallNumber);
          queryLogs.push(log);

          if (
            mockOpts?.failOnTablePage?.table === table &&
            mockOpts?.failOnTablePage?.callNumber === tableCallNumber
          ) {
            return Promise.resolve({
              data: null,
              error: { message: "simulated page 2 failure" },
            });
          }

          let rows = [...tables[table]];
          for (const [col, val] of log.eqs) {
            rows = rows.filter((r) => compareColValues(col, r[col], val) === 0);
          }
          for (const [col, val] of log.gts) {
            rows = rows.filter((r) => compareColValues(col, r[col], val) > 0);
          }
          for (const [col, val] of log.gtes) {
            rows = rows.filter((r) => compareColValues(col, r[col], val) >= 0);
          }
          if (log.orders.length > 0) {
            rows.sort((a, b) => {
              for (const ord of log.orders) {
                const cmp = compareColValues(ord.column, a[ord.column], b[ord.column]);
                if (cmp !== 0) {
                  return ord.ascending ? cmp : -cmp;
                }
              }
              return 0;
            });
          }
          const range = log.ranges[log.ranges.length - 1];
          const explicitLimit = log.limits[log.limits.length - 1];
          if (range) {
            const [from, to] = range;
            const cappedTo = Math.min(to, from + serverMaxRows - 1);
            rows = rows.slice(from, cappedTo + 1);
          } else if (explicitLimit !== undefined) {
            rows = rows.slice(0, Math.min(explicitLimit, serverMaxRows));
          } else {
            rows = rows.slice(0, serverMaxRows);
          }
          const snapshot = rows.map((r) => ({ ...r }));
          mockOpts?.onAfterPage?.({ table, tableCallNumber, rows: snapshot, tables });
          return Promise.resolve({ data: snapshot, error: null });
        };

        const builder = {
          select() {
            return builder;
          },
          eq(col: string, val: unknown) {
            log.eqs.push([col, val]);
            return builder;
          },
          gt(col: string, val: unknown) {
            log.gts.push([col, val]);
            return builder;
          },
          gte(col: string, val: unknown) {
            log.gtes.push([col, val]);
            return builder;
          },
          order(column: string, opts?: { ascending?: boolean }) {
            log.orders.push({ column, ascending: opts?.ascending ?? true });
            return builder;
          },
          range(from: number, to: number) {
            log.ranges.push([from, to]);
            return builder;
          },
          limit(count: number) {
            log.limits.push(count);
            return builder;
          },
          then(
            onFulfilled?: (v: {
              data: Record<string, unknown>[] | null;
              error: { message: string } | null;
            }) => unknown,
            onRejected?: (e: unknown) => unknown
          ) {
            return executeSelect().then(onFulfilled, onRejected);
          },
          async upsert(rows: Record<string, unknown>[]) {
            for (const r of rows) {
              tables[table].push(r);
            }
            return { error: null };
          },
        };
        return builder;
      },
    } as unknown as SupabaseClient;

    return { client, tables, queryLogs };
  }

  it("regressão cursor global: tabela A (t11) após leitura de A (t10) enquanto B retorna t12 deve chegar no próximo ciclo", async () => {
    const store = createLocalStore("user:per-table-cursor-reg");
    const remote: Record<SyncableTable, Record<string, unknown>[]> = {
      user_settings: [],
      custom_tracks: [],
      custom_modules: [],
      study_sessions: [makeSessionRow("sess-t10", "u-reg", "2026-12-07T10:00:10.000Z")],
      study_time_slices: [makeSliceRow("slice-t12", "u-reg", "2026-12-07T10:00:12.000Z")],
      question_attempts: [],
      review_items: [],
      solved_questions: [],
    };
    const seenCursors: Array<{ table: SyncableTable; cursor: string | null }> = [];
    let injectedT11 = false;

    const transport: CloudSyncTransport = {
      async upsertRows() {},
      async pullSince(table, userId, cursorIso) {
        seenCursors.push({ table, cursor: cursorIso });
        const rows = remote[table].filter((r) => {
          if (r.user_id !== userId) return false;
          if (!cursorIso) return true;
          return String(r.synced_at) >= cursorIso;
        });
        // Logo após ler study_sessions até t10, chega nova sessão em t11 antes/durante a leitura de B (t12)
        if (table === "study_sessions" && !injectedT11) {
          injectedT11 = true;
          remote.study_sessions.push(
            makeSessionRow("sess-t11", "u-reg", "2026-12-07T10:00:11.000Z")
          );
        }
        return rows;
      },
    };

    const cycle1 = await syncWithCloud(store, transport, "u-reg");
    expect(cycle1.ok).toBe(true);
    expect((await store.getSessions()).map((s) => s.id)).toEqual(["sess-t10"]);
    expect((await store.getTimeSlices()).map((s) => s.id)).toEqual(["slice-t12"]);

    const cycle2 = await syncWithCloud(store, transport, "u-reg");
    expect(cycle2.ok).toBe(true);

    const sessionCursorOnCycle2 = seenCursors
      .filter((c) => c.table === "study_sessions")
      .at(-1)?.cursor;
    expect(sessionCursorOnCycle2).toBe("2026-12-07T10:00:10.000Z");

    const sessionIds = (await store.getSessions()).map((s) => s.id).sort();
    expect(sessionIds).toEqual(["sess-t10", "sess-t11"]);
  });

  it("não avança cursor da tabela quando falha consulta ou aplicação local e recupera na tentativa seguinte", async () => {
    const store = createLocalStore("user:cursor-failure-recovery");
    const remote: Record<SyncableTable, Record<string, unknown>[]> = {
      user_settings: [],
      custom_tracks: [],
      custom_modules: [],
      study_sessions: [makeSessionRow("sess-ok-1", "u-fail", "2026-12-07T10:00:10.000Z")],
      study_time_slices: [
        makeSliceRow("slice-08", "u-fail", "2026-12-07T10:00:08.000Z"),
        makeSliceRow("slice-12", "u-fail", "2026-12-07T10:00:12.000Z"),
      ],
      question_attempts: [],
      review_items: [],
      solved_questions: [],
    };

    let failSliceQuery = true;
    const seenSliceCursors: Array<string | null> = [];

    const transport: CloudSyncTransport = {
      async upsertRows() {},
      async pullSince(table, userId, cursorIso) {
        if (table === "study_time_slices") {
          seenSliceCursors.push(cursorIso);
          if (failSliceQuery) {
            failSliceQuery = false;
            throw new Error("timeout on slices");
          }
        }
        return remote[table].filter((r) => {
          if (r.user_id !== userId) return false;
          if (!cursorIso) return true;
          return String(r.synced_at) >= cursorIso;
        });
      },
    };

    // 1. Falha de consulta em study_time_slices: study_sessions avança para t10, mas slices não avança
    const r1 = await syncWithCloud(store, transport, "u-fail");
    expect(r1.ok).toBe(false);
    expect((await store.getSessions()).map((s) => s.id)).toEqual(["sess-ok-1"]);

    // 2. Falha na aplicação local na 2ª linha de study_time_slices (slice-12): cursor de slices NÃO deve ir para t08
    const origAppendSlice = store.appendTimeSlice.bind(store);
    const appendSpy = vi
      .spyOn(store, "appendTimeSlice")
      .mockImplementationOnce(async (sl, opts) => origAppendSlice(sl, opts))
      .mockRejectedValueOnce(new Error("local write error"));

    const r2 = await syncWithCloud(store, transport, "u-fail");
    expect(r2.ok).toBe(false);
    appendSpy.mockRestore();

    // 3. Nova tentativa sem falhas: study_time_slices reconsulta do cursor nulo e aplica todas as linhas
    const r3 = await syncWithCloud(store, transport, "u-fail");
    expect(r3.ok).toBe(true);
    expect(seenSliceCursors).toEqual([null, null, null]);
    expect((await store.getTimeSlices()).map((s) => s.id).sort()).toEqual(["slice-08", "slice-12"]);
  });

  it("reconcilia conta com cursor global legado recuperando linhas anteriores sem limpar histórico nem outbox", async () => {
    const store = createLocalStore("user:legacy-reconcile");

    // Estado legado: cursor global antigo em 12:00, histórico local + miniatura + item pendente na outbox
    await store.setSyncCursor("2026-12-07T12:00:00.000Z");

    const localSession: StudySession = {
      id: "sess-local-kept",
      sessionType: "module",
      trackId: "bancario-comercial",
      subjectId: "conhecimentos-bancarios",
      moduleId: "cb-mod-1",
      status: "in_progress",
      targetMinutes: 15,
      activeSeconds: 90,
      currentStage: "questions",
      stageIndex: 1,
      itemSnapshot: { theoryCardIds: [], questionIds: ["cb-m1-q1"], flashcardIds: [] },
      startedAt: "2026-12-07T08:00:00.000Z",
      completedAt: null,
      updatedAt: "2026-12-07T08:00:00.000Z",
    };
    await store.upsertSession(localSession);

    await store.upsertSolvedQuestion({
      id: "sq-legacy-thumb",
      subjectId: "matematica-financeira",
      userPrompt: "Taxa equivalente",
      userNotes: "minha nota local",
      extractedQuestion: "Converta taxa mensal para anual",
      directAnswer: "12,68%",
      confidence: "alta",
      steps: ["(1,01)^12 - 1"],
      trapOrRule: "Juros compostos usam potência.",
      savedAsFlashcard: false,
      localThumbnailDataUrl: "data:image/jpeg;base64,LEGACY_THUMB",
      createdAt: "2026-12-07T09:00:00.000Z",
      updatedAt: "2026-12-07T11:00:00.000Z",
      deletedAt: null,
    });

    // Item pendente extra na outbox (nunca pode ser descartado antes do push)
    await store.appendTimeSlice({
      id: "slice-pending-outbox",
      sourceType: "block",
      sessionId: "sess-local-kept",
      studyDate: "2026-12-07",
      activeSeconds: 180,
      createdAt: "2026-12-07T12:05:00.000Z",
    });

    const pushedSliceIds: string[] = [];
    const remote: Record<SyncableTable, Record<string, unknown>[]> = {
      user_settings: [],
      custom_tracks: [],
      custom_modules: [],
      study_sessions: [
        // Linha anterior ao cursor global legado (10:00 < 12:00) que havia sido pulada
        makeSessionRow("sess-missed-10", "u-legacy", "2026-12-07T10:00:00.000Z"),
      ],
      study_time_slices: [],
      question_attempts: [],
      review_items: [],
      solved_questions: [
        {
          id: "sq-legacy-thumb",
          user_id: "u-legacy",
          subject_id: "matematica-financeira",
          user_prompt: "Taxa equivalente",
          user_notes: "minha nota local",
          extracted_question: "Converta taxa mensal para anual",
          direct_answer: "12,68%",
          confidence: "alta",
          steps_json: ["(1,01)^12 - 1"],
          trap_or_rule: "Juros compostos usam potência.",
          saved_as_flashcard: false,
          created_at: "2026-12-07T09:00:00.000Z",
          updated_at: "2026-12-07T11:00:00.000Z",
          deleted_at: null,
          synced_at: "2026-12-07T11:00:00.000Z",
        },
      ],
    };

    const transport: CloudSyncTransport = {
      async upsertRows(table, rows) {
        for (const r of rows) {
          if (table === "study_time_slices") pushedSliceIds.push(String(r.id));
        }
      },
      async pullSince(table, userId, cursorIso) {
        return remote[table].filter((r) => {
          if (r.user_id !== userId) return false;
          if (!cursorIso) return true;
          return String(r.synced_at) >= cursorIso;
        });
      },
    };

    const result = await syncWithCloud(store, transport, "u-legacy");
    expect(result.ok).toBe(true);
    expect(pushedSliceIds).toContain("slice-pending-outbox");
    expect(await store.readOutbox()).toHaveLength(0);

    const sessions = (await store.getSessions()).map((s) => s.id).sort();
    expect(sessions).toEqual(["sess-local-kept", "sess-missed-10"]);

    const solved = (await store.getSolvedQuestions()).find((s) => s.id === "sq-legacy-thumb");
    expect(solved?.localThumbnailDataUrl).toBe("data:image/jpeg;base64,LEGACY_THUMB");
    expect(await store.getSyncCursor()).toBeNull();
    expect((await store.getSyncCursors()).study_sessions).toBe("2026-12-07T10:00:00.000Z");
  });

  it("isola cursores entre contas, lida com tabelas vazias e mantém idempotência", async () => {
    const alice = createLocalStore("user:alice");
    const bob = createLocalStore("user:bob");
    const mock = createMockSupabaseClient({
      study_sessions: [
        makeSessionRow("sess-alice-1", "alice", "2026-12-07T10:00:00.000Z"),
        makeSessionRow("sess-bob-1", "bob", "2026-12-07T15:00:00.000Z"),
      ],
    });
    const transport = createSupabaseSyncTransport(mock.client);

    const resAlice1 = await syncWithCloud(alice, transport, "alice");
    expect(resAlice1.ok).toBe(true);
    expect((await alice.getSessions()).map((s) => s.id)).toEqual(["sess-alice-1"]);
    expect(await bob.getSessions()).toEqual([]);

    const resBob1 = await syncWithCloud(bob, transport, "bob");
    expect(resBob1.ok).toBe(true);
    expect((await bob.getSessions()).map((s) => s.id)).toEqual(["sess-bob-1"]);

    expect((await alice.getSyncCursors()).study_sessions).toBe("2026-12-07T10:00:00.000Z");
    expect((await alice.getSyncCursors()).study_time_slices).toBeNull();
    expect((await bob.getSyncCursors()).study_sessions).toBe("2026-12-07T15:00:00.000Z");

    // Repetir sync não duplica registros
    const resAlice2 = await syncWithCloud(alice, transport, "alice");
    expect(resAlice2.ok).toBe(true);
    expect(await alice.getSessions()).toHaveLength(1);
  });

  it("pagina volumes >1000 linhas no Supabase, ordena deterministicamente, inclui mesmo synced_at no limite e preserva microssegundos", async () => {
    const store = createLocalStore("user:supabase-pagination-micros");
    const initialSlices: Record<string, unknown>[] = [];
    for (let i = 0; i < 1004; i++) {
      // Linhas 997..1003 compartilham exatamente o mesmo microssegundo atravessando a fronteira de página 1000
      const ts =
        i >= 997
          ? "2026-12-07T10:00:00.123456+00:00"
          : `2026-12-07T09:00:${String(Math.floor(i / 60)).padStart(2, "0")}.${String(i % 60).padStart(2, "0")}0000+00:00`;
      initialSlices.push(makeSliceRow(`sl-${String(i).padStart(4, "0")}`, "u-page", ts));
    }

    const mock = createMockSupabaseClient({
      study_time_slices: initialSlices,
    });
    const transport = createSupabaseSyncTransport(mock.client);

    const cycle1 = await syncWithCloud(store, transport, "u-page");
    expect(cycle1.ok).toBe(true);
    expect(await store.getTimeSlices()).toHaveLength(1004);

    // Verifica ordenação determinística (synced_at + user_id/id)
    const settingsQuery = mock.queryLogs.find((q) => q.table === "user_settings");
    expect(settingsQuery?.orders).toEqual([
      { column: "synced_at", ascending: true },
      { column: "user_id", ascending: true },
    ]);
    const sliceQueriesCycle1 = mock.queryLogs.filter((q) => q.table === "study_time_slices");
    expect(sliceQueriesCycle1.length).toBeGreaterThanOrEqual(2);
    expect(sliceQueriesCycle1[0].orders).toEqual([
      { column: "synced_at", ascending: true },
      { column: "id", ascending: true },
    ]);

    // Adiciona uma linha com o MESMO microssegundo (.123456) e outra 1 microssegundo depois (.123457)
    mock.tables.study_time_slices.push(
      makeSliceRow("sl-1004-same-us", "u-page", "2026-12-07T10:00:00.123456+00:00"),
      makeSliceRow("sl-1005-next-us", "u-page", "2026-12-07T10:00:00.123457+00:00")
    );

    const logsBeforeCycle2 = mock.queryLogs.length;
    const cycle2 = await syncWithCloud(store, transport, "u-page");
    expect(cycle2.ok).toBe(true);

    const cycle2SliceQueries = mock.queryLogs
      .slice(logsBeforeCycle2)
      .filter((q) => q.table === "study_time_slices");
    expect(cycle2SliceQueries[0]?.gtes).toContainEqual([
      "synced_at",
      "2026-12-07T10:00:00.123456+00:00",
    ]);

    const ids = new Set((await store.getTimeSlices()).map((s) => s.id));
    expect(ids.size).toBe(1006);
    expect(ids.has("sl-1004-same-us")).toBe(true);
    expect(ids.has("sl-1005-next-us")).toBe(true);
  });

  it("divide páginas pequenas por chave (synced_at, id) preservando empates, IDs textuais e mesmo timestamp no próximo ciclo", async () => {
    const store = createLocalStore("user:keyset-small-page");
    const mock = createMockSupabaseClient({
      user_settings: [
        {
          user_id: "u-small",
          daily_goal_minutes: 90,
          block_duration_minutes: 25,
          active_track_id: "bancario-comercial",
          theme: "dark",
          updated_at: "2026-12-07T09:59:00.000000+00:00",
          synced_at: "2026-12-07T09:59:00.000000+00:00",
        },
      ],
      study_time_slices: [
        makeSliceRow("sl-d,4(x)", "u-small", "2026-12-07T10:00:00.123456+00:00"),
        makeSliceRow("sl-b,2(y)", "u-small", "2026-12-07T10:00:00.123456+00:00"),
        makeSliceRow("sl-a", "u-small", "2026-12-07T10:00:00.000001+00:00"),
        makeSliceRow("sl-e", "u-small", "2026-12-07T10:00:01.000000+00:00"),
        makeSliceRow("sl-c.3", "u-small", "2026-12-07T10:00:00.123456+00:00"),
      ],
    });
    const transport = createSupabaseSyncTransport(mock.client, { pageSize: 2 });

    const c1 = await syncWithCloud(store, transport, "u-small");
    expect(c1.ok).toBe(true);
    expect((await store.getSettings()).dailyGoalMinutes).toBe(90);
    expect((await store.getSyncCursors()).user_settings).toBe("2026-12-07T09:59:00.000000+00:00");
    expect((await store.getTimeSlices()).map((r) => r.id)).toEqual([
      "sl-a",
      "sl-b,2(y)",
      "sl-c.3",
      "sl-d,4(x)",
      "sl-e",
    ]);

    const sliceQueries = mock.queryLogs.filter((q) => q.table === "study_time_slices");
    expect(sliceQueries.every((q) => q.ranges.length === 0)).toBe(true);
    expect(
      sliceQueries.some(
        (q) =>
          q.eqs.some(([c, v]) => c === "synced_at" && v === "2026-12-07T10:00:00.123456+00:00") &&
          q.gts.some(([c, v]) => c === "id" && v === "sl-b,2(y)")
      )
    ).toBe(true);

    // Nova linha com o MESMO synced_at da marca persistida precisa chegar na rodada seguinte
    mock.tables.study_time_slices.push(
      makeSliceRow("sl-f-tie", "u-small", "2026-12-07T10:00:01.000000+00:00")
    );
    const c2 = await syncWithCloud(store, transport, "u-small");
    expect(c2.ok).toBe(true);
    expect((await store.getTimeSlices()).map((r) => r.id)).toEqual([
      "sl-a",
      "sl-b,2(y)",
      "sl-c.3",
      "sl-d,4(x)",
      "sl-e",
      "sl-f-tie",
    ]);
  });

  it("regressão paginação: mover A(t10) para t13 entre páginas não pula B(t11) e mantém idempotência", async () => {
    const store = createLocalStore("user:keyset-move-forward");
    let movedA = false;
    const mock = createMockSupabaseClient(
      {
        study_sessions: [
          makeSessionRow("A", "u-move", "2026-12-07T10:00:10.000000+00:00"),
          makeSessionRow("B", "u-move", "2026-12-07T10:00:11.000000+00:00"),
          makeSessionRow("C", "u-move", "2026-12-07T10:00:12.000000+00:00"),
        ],
      },
      {
        onAfterPage({ table, rows, tables }) {
          if (table === "study_sessions" && !movedA && rows.some((r) => r.id === "A")) {
            movedA = true;
            const rowA = tables.study_sessions.find((r) => r.id === "A");
            if (rowA) {
              rowA.synced_at = "2026-12-07T10:00:13.000000+00:00";
              rowA.updated_at = "2026-12-07T10:00:13.000000+00:00";
              rowA.target_minutes = 30;
            }
          }
        },
      }
    );
    const transport = createSupabaseSyncTransport(mock.client, { pageSize: 1 });

    const c1 = await syncWithCloud(store, transport, "u-move");
    expect(c1.ok).toBe(true);

    const sessionsAfterC1 = await store.getSessions();
    expect(sessionsAfterC1.map((s) => s.id).sort()).toEqual(["A", "B", "C"]);
    expect(sessionsAfterC1.find((s) => s.id === "A")?.targetMinutes).toBe(30);
    expect((await store.getSyncCursors()).study_sessions).toBe("2026-12-07T10:00:13.000000+00:00");

    // Próximo ciclo re-lê inclusivamente t13 sem duplicar nem perder B
    const c2 = await syncWithCloud(store, transport, "u-move");
    expect(c2.ok).toBe(true);
    expect((await store.getSessions()).map((s) => s.id).sort()).toEqual(["A", "B", "C"]);
  });

  it("continua paginando quando o teto do servidor é menor que pageSize e não avança cursor se a 2ª página falhar", async () => {
    const store = createLocalStore("user:server-cap-and-page2-fail");
    await store.setTableSyncCursor("study_sessions", "2026-12-07T10:00:09.000000+00:00");

    // 1. Falha na 2ª chamada de study_sessions (1ª página retorna 1 linha pelo teto do servidor; 2ª falha)
    const failingMock = createMockSupabaseClient(
      {
        study_sessions: [
          makeSessionRow("s-10", "u-cap", "2026-12-07T10:00:10.000000+00:00"),
          makeSessionRow("s-11", "u-cap", "2026-12-07T10:00:11.000000+00:00"),
          makeSessionRow("s-12", "u-cap", "2026-12-07T10:00:12.000000+00:00"),
        ],
      },
      {
        serverMaxRows: 1,
        failOnTablePage: { table: "study_sessions", callNumber: 2 },
      }
    );
    const failingTransport = createSupabaseSyncTransport(failingMock.client, { pageSize: 500 });
    const failed = await syncWithCloud(store, failingTransport, "u-cap");
    expect(failed.ok).toBe(false);
    expect(await store.getSessions()).toHaveLength(0);
    expect((await store.getSyncCursors()).study_sessions).toBe("2026-12-07T10:00:09.000000+00:00");

    // 2. Retry sem erro, mantendo teto do servidor = 2 abaixo de pageSize = 500, traz todas as 5 linhas
    const recoveryMock = createMockSupabaseClient(
      {
        study_sessions: [
          makeSessionRow("s-10a", "u-cap", "2026-12-07T10:00:10.000000+00:00"),
          makeSessionRow("s-10b", "u-cap", "2026-12-07T10:00:10.000000+00:00"),
          makeSessionRow("s-10c", "u-cap", "2026-12-07T10:00:10.000000+00:00"),
          makeSessionRow("s-11", "u-cap", "2026-12-07T10:00:11.000000+00:00"),
          makeSessionRow("s-12", "u-cap", "2026-12-07T10:00:12.000000+00:00"),
        ],
      },
      { serverMaxRows: 2 }
    );
    const okTransport = createSupabaseSyncTransport(recoveryMock.client, { pageSize: 500 });
    const recovered = await syncWithCloud(store, okTransport, "u-cap");
    expect(recovered.ok).toBe(true);
    expect((await store.getSessions()).map((s) => s.id)).toEqual([
      "s-10a",
      "s-10b",
      "s-10c",
      "s-11",
      "s-12",
    ]);
    expect((await store.getSyncCursors()).study_sessions).toBe("2026-12-07T10:00:12.000000+00:00");
  });
});
