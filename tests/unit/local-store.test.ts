import { describe, expect, it } from "vitest";
import { createLocalStore } from "@/storage/local-store";
import type { StudyTimeSlice } from "@/domain/types";

describe("LocalStore (IndexedDB + fallback + isolamento de escopo)", () => {
  it("isola completamente os dados de guest e user:<id> e enfileira mutações na outbox", async () => {
    const guest = createLocalStore("guest");
    const user = createLocalStore("user:user-123");

    const slice: StudyTimeSlice = {
      id: "slice-guest-1",
      sourceType: "block",
      sessionId: "sess-1",
      studyDate: "2026-12-04",
      activeSeconds: 600,
      createdAt: "2026-12-04T10:00:00.000Z",
    };

    await guest.appendTimeSlice(slice);

    expect((await guest.getTimeSlices()).map((s) => s.id)).toContain("slice-guest-1");
    expect((await user.getTimeSlices()).map((s) => s.id)).not.toContain("slice-guest-1");

    const outbox = await guest.readOutbox();
    expect(outbox.some((entry) => entry.entityId === "slice-guest-1" && entry.table === "study_time_slices")).toBe(true);
  });

  it("serializa mutações concorrentes na outbox sem perder nenhum registro (Important #1)", async () => {
    const store = createLocalStore("user:concurrent-outbox");
    const nowIso = "2026-12-04T12:00:00.000Z";

    await Promise.all([
      store.appendTimeSlice({
        id: "conc-slice-1",
        sourceType: "block",
        sessionId: "conc-sess-1",
        studyDate: "2026-12-04",
        activeSeconds: 15,
        createdAt: nowIso,
      }),
      store.upsertSession({
        id: "conc-sess-1",
        sessionType: "module",
        trackId: "bancario-comercial",
        subjectId: "conhecimentos-bancarios",
        moduleId: "cb-mod-1",
        status: "in_progress",
        targetMinutes: 20,
        activeSeconds: 15,
        currentStage: "theory",
        stageIndex: 0,
        itemSnapshot: { theoryCardIds: [], questionIds: [], flashcardIds: [] },
        startedAt: nowIso,
        completedAt: null,
        updatedAt: nowIso,
      }),
      store.appendTimeSlice({
        id: "conc-slice-2",
        sourceType: "block",
        sessionId: "conc-sess-1",
        studyDate: "2026-12-04",
        activeSeconds: 15,
        createdAt: nowIso,
      }),
    ]);

    const outbox = await store.readOutbox();
    const ids = outbox.map((e) => e.entityId);
    expect(ids).toContain("conc-slice-1");
    expect(ids).toContain("conc-slice-2");
    expect(ids).toContain("conc-sess-1");
  });

  it("mescla dados guest em user:<id> sem duplicar registros já existentes", async () => {
    const guest = createLocalStore("guest");
    const userId = "user-merge-1";
    const slice: StudyTimeSlice = {
      id: "slice-merge-1",
      sourceType: "review",
      sessionId: null,
      studyDate: "2026-12-04",
      activeSeconds: 300,
      createdAt: "2026-12-04T12:00:00.000Z",
    };

    await guest.appendTimeSlice(slice);
    const mergedCount = await guest.mergeGuestIntoUser(userId);
    expect(mergedCount).toBeGreaterThanOrEqual(1);

    const user = createLocalStore(`user:${userId}`);
    const slices = await user.getTimeSlices();
    expect(slices.filter((s) => s.id === "slice-merge-1")).toHaveLength(1);

    // Chamar merge de novo não duplica
    await guest.mergeGuestIntoUser(userId);
    const slicesAfterSecond = await user.getTimeSlices();
    expect(slicesAfterSecond.filter((s) => s.id === "slice-merge-1")).toHaveLength(1);
  });

  it("usa fallback localStorage quando indexedDB está indisponível", async () => {
    const originalIdb = globalThis.indexedDB;
    // @ts-expect-error simulando ambiente sem IndexedDB
    globalThis.indexedDB = undefined;
    try {
      const store = createLocalStore("user:fallback-test");
      await store.saveSettings({
        dailyGoalMinutes: 150,
        blockDurationMinutes: 25,
        activeTrackId: "bancario-comercial",
        theme: "dark",
        updatedAt: "2026-12-04T15:00:00.000Z",
      });
      const loaded = await store.getSettings();
      expect(loaded.dailyGoalMinutes).toBe(150);
      expect(loaded.theme).toBe("dark");
    } finally {
      globalThis.indexedDB = originalIdb;
    }
  });
});
