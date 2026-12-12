import { describe, expect, it } from "vitest";
import { rateReviewItem } from "@/domain/sm2";
import {
  buildSessionSnapshot,
  calculateDailyStats,
  calculateSubjectMastery,
  createBlockPlan,
  formatGoalDuration,
  getUniqueSessionAttempts,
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
  const nowIso = "2026-12-12T12:00:00Z";
  const input = { track: sampleTrack, modules: allModules, sessions: [], attempts: [], reviews: [], nowIso };

  it.each([15, 20] as const)("cobre toda a trilha em 60 blocos de %i min mesmo com erros recorrentes", (duration) => {
    const sessions: StudySession[] = [];
    const attempts: QuestionAttempt[] = [];
    const reviews = new Map<string, ReviewItem>();
    for (let i = 0; i < 60; i++) {
      const time = new Date(Date.UTC(2026, 11, 12 + Math.floor(i / 6), 10, (i % 6) * duration)).toISOString();
      const { recommendation: rec, snapshot } = createBlockPlan({
        ...input, nowIso: time, sessions, attempts, reviews: [...reviews.values()], duration,
      });
      sessions.push({
        ...rec, id: String(i), status: "completed", targetMinutes: duration, activeSeconds: duration * 60,
        currentStage: "flashcards", stageIndex: 0, itemSnapshot: snapshot,
        startedAt: time, completedAt: time, updatedAt: time,
      });
      snapshot.questionIds.forEach((questionId, j) => {
        const moduleId = allModules.find(m => m.questions.some(q => q.id === questionId))!.id;
        const isCorrect = j < snapshot.questionIds.length - 2;
        attempts.push({ id: i + "-" + j, sessionId: String(i), moduleId, questionId, selectedOption: 1, isCorrect, answeredAt: time });
        if (!isCorrect) {
          reviews.set(questionId, rateReviewItem(reviews.get(questionId) ?? null, {
            itemId: questionId, moduleId, subjectId: rec.subjectId, itemType: "question",
          }, "again", time));
        }
      });
    }
    expect(new Set(sessions.map(s => s.moduleId).filter(Boolean)).size).toBe(18);
    expect(new Set(attempts.map(a => a.questionId)).size).toBe(90);
    expect(sessions.filter(s => s.subjectId === "cb").length).toBeGreaterThan(sessions.filter(s => s.subjectId === "inf").length);
  });

  it.each([15, 20, 25, 30] as const)("não antecipa cartões nem pelo catálogo em %i min", (duration) => {
    const reviews = allModules.flatMap(m => m.flashcards.map(f => rateReviewItem(null, {
      itemType: "flashcard", itemId: f.id, moduleId: m.id, subjectId: m.subjectId,
    }, "easy", nowIso)));
    const due = { ...reviews[6], dueAt: nowIso };
    reviews[6] = due;
    const rec = pickNextRecommendation(input);
    for (const sessionType of ["module", "review_mix"] as const) {
      const plan = createBlockPlan({ ...input, reviews, duration, recommendationOverride: { ...rec, sessionType } });
      expect(plan.snapshot.flashcardIds).toEqual([due.itemId]);
    }
  });

  it("não deixa teoria de fora em blocos rápidos e usa a última resposta cronológica para reforço", () => {
    const lesson = makeModule("cb", 1);
    lesson.theoryCards.push({ ...lesson.theoryCards[0], id: "final" });
    const attempts = [1, 2, 3, 4, 1, 2].map((n, i) => ({
      id: String(i), sessionId: String(i), moduleId: lesson.id, questionId: "cb-mod-1-q" + n,
      selectedOption: 1, isCorrect: i !== 0 && i !== 5,
      answeredAt: new Date(Date.parse(nowIso) + 1000 * i).toISOString(),
    })).reverse();
    const plan = createBlockPlan({ ...input, modules: [lesson], attempts, duration: 15 });
    expect(plan.snapshot.theoryCardIds).toContain("final");
    expect(plan.snapshot.questionIds.slice(0, 2)).toEqual(["cb-mod-1-q5", "cb-mod-1-q2"]);
    const mix = createBlockPlan({ ...input, modules: [lesson], attempts, duration: 15,
      recommendationOverride: { ...plan.recommendation, sessionType: "review_mix", moduleId: null } });
    expect(mix.snapshot.questionIds.slice(0, 2)).toEqual(["cb-mod-1-q5", "cb-mod-1-q2"]);
  });

  it("respeita o agendamento de um cartão do catálogo mesmo se a referência do módulo está ausente", () => {
    const itemId = allModules[0].flashcards[0].id;
    const review = rateReviewItem(null, {
      itemType: "flashcard", itemId, subjectId: "cb", moduleId: null,
    }, "hard", nowIso);
    const plan = createBlockPlan({ ...input, reviews: [review], duration: 20 });
    expect(plan.snapshot.flashcardIds).not.toContain(itemId);
  });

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

  it("getUniqueSessionAttempts filtra pela sessão/bloco e preserva a tentativa mais antiga sem duplicar", () => {
    const attempts: QuestionAttempt[] = [
      { id: "a-late", sessionId: "s1", moduleId: "cb-mod-1", questionId: "q1", selectedOption: 2, isCorrect: true, answeredAt: "2026-12-07T10:05:00.000Z" },
      { id: "a-early", sessionId: "s1", moduleId: "cb-mod-1", questionId: "q1", selectedOption: 0, isCorrect: false, answeredAt: "2026-12-07T10:01:00.000Z" },
      { id: "a-other-sess", sessionId: "s2", moduleId: "cb-mod-1", questionId: "q2", selectedOption: 1, isCorrect: true, answeredAt: "2026-12-07T10:02:00.000Z" },
      { id: "a-outside", sessionId: "s1", moduleId: "cb-mod-1", questionId: "q-extra", selectedOption: 0, isCorrect: true, answeredAt: "2026-12-07T10:03:00.000Z" },
    ];

    const unique = getUniqueSessionAttempts(attempts, "s1", ["q1", "q2"]);
    expect(unique).toHaveLength(1);
    expect(unique[0].id).toBe("a-early");
    expect(unique[0].isCorrect).toBe(false);
  });

  it("formatGoalDuration formata metas de 60, 90, 120 e valores abaixo de 1h sem duplicação", () => {
    expect(formatGoalDuration(60)).toBe("1h");
    expect(formatGoalDuration(90)).toBe("1h30");
    expect(formatGoalDuration(120)).toBe("2h");
    expect(formatGoalDuration(150)).toBe("2h30");
    expect(formatGoalDuration(45)).toBe("45 min");
  });

  it("createBlockPlan centraliza recomendação e snapshot para prévia e criação", () => {
    for (const duration of [15, 20, 25, 30] as const) {
      const plan = createBlockPlan({
        track: sampleTrack,
        modules: allModules,
        sessions: [],
        attempts: [],
        reviews: [],
        nowIso: "2026-12-07T12:00:00.000Z",
        duration,
      });
      const directRec = pickNextRecommendation({
        track: sampleTrack,
        modules: allModules,
        sessions: [],
        attempts: [],
        reviews: [],
        nowIso: "2026-12-07T12:00:00.000Z",
      });
      const directSnap = buildSessionSnapshot(directRec, allModules, [], [], duration);
      expect(plan.recommendation).toEqual(directRec);
      expect(plan.snapshot).toEqual(directSnap);
    }
  });

  it("exclui item de revisão legado sem conteúdo resolvível da seleção do bloco, preservando cartões com texto próprio", () => {
    const reviews: ReviewItem[] = [
      {
        id: "flashcard:legacy-orphan-id",
        itemType: "flashcard",
        itemId: "legacy-orphan-id",
        subjectId: "cb",
        moduleId: "removed-mod",
        frontOverride: null,
        backOverride: null,
        repetitions: 1,
        intervalDays: 1,
        easeFactor: 2.5,
        dueAt: "2026-12-01T10:00:00.000Z",
        lastRating: "hard",
        updatedAt: "2026-12-01T10:00:00.000Z",
        deletedAt: null,
      },
      {
        id: "solved_question:custom-override-1",
        itemType: "solved_question",
        itemId: "custom-override-1",
        subjectId: "cb",
        moduleId: null,
        frontOverride: "Frente própria preservada",
        backOverride: "Verso próprio preservado",
        repetitions: 1,
        intervalDays: 1,
        easeFactor: 2.5,
        dueAt: "2026-12-01T11:00:00.000Z",
        lastRating: "hard",
        updatedAt: "2026-12-01T11:00:00.000Z",
        deletedAt: null,
      },
    ];

    const plan = createBlockPlan({
      track: sampleTrack,
      modules: allModules,
      sessions: [],
      attempts: [],
      reviews,
      nowIso: "2026-12-07T12:00:00.000Z",
      duration: 20,
    });

    expect(plan.snapshot.flashcardIds).not.toContain("legacy-orphan-id");
    expect(plan.snapshot.flashcardIds).toContain("custom-override-1");
  });
});

describe("Trilhas com material ausente", () => {
  const track: Track = {
    ...sampleTrack,
    id: "trilha-ficticia",
    source: "custom",
    subjects: [
      { id: "cb", name: "Matéria de peso 3", weight: 3, colorToken: "amber" },
      { id: "pt", name: "Matéria de peso 2", weight: 2, colorToken: "sky" },
    ],
  };
  const localModule: Module = { ...makeModule("pt", 7), trackId: track.id };
  const nowIso = "2026-12-07T12:00:00.000Z";
  const emptySnapshot = { theoryCardIds: [], questionIds: [], flashcardIds: [] };
  const emptyPlanInput = {
    track,
    modules: allModules,
    sessions: [],
    attempts: [],
    reviews: [],
    nowIso,
    duration: 20 as const,
  };
  const scannerCard: ReviewItem = {
    id: "solved_question:scanner-card",
    itemId: "scanner-card",
    itemType: "solved_question",
    subjectId: "pt",
    moduleId: null,
    frontOverride: "Frente fictícia",
    backOverride: "Verso fictício",
    repetitions: 1,
    intervalDays: 1,
    easeFactor: 2.5,
    dueAt: nowIso,
    lastRating: "hard",
    updatedAt: nowIso,
    deletedAt: null,
  };

  it("deixa vazia a composição de uma trilha sem módulos, mesmo com IDs de matérias em comum", () => {
    expect(createBlockPlan(emptyPlanInput).snapshot).toEqual(emptySnapshot);
  });

  it("trilha sem matérias também oferece uma prévia vazia", () => {
    const plan = createBlockPlan({
      ...emptyPlanInput,
      track: { ...track, subjects: [] },
    });
    expect(plan.snapshot).toEqual(emptySnapshot);
    expect(plan.recommendation.allModulesCompleted).toBe(false);
  });

  it("não anuncia conclusão para uma trilha sem módulos", () => {
    const { recommendation } = createBlockPlan(emptyPlanInput);
    expect(recommendation.allModulesCompleted).toBe(false);
    expect(recommendation.reason).toMatch(/sem material/i);
  });

  it("prioriza matéria com módulo sobre matéria vazia de maior peso", () => {
    const localQuestionsOnly = { ...localModule, theoryCards: [], flashcards: [] };
    const plan = createBlockPlan({
      ...emptyPlanInput,
      modules: [...allModules, localQuestionsOnly],
    });
    expect(plan.recommendation).toMatchObject({ subjectId: "pt", moduleId: localModule.id });
  });

  it("mantém a única matéria com conteúdo mesmo quando foi a última estudada", () => {
    const completed: StudySession = {
      id: "concluido-ficticio",
      sessionType: "review_mix",
      trackId: track.id,
      subjectId: localModule.subjectId,
      moduleId: null,
      status: "completed",
      targetMinutes: 20,
      activeSeconds: 1200,
      currentStage: "flashcards",
      stageIndex: 0,
      itemSnapshot: emptySnapshot,
      startedAt: nowIso,
      completedAt: nowIso,
      updatedAt: nowIso,
    };
    const plan = createBlockPlan({
      ...emptyPlanInput,
      modules: [...allModules, localModule],
      sessions: [completed],
    });
    expect(plan.recommendation.moduleId).toBe(localModule.id);
  });

  it("seleção manual de matéria vazia não inclui módulos da matéria vizinha", () => {
    const plan = createBlockPlan({
      ...emptyPlanInput,
      modules: [localModule],
      preferredSubjectId: "cb",
    });
    expect(plan.snapshot).toEqual(emptySnapshot);
  });

  it("recusa módulo de outra trilha mesmo em seleção explícita", () => {
    const plan = createBlockPlan({
      ...emptyPlanInput,
      moduleId: allModules[0].id,
      preferredSubjectId: allModules[0].subjectId,
    });
    expect(plan.snapshot).toEqual(emptySnapshot);
  });

  it.each(["outra trilha", "outra matéria"])(
    "não resolve o módulo alvo fora do escopo por ID (%s)",
    (scope) => {
      const foreignModule = scope === "outra trilha" ? allModules[0] : localModule;
      const plan = createBlockPlan({
        ...emptyPlanInput,
        modules: [...allModules, localModule],
        recommendationOverride: {
          ...pickNextRecommendation(emptyPlanInput),
          sessionType: "module",
          subjectId: "cb",
          moduleId: foreignModule.id,
        },
      });
      expect(plan.snapshot).toEqual(emptySnapshot);
    }
  );

  it("recomenda reforço só com cartão avulso salvo pelo Scanner", () => {
    const { recommendation, snapshot } = createBlockPlan({
      ...emptyPlanInput,
      reviews: [scannerCard],
    });
    expect(recommendation).toMatchObject({ subjectId: "pt", sessionType: "review_mix" });
    expect(recommendation.reason).toMatch(/cartões salvos/i);
    expect(snapshot).toEqual({ ...emptySnapshot, flashcardIds: [scannerCard.itemId] });
  });

  it("ignora cartão do Scanner com revisão futura ao escolher matéria e ao montar reforço", () => {
    const reviews = [{ ...scannerCard, dueAt: "2026-12-07T12:00:01Z" }];
    const plan = createBlockPlan({ ...emptyPlanInput, reviews });
    expect(plan.snapshot).toEqual(emptySnapshot);
    expect(plan.recommendation.reason).toMatch(/sem material/i);
  });

  it("exclui revisões vinculadas a módulo de outra trilha mesmo quando têm texto próprio", () => {
    const foreignModule = allModules.find((module) => module.subjectId === "pt")!;
    const foreignReview = {
      ...scannerCard,
      id: "solved_question:outro-modulo",
      itemId: "outro-modulo",
      moduleId: foreignModule.id,
    };
    const plan = createBlockPlan({
      ...emptyPlanInput,
      preferredSubjectId: "pt",
      reviews: [scannerCard, foreignReview],
    });
    expect(plan.snapshot).toEqual({ ...emptySnapshot, flashcardIds: [scannerCard.itemId] });
  });
});
