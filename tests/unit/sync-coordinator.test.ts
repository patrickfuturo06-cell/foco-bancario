import { describe, expect, it } from "vitest";
import { createLocalStore } from "@/storage/local-store";
import { syncWithCloud, type CloudSyncTransport } from "@/sync/sync-coordinator";
import type { SolvedQuestion, StudyTimeSlice } from "@/domain/types";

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
