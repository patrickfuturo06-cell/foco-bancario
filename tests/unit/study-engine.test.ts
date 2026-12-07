import { describe, expect, it } from "vitest";
import {
  buildSessionSnapshot,
  calculateDailyStats,
  calculateSubjectMastery,
  pickNextRecommendation,
  sliceElapsedSecondsByLocalDay,
} from "@/domain/study-engine";
import type {
  Module,
  QuestionAttempt,
  ReviewItem,
  StudySession,
  StudyTimeSlice,
  Track,
  UserSettings,
} from "@/domain/types";

const sampleTrack: Track = {
  id: "bancario-comercial",
  name: "Bancário Comercial — Cesgranrio",
  description: "BB, Caixa e BASA",
  source: "curated",
  subjects: [
    { id: "cb", name: "Conhecimentos Bancários", weight: 3, colorToken: "orange" },
    { id: "vn", name: "Vendas e Negociação", weight: 3, colorToken: "amber" },
    { id: "pt", name: "Língua Portuguesa", weight: 2, colorToken: "stone" },
    { id: "mf", name: "Matemática Financeira", weight: 2, colorToken: "emerald" },
    { id: "inf", name: "Informática", weight: 1, colorToken: "sky" },
    { id: "at", name: "Atualidades do Mercado", weight: 1, colorToken: "violet" },
  ],
};

function makeModule(subjectId: string, index: number): Module {
  const id = `${subjectId}-mod-${index}`;
  return {
    id,
    trackId: sampleTrack.id,
    subjectId,
    title: `Módulo ${index} de ${subjectId}`,
    order: index,
    source: "curated",
    theoryCards: [
      { id: `${id}-t1`, title: "Conceito 1", body: "Resumo objetivo 1.", examTrap: "Pegadinha 1" },
      { id: `${id}-t2`, title: "Conceito 2", body: "Resumo objetivo 2.", examTrap: "Pegadinha 2" },
      { id: `${id}-t3`, title: "Conceito 3", body: "Resumo objetivo 3.", examTrap: "Pegadinha 3" },
    ],
    questions: [1, 2, 3, 4, 5].map((q) => ({
      id: `${id}-q${q}`,
      statement: `Enunciado ${id} questão ${q}`,
      options: ["A", "B", "C", "D", "E"] as [string, string, string, string, string],
      correctIndex: (q - 1) % 5,
      explanation: `Explicação ${q}`,
    })),
    flashcards: [1, 2, 3, 4].map((f) => ({
      id: `${id}-f${f}`,
      front: `Frente ${id} ${f}`,
      back: `Verso ${id} ${f}`,
    })),
  };
}

const allModules: Module[] = sampleTrack.subjects.flatMap((s) => [
  makeModule(s.id, 1),
  makeModule(s.id, 2),
  makeModule(s.id, 3),
]);

const defaultSettings: UserSettings = {
  dailyGoalMinutes: 120,
  blockDurationMinutes: 20,
  activeTrackId: sampleTrack.id,
  theme: "light",
  updatedAt: "2026-12-04T10:00:00.000Z",
};

describe("Study Engine", () => {
  it("intercala matérias evitando repetir a matéria do bloco anterior e prioriza peso 3", () => {
    const first = pickNextRecommendation({
      track: sampleTrack,
      modules: allModules,
      sessions: [],
      attempts: [],
      reviews: [],
      nowIso: "2026-12-04T12:00:00.000Z",
    });
    expect(["cb", "vn"]).toContain(first.subjectId);
    expect(first.sessionType).toBe("module");

    const completedFirst: StudySession = {
      id: "sess-1",
      sessionType: "module",
      trackId: sampleTrack.id,
      subjectId: first.subjectId,
      moduleId: first.moduleId,
      status: "completed",
      targetMinutes: 20,
      activeSeconds: 1200,
      currentStage: "flashcards",
      stageIndex: 3,
      itemSnapshot: { theoryCardIds: [], questionIds: [], flashcardIds: [] },
      startedAt: "2026-12-04T12:00:00.000Z",
      completedAt: "2026-12-04T12:20:00.000Z",
      updatedAt: "2026-12-04T12:20:00.000Z",
    };

    const second = pickNextRecommendation({
      track: sampleTrack,
      modules: allModules,
      sessions: [completedFirst],
      attempts: [],
      reviews: [],
      nowIso: "2026-12-04T12:25:00.000Z",
    });
    expect(second.subjectId).not.toBe(first.subjectId);
  });

  it("Review Focus #1: gera bloco review_mix válido quando todos os 18 módulos curados foram concluídos", () => {
    const completedAll: StudySession[] = allModules.map((mod, idx) => ({
      id: `sess-${idx}`,
      sessionType: "module",
      trackId: sampleTrack.id,
      subjectId: mod.subjectId,
      moduleId: mod.id,
      status: "completed",
      targetMinutes: 20,
      activeSeconds: 1200,
      currentStage: "flashcards",
      stageIndex: 3,
      itemSnapshot: {
        theoryCardIds: mod.theoryCards.map((t) => t.id),
        questionIds: mod.questions.map((q) => q.id),
        flashcardIds: mod.flashcards.map((f) => f.id),
      },
      startedAt: `2026-12-01T10:${String(idx).padStart(2, "0")}:00.000Z`,
      completedAt: `2026-12-01T10:${String(idx + 1).padStart(2, "0")}:00.000Z`,
      updatedAt: `2026-12-01T10:${String(idx + 1).padStart(2, "0")}:00.000Z`,
    }));

    const wrongAttempt: QuestionAttempt = {
      id: "att-1",
      sessionId: "sess-0",
      moduleId: "cb-mod-1",
      questionId: "cb-mod-1-q1",
      selectedOption: 4,
      isCorrect: false,
      answeredAt: "2026-12-01T10:05:00.000Z",
    };

    const rec = pickNextRecommendation({
      track: sampleTrack,
      modules: allModules,
      sessions: completedAll,
      attempts: [wrongAttempt],
      reviews: [],
      nowIso: "2026-12-04T12:00:00.000Z",
    });

    expect(rec.sessionType).toBe("review_mix");
    expect(rec.moduleId).toBeNull();

    const snapshot = buildSessionSnapshot(rec, allModules, [], [wrongAttempt], 20);
    expect(snapshot.theoryCardIds.length).toBe(0);
    expect(snapshot.questionIds.length).toBeGreaterThanOrEqual(5);
    expect(snapshot.flashcardIds.length).toBeGreaterThanOrEqual(4);
  });

  it("adapta carga do bloco para 15, 20 e 30 minutos", () => {
    const rec = pickNextRecommendation({
      track: sampleTrack,
      modules: allModules,
      sessions: [],
      attempts: [],
      reviews: [],
      nowIso: "2026-12-04T12:00:00.000Z",
    });

    const snap15 = buildSessionSnapshot(rec, allModules, [], [], 15);
    expect(snap15.theoryCardIds.length).toBeLessThanOrEqual(3);
    expect(snap15.questionIds.length).toBe(3);
    expect(snap15.flashcardIds.length).toBe(3);

    const snap20 = buildSessionSnapshot(rec, allModules, [], [], 20);
    expect(snap20.questionIds.length).toBe(5);
    expect(snap20.flashcardIds.length).toBe(4);

    const snap30 = buildSessionSnapshot(rec, allModules, [], [], 30);
    expect(snap30.questionIds.length).toBeGreaterThan(5);
    expect(snap30.flashcardIds.length).toBeGreaterThanOrEqual(4);
  });

  it("Review Focus #2: divide segundos ativos corretamente na virada da meia-noite", () => {
    const start = new Date(2026, 11, 3, 23, 50, 0).toISOString();
    const end = new Date(2026, 11, 4, 0, 10, 0).toISOString();

    const slices = sliceElapsedSecondsByLocalDay(start, end, 900);
    expect(slices).toHaveLength(2);
    expect(slices[0].studyDate).toBe("2026-12-03");
    expect(slices[1].studyDate).toBe("2026-12-04");
    expect(slices[0].activeSeconds + slices[1].activeSeconds).toBe(900);
    expect(slices[0].activeSeconds).toBe(450);
    expect(slices[1].activeSeconds).toBe(450);
  });

  it("soma fatias parciais de blocos pausados e /revisao e aplica Dia de Resgate e constância", () => {
    const slices: StudyTimeSlice[] = [
      {
        id: "sl-1",
        sourceType: "block",
        sessionId: "sess-paused",
        studyDate: "2026-12-03",
        activeSeconds: 960, // 16 min -> Dia de Resgate ontem
        createdAt: "2026-12-03T20:00:00.000Z",
      },
      {
        id: "sl-2",
        sourceType: "block",
        sessionId: "sess-today-paused",
        studyDate: "2026-12-04",
        activeSeconds: 600, // 10 min bloco pausado
        createdAt: "2026-12-04T09:00:00.000Z",
      },
      {
        id: "sl-3",
        sourceType: "review",
        sessionId: null,
        studyDate: "2026-12-04",
        activeSeconds: 360, // 6 min revisão -> total 16 min hoje
        createdAt: "2026-12-04T12:00:00.000Z",
      },
    ];

    const stats = calculateDailyStats(slices, [], defaultSettings, "2026-12-04");
    expect(stats.todayMinutes).toBe(16);
    expect(stats.rescueDayMet).toBe(true);
    expect(stats.fullGoalMet).toBe(false);
    expect(stats.streakDays).toBe(2);
    expect(stats.estimatedBlocksRemaining).toBe(6);
  });

  it("calcula domínio real por matéria combinando módulos vistos e acertos", () => {
    const attempts: QuestionAttempt[] = [
      { id: "a1", sessionId: "s1", moduleId: "cb-mod-1", questionId: "cb-mod-1-q1", selectedOption: 0, isCorrect: true, answeredAt: "2026-12-04T10:00:00.000Z" },
      { id: "a2", sessionId: "s1", moduleId: "cb-mod-1", questionId: "cb-mod-1-q2", selectedOption: 0, isCorrect: false, answeredAt: "2026-12-04T10:01:00.000Z" },
    ];
    const reviews: ReviewItem[] = [];
    const mastery = calculateSubjectMastery("cb", allModules, attempts, reviews);
    expect(mastery.totalModules).toBe(3);
    expect(mastery.accuracyPercent).toBe(50);
    expect(mastery.masteryPercent).toBeGreaterThan(0);
    expect(mastery.masteryPercent).toBeLessThan(100);
  });
});
