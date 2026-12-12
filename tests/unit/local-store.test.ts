import { describe, expect, it, vi } from "vitest";
import { compareTimestamps, createLocalStore, parseTimestampNs } from "@/storage/local-store";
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

  it("impede gravar tentativa duplicada para a mesma questão na mesma sessão e preserva a existente", async () => {
    const store = createLocalStore("user:dedupe-attempts");

    await store.appendQuestionAttempt({
      id: "att-original",
      sessionId: "sess-dup-1",
      moduleId: "cb-mod-1",
      questionId: "cb-mod-1-q1",
      selectedOption: 1,
      isCorrect: false,
      answeredAt: "2026-12-07T10:00:00.000Z",
    });

    await store.appendQuestionAttempt({
      id: "att-duplicate-new-id",
      sessionId: "sess-dup-1",
      moduleId: "cb-mod-1",
      questionId: "cb-mod-1-q1",
      selectedOption: 2,
      isCorrect: true,
      answeredAt: "2026-12-07T10:05:00.000Z",
    });

    await store.appendQuestionAttempt({
      id: "att-other-session",
      sessionId: "sess-dup-2",
      moduleId: "cb-mod-1",
      questionId: "cb-mod-1-q1",
      selectedOption: 2,
      isCorrect: true,
      answeredAt: "2026-12-07T10:10:00.000Z",
    });

    const attempts = await store.getQuestionAttempts();
    const sess1Attempts = attempts.filter((a) => a.sessionId === "sess-dup-1");
    expect(sess1Attempts).toHaveLength(1);
    expect(sess1Attempts[0].id).toBe("att-original");
    expect(sess1Attempts[0].selectedOption).toBe(1);
    expect(attempts.filter((a) => a.sessionId === "sess-dup-2")).toHaveLength(1);

    const outbox = await store.readOutbox();
    expect(outbox.some((e) => e.entityId === "att-duplicate-new-id")).toBe(false);
  });

  it("propaga erro ao chamador sem gerar rejeição secundária na fila serializada e mantém a fila operante", async () => {
    const store = createLocalStore("user:queue-rejection");
    // Garante inicialização do object store antes de injetar erro no put
    await store.getQuestionAttempts();

    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => {
      unhandled.push(reason);
    };
    process.on("unhandledRejection", onUnhandled);

    const putSpy = vi
      .spyOn(IDBObjectStore.prototype, "put")
      .mockImplementationOnce(() => {
        throw new DOMException("Quota exceeded", "QuotaExceededError");
      });

    try {
      await expect(
        store.appendQuestionAttempt({
          id: "att-fail-once",
          sessionId: "sess-queue-1",
          moduleId: "cb-mod-1",
          questionId: "cb-m1-q1",
          selectedOption: 1,
          isCorrect: true,
          answeredAt: "2026-12-07T11:00:00.000Z",
        })
      ).rejects.toThrow(/Quota exceeded/i);

      await new Promise((r) => setTimeout(r, 20));
      expect(unhandled).toHaveLength(0);

      // Fila continua operante após a falha
      const inserted = await store.appendQuestionAttempt({
        id: "att-after-fail",
        sessionId: "sess-queue-1",
        moduleId: "cb-mod-1",
        questionId: "cb-m1-q1",
        selectedOption: 1,
        isCorrect: true,
        answeredAt: "2026-12-07T11:01:00.000Z",
      });
      expect(inserted).toBe(true);
      const saved = await store.getQuestionAttempts();
      expect(saved.map((a) => a.id)).toEqual(["att-after-fail"]);
    } finally {
      putSpy.mockRestore();
      process.off("unhandledRejection", onUnhandled);
    }
  });

  it("preserva localThumbnailDataUrl em reaplicações fromSync, mantém fora da outbox e respeita precedência/remoções", async () => {
    const store = createLocalStore("user:solved-thumb-preserve");
    const thumb = "data:image/jpeg;base64,FAKE_LOCAL_THUMB_123";

    await store.upsertSolvedQuestion({
      id: "sq-thumb-1",
      subjectId: "matematica-financeira",
      userPrompt: "Juros simples",
      userNotes: "minha anotação local",
      extractedQuestion: "Calcule J = C * i * t",
      directAnswer: "R$ 200,00",
      confidence: "alta",
      steps: ["J = 1000 * 0.1 * 2"],
      trapOrRule: "Mesma unidade de taxa e prazo.",
      savedAsFlashcard: false,
      localThumbnailDataUrl: thumb,
      createdAt: "2026-12-07T10:00:00.000Z",
      updatedAt: "2026-12-07T10:00:00.000Z",
      deletedAt: null,
    });

    // Miniatura nunca vai para a fila de envio (outbox)
    const outbox = await store.readOutbox();
    const sqOutbox = outbox.find((e) => e.table === "solved_questions" && e.entityId === "sq-thumb-1");
    expect(sqOutbox).toBeDefined();
    expect("localThumbnailDataUrl" in (sqOutbox?.payload ?? {})).toBe(false);

    // 1. Pull de reconciliação sem miniatura e com updatedAt igual não pode apagar a miniatura local
    await store.upsertSolvedQuestion(
      {
        id: "sq-thumb-1",
        subjectId: "matematica-financeira",
        userPrompt: "Juros simples",
        userNotes: "minha anotação local",
        extractedQuestion: "Calcule J = C * i * t",
        directAnswer: "R$ 200,00",
        confidence: "alta",
        steps: ["J = 1000 * 0.1 * 2"],
        trapOrRule: "Mesma unidade de taxa e prazo.",
        savedAsFlashcard: false,
        createdAt: "2026-12-07T10:00:00.000Z",
        updatedAt: "2026-12-07T10:00:00.000Z",
        deletedAt: null,
      },
      { fromSync: true }
    );
    let stored = (await store.getSolvedQuestions()).find((s) => s.id === "sq-thumb-1");
    expect(stored?.localThumbnailDataUrl).toBe(thumb);

    // 2. Pull mais recente sem miniatura (ex.: outro dispositivo salvou como flashcard) preserva a miniatura local
    await store.upsertSolvedQuestion(
      {
        id: "sq-thumb-1",
        subjectId: "matematica-financeira",
        userPrompt: "Juros simples",
        userNotes: "minha anotação local",
        extractedQuestion: "Calcule J = C * i * t",
        directAnswer: "R$ 200,00",
        confidence: "alta",
        steps: ["J = 1000 * 0.1 * 2"],
        trapOrRule: "Mesma unidade de taxa e prazo.",
        savedAsFlashcard: true,
        createdAt: "2026-12-07T10:00:00.000Z",
        updatedAt: "2026-12-07T11:00:00.000Z",
        deletedAt: null,
      },
      { fromSync: true }
    );
    stored = (await store.getSolvedQuestions()).find((s) => s.id === "sq-thumb-1");
    expect(stored?.savedAsFlashcard).toBe(true);
    expect(stored?.localThumbnailDataUrl).toBe(thumb);

    // 3. Pull atrasado (updatedAt menor) respeita precedência local
    await store.upsertSolvedQuestion(
      {
        id: "sq-thumb-1",
        subjectId: "matematica-financeira",
        userPrompt: "Juros simples",
        userNotes: "nota antiga",
        extractedQuestion: "Calcule J = C * i * t",
        directAnswer: "R$ 200,00",
        confidence: "alta",
        steps: ["J = 1000 * 0.1 * 2"],
        trapOrRule: "Mesma unidade de taxa e prazo.",
        savedAsFlashcard: false,
        createdAt: "2026-12-07T10:00:00.000Z",
        updatedAt: "2026-12-07T09:00:00.000Z",
        deletedAt: null,
      },
      { fromSync: true }
    );
    stored = (await store.getSolvedQuestions()).find((s) => s.id === "sq-thumb-1");
    expect(stored?.savedAsFlashcard).toBe(true);
    expect(stored?.userNotes).toBe("minha anotação local");

    // 4. Remoção sincronizada mais recente é aplicada e não ressuscita em pull anterior
    await store.upsertSolvedQuestion(
      {
        id: "sq-thumb-1",
        subjectId: "matematica-financeira",
        userPrompt: "Juros simples",
        userNotes: "minha anotação local",
        extractedQuestion: "Calcule J = C * i * t",
        directAnswer: "R$ 200,00",
        confidence: "alta",
        steps: ["J = 1000 * 0.1 * 2"],
        trapOrRule: "Mesma unidade de taxa e prazo.",
        savedAsFlashcard: true,
        createdAt: "2026-12-07T10:00:00.000Z",
        updatedAt: "2026-12-07T12:00:00.000Z",
        deletedAt: "2026-12-07T12:00:00.000Z",
      },
      { fromSync: true }
    );
    await store.upsertSolvedQuestion(
      {
        id: "sq-thumb-1",
        subjectId: "matematica-financeira",
        userPrompt: "Juros simples",
        userNotes: "minha anotação local",
        extractedQuestion: "Calcule J = C * i * t",
        directAnswer: "R$ 200,00",
        confidence: "alta",
        steps: ["J = 1000 * 0.1 * 2"],
        trapOrRule: "Mesma unidade de taxa e prazo.",
        savedAsFlashcard: true,
        createdAt: "2026-12-07T10:00:00.000Z",
        updatedAt: "2026-12-07T11:30:00.000Z",
        deletedAt: null,
      },
      { fromSync: true }
    );
    stored = (await store.getSolvedQuestions()).find((s) => s.id === "sq-thumb-1");
    expect(stored?.deletedAt).toBe("2026-12-07T12:00:00.000Z");

    // fromSync não gera entradas na outbox
    expect(await store.readOutbox()).toHaveLength(1);
  });

  it("preserva precisão em microssegundos na comparação de timestamps e isola cursores por tabela entre usuários", async () => {
    expect(parseTimestampNs("2026-12-07T10:00:00.123456Z")).not.toBeNull();
    expect(
      compareTimestamps(
        "2026-12-07T10:00:00.123457+00:00",
        "2026-12-07T10:00:00.123456+00:00"
      )
    ).toBe(1);
    expect(
      compareTimestamps(
        "2026-12-07 10:00:00.0005+00",
        "2026-12-07T10:00:00.000500Z"
      )
    ).toBe(0);
    expect(
      compareTimestamps(
        "2026-12-07T10:00:00.000001-03:00",
        "2026-12-07T13:00:00.000000Z"
      )
    ).toBe(1);

    const storeA = createLocalStore("user:cursor-scope-a");
    const storeB = createLocalStore("user:cursor-scope-b");

    await storeA.setSyncCursor("2026-12-07T08:00:00.000Z");
    await storeA.setTableSyncCursor("study_sessions", "2026-12-07T09:00:00.123456Z");
    await storeB.setTableSyncCursor("study_sessions", "2026-12-07T11:00:00.000001Z");

    expect(await storeA.getSyncCursors()).toEqual({
      study_sessions: "2026-12-07T09:00:00.123456Z",
    });
    expect(await storeB.getSyncCursors()).toEqual({
      study_sessions: "2026-12-07T11:00:00.000001Z",
    });

    await storeA.clearLegacySyncCursor();
    expect(await storeA.getSyncCursor()).toBeNull();
    expect(await storeA.getSyncCursors()).toEqual({
      study_sessions: "2026-12-07T09:00:00.123456Z",
    });
  });
});

it("não reabre uma sessão concluída nem enfileira um checkpoint antigo", async()=>{
  const store=createLocalStore("user:session-versions");
  const session={
    id:"block", sessionType:"module" as const, trackId:"bank",subjectId:"subject",moduleId:"lesson",
    status:"completed" as const, targetMinutes:20 as const, activeSeconds:36,currentStage:"questions" as const,stageIndex:2,
    itemSnapshot:{theoryCardIds:[],questionIds:["q1","q2"],flashcardIds:[]},
    startedAt:"2026-12-12T11:00:00Z",completedAt:"2026-12-12T11:01:00Z",updatedAt:"2026-12-12T11:01:00Z"
  };
  await store.upsertSession(session);
  await store.upsertSession({...session,status:"in_progress",updatedAt:"2026-12-12T11:30:00Z"});
  await store.upsertSession({...session,activeSeconds:0,updatedAt:"2026-12-12T10:00:00Z"});
  expect((await store.readOutbox())[0].payload).toMatchObject({status:"completed",activeSeconds:36});
  expect(await store.getSessions()).toEqual([session]);
});
