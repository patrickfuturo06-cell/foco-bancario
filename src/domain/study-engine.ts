import { getDueReviewItems } from "./sm2";
import type {
  BlockDuration,
  Module,
  QuestionAttempt,
  ReviewItem,
  SessionItemSnapshot,
  SessionType,
  StudySession,
  StudyTimeSlice,
  Track,
  UserSettings,
} from "./types";

export interface DailyStats {
  todayDate: string;
  todaySeconds: number;
  todayMinutes: number;
  goalMinutes: number;
  blocksCompletedToday: number;
  estimatedBlocksRemaining: number;
  rescueDayMet: boolean;
  fullGoalMet: boolean;
  streakDays: number;
  last14Days: Array<{
    date: string;
    minutes: number;
    rescueMet: boolean;
    fullGoalMet: boolean;
  }>;
}

export interface SubjectMastery {
  subjectId: string;
  totalModules: number;
  completedModules: number;
  totalAttempts: number;
  correctAttempts: number;
  accuracyPercent: number | null;
  dueReviews: number;
  masteryPercent: number;
}

export interface BlockRecommendation {
  sessionType: SessionType;
  trackId: string;
  subjectId: string;
  subjectName: string;
  moduleId: string | null;
  title: string;
  reason: string;
  allModulesCompleted: boolean;
}

export interface RecommendationInput {
  track: Track;
  modules: Module[];
  sessions: StudySession[];
  attempts: QuestionAttempt[];
  reviews: ReviewItem[];
  nowIso: string;
  preferredSubjectId?: string | null;
}

const RESCUE_MIN_MINUTES = 15;
const DUE_REVIEW_THRESHOLD = 8;

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  return getLocalDateKey(dt);
}

export function sliceElapsedSecondsByLocalDay(
  startIso: string,
  endIso: string,
  activeSeconds: number
): Array<{ studyDate: string; activeSeconds: number }> {
  const safeSeconds = Math.max(0, Math.round(activeSeconds));
  if (safeSeconds === 0) return [];

  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    return [{ studyDate: getLocalDateKey(Number.isNaN(end.getTime()) ? new Date() : end), activeSeconds: safeSeconds }];
  }

  const startKey = getLocalDateKey(start);
  const endKey = getLocalDateKey(end);
  if (startKey === endKey) {
    return [{ studyDate: startKey, activeSeconds: safeSeconds }];
  }

  const segments: Array<{ studyDate: string; wallMs: number }> = [];
  let cursor = new Date(start.getTime());
  while (cursor < end) {
    const key = getLocalDateKey(cursor);
    const nextMidnight = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + 1, 0, 0, 0, 0);
    const segEnd = nextMidnight < end ? nextMidnight : end;
    const wallMs = Math.max(0, segEnd.getTime() - cursor.getTime());
    if (wallMs > 0) {
      segments.push({ studyDate: key, wallMs });
    }
    cursor = segEnd;
  }

  const totalWallMs = segments.reduce((sum, s) => sum + s.wallMs, 0);
  if (totalWallMs <= 0) {
    return [{ studyDate: endKey, activeSeconds: safeSeconds }];
  }

  let allocated = 0;
  const result = segments.map((seg, idx) => {
    if (idx === segments.length - 1) {
      return { studyDate: seg.studyDate, activeSeconds: Math.max(0, safeSeconds - allocated) };
    }
    const share = Math.round((seg.wallMs / totalWallMs) * safeSeconds);
    allocated += share;
    return { studyDate: seg.studyDate, activeSeconds: share };
  });

  return result.filter((s) => s.activeSeconds > 0);
}

export function calculateDailyStats(
  slices: StudyTimeSlice[],
  sessions: StudySession[],
  settings: UserSettings,
  todayKey: string = getLocalDateKey()
): DailyStats {
  const secondsByDate = new Map<string, number>();
  for (const slice of slices) {
    secondsByDate.set(slice.studyDate, (secondsByDate.get(slice.studyDate) ?? 0) + slice.activeSeconds);
  }

  const completedByDate = new Map<string, number>();
  for (const sess of sessions) {
    if (sess.status === "completed" && sess.completedAt) {
      const key = getLocalDateKey(new Date(sess.completedAt));
      completedByDate.set(key, (completedByDate.get(key) ?? 0) + 1);
    }
  }

  const todaySeconds = secondsByDate.get(todayKey) ?? 0;
  const todayMinutes = Math.floor(todaySeconds / 60);
  const blocksCompletedToday = completedByDate.get(todayKey) ?? 0;
  const goalMinutes = Math.max(15, settings.dailyGoalMinutes);
  const remainingMinutes = Math.max(0, goalMinutes - todayMinutes);
  const estimatedBlocksRemaining =
    remainingMinutes === 0 ? 0 : Math.ceil(remainingMinutes / settings.blockDurationMinutes);

  const isRescueDay = (dateKey: string): boolean => {
    const mins = Math.floor((secondsByDate.get(dateKey) ?? 0) / 60);
    const blocks = completedByDate.get(dateKey) ?? 0;
    return blocks >= 1 || mins >= RESCUE_MIN_MINUTES;
  };

  const rescueDayMet = isRescueDay(todayKey);
  const fullGoalMet = todayMinutes >= goalMinutes;

  let streakDays = 0;
  let cursorKey = rescueDayMet ? todayKey : addDaysToDateKey(todayKey, -1);
  while (isRescueDay(cursorKey)) {
    streakDays += 1;
    cursorKey = addDaysToDateKey(cursorKey, -1);
    if (streakDays > 3650) break;
  }

  const last14Days = Array.from({ length: 14 }, (_, idx) => {
    const date = addDaysToDateKey(todayKey, idx - 13);
    const minutes = Math.floor((secondsByDate.get(date) ?? 0) / 60);
    return {
      date,
      minutes,
      rescueMet: isRescueDay(date),
      fullGoalMet: minutes >= goalMinutes,
    };
  });

  return {
    todayDate: todayKey,
    todaySeconds,
    todayMinutes,
    goalMinutes,
    blocksCompletedToday,
    estimatedBlocksRemaining,
    rescueDayMet,
    fullGoalMet,
    streakDays,
    last14Days,
  };
}

export function calculateSubjectMastery(
  subjectId: string,
  modules: Module[],
  attempts: QuestionAttempt[],
  reviews: ReviewItem[],
  completedModuleIds?: Set<string>,
  nowIso: string = new Date().toISOString()
): SubjectMastery {
  const subjectModules = modules.filter((m) => m.subjectId === subjectId);
  const moduleIdSet = new Set(subjectModules.map((m) => m.id));
  const subjectAttempts = attempts.filter((a) => moduleIdSet.has(a.moduleId));
  const correctAttempts = subjectAttempts.filter((a) => a.isCorrect).length;
  const accuracyPercent =
    subjectAttempts.length > 0 ? Math.round((correctAttempts / subjectAttempts.length) * 100) : null;

  const touchedModules = new Set<string>(subjectAttempts.map((a) => a.moduleId));
  const completedCount = completedModuleIds
    ? subjectModules.filter((m) => completedModuleIds.has(m.id)).length
    : subjectModules.filter((m) => touchedModules.has(m.id)).length;

  const subjectReviews = reviews.filter((r) => !r.deletedAt && r.subjectId === subjectId);
  const dueReviews = getDueReviewItems(subjectReviews, nowIso).length;
  const masteredReviews = subjectReviews.filter((r) => r.intervalDays >= 7).length;

  const moduleCoverage = subjectModules.length > 0 ? completedCount / subjectModules.length : 0;
  const accuracyFactor = accuracyPercent !== null ? accuracyPercent / 100 : 0;
  const retentionFactor =
    subjectReviews.length > 0 ? masteredReviews / Math.max(subjectReviews.length, 4) : 0;

  const rawMastery =
    subjectAttempts.length === 0 && completedCount === 0
      ? 0
      : Math.round((moduleCoverage * 0.45 + accuracyFactor * 0.4 + retentionFactor * 0.15) * 100);

  return {
    subjectId,
    totalModules: subjectModules.length,
    completedModules: completedCount,
    totalAttempts: subjectAttempts.length,
    correctAttempts,
    accuracyPercent,
    dueReviews,
    masteryPercent: Math.min(100, Math.max(0, rawMastery)),
  };
}

export function pickNextRecommendation(input: RecommendationInput): BlockRecommendation {
  const { track, modules, sessions, attempts, reviews, nowIso, preferredSubjectId } = input;
  const trackModules = modules.filter((m) => m.trackId === track.id);
  const completedSessions = sessions
    .filter((s) => s.trackId === track.id && s.status === "completed")
    .sort((a, b) => Date.parse(b.completedAt ?? b.updatedAt) - Date.parse(a.completedAt ?? a.updatedAt));

  const lastSubjectId = completedSessions[0]?.subjectId ?? null;
  const completedModuleIds = new Set(
    completedSessions.filter((s) => s.moduleId).map((s) => s.moduleId as string)
  );

  const dueItems = getDueReviewItems(reviews, nowIso);
  const dueBySubject = new Map<string, number>();
  for (const item of dueItems) {
    dueBySubject.set(item.subjectId, (dueBySubject.get(item.subjectId) ?? 0) + 1);
  }

  const subjects = track.subjects;
  const candidates =
    preferredSubjectId && subjects.some((s) => s.id === preferredSubjectId)
      ? subjects.filter((s) => s.id === preferredSubjectId)
      : subjects.length > 1 && lastSubjectId
        ? subjects.filter((s) => s.id !== lastSubjectId)
        : subjects;

  const scored = candidates.map((subject) => {
    const subModules = trackModules
      .filter((m) => m.subjectId === subject.id)
      .sort((a, b) => a.order - b.order);
    const nextUnfinished = subModules.find((m) => !completedModuleIds.has(m.id)) ?? null;
    const mastery = calculateSubjectMastery(
      subject.id,
      trackModules,
      attempts,
      reviews,
      completedModuleIds,
      nowIso
    );
    const dueCount = dueBySubject.get(subject.id) ?? 0;

    // Prioritize higher weight, unfinished content, lower mastery, and due reviews
    const weightScore = subject.weight * 30;
    const unfinishedBonus = nextUnfinished ? 25 : 0;
    const masteryGapScore = (100 - mastery.masteryPercent) * 0.4;
    const dueScore = Math.min(dueCount, 10) * 4;
    const score = weightScore + unfinishedBonus + masteryGapScore + dueScore;

    return { subject, nextUnfinished, mastery, dueCount, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const chosen = scored[0] ?? {
    subject: subjects[0],
    nextUnfinished: trackModules[0] ?? null,
    mastery: { accuracyPercent: null, dueReviews: 0, completedModules: 0, totalModules: 0 },
    dueCount: 0,
    score: 0,
  };

  const allModulesCompleted = trackModules.every((m) => completedModuleIds.has(m.id));
  const nextModule = chosen.nextUnfinished;
  const useReviewMix =
    !nextModule || (chosen.dueCount >= DUE_REVIEW_THRESHOLD && !preferredSubjectId);

  if (useReviewMix) {
    return {
      sessionType: "review_mix",
      trackId: track.id,
      subjectId: chosen.subject.id,
      subjectName: chosen.subject.name,
      moduleId: null,
      title: `Reforço Ativo · ${chosen.subject.name}`,
      reason: !nextModule
        ? "Todos os módulos desta matéria já foram concluídos — bloco dinâmico de questões erradas e revisão espaçada."
        : `${chosen.dueCount} revisões vencidas acumuladas nesta matéria.`,
      allModulesCompleted,
    };
  }

  return {
    sessionType: "module",
    trackId: track.id,
    subjectId: chosen.subject.id,
    subjectName: chosen.subject.name,
    moduleId: nextModule.id,
    title: nextModule.title,
    reason:
      chosen.subject.weight === 3
        ? "Matéria de maior peso na banca Cesgranrio, intercalada no seu ciclo."
        : "Próximo módulo inédito selecionado para manter variedade e foco.",
    allModulesCompleted,
  };
}

export function buildSessionSnapshot(
  rec: BlockRecommendation,
  modules: Module[],
  reviews: ReviewItem[],
  attempts: QuestionAttempt[],
  targetMinutes: BlockDuration
): SessionItemSnapshot {
  const subjectModules = modules.filter(
    (m) => m.trackId === rec.trackId && m.subjectId === rec.subjectId
  );
  const fallbackModules = subjectModules.length > 0 ? subjectModules : modules;

  const wrongQuestionIds = new Set<string>();
  const attemptCount = new Map<string, number>();
  for (const att of attempts) {
    attemptCount.set(att.questionId, (attemptCount.get(att.questionId) ?? 0) + 1);
    if (!att.isCorrect) wrongQuestionIds.add(att.questionId);
    else wrongQuestionIds.delete(att.questionId);
  }

  const activeReviews = reviews.filter((r) => !r.deletedAt && r.subjectId === rec.subjectId);
  const dueFlashcardIds = activeReviews
    .filter((r) => r.itemType === "flashcard" || r.itemType === "solved_question")
    .sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt))
    .map((r) => r.itemId);

  if (rec.sessionType === "review_mix" || !rec.moduleId) {
    const targetQuestions = targetMinutes === 15 ? 4 : targetMinutes === 20 ? 5 : 7;
    const targetCards = targetMinutes === 15 ? 3 : targetMinutes === 20 ? 4 : 6;

    const allQuestions = fallbackModules.flatMap((m) => m.questions);
    const rankedQuestions = [...allQuestions].sort((a, b) => {
      const aWrong = wrongQuestionIds.has(a.id) ? 1 : 0;
      const bWrong = wrongQuestionIds.has(b.id) ? 1 : 0;
      if (aWrong !== bWrong) return bWrong - aWrong;
      return (attemptCount.get(a.id) ?? 0) - (attemptCount.get(b.id) ?? 0);
    });

    const allFlashcardIds = [
      ...dueFlashcardIds,
      ...fallbackModules.flatMap((m) => m.flashcards.map((f) => f.id)),
    ];
    const uniqueFlashcards = [...new Set(allFlashcardIds)];

    return {
      theoryCardIds: [],
      questionIds: rankedQuestions.slice(0, targetQuestions).map((q) => q.id),
      flashcardIds: uniqueFlashcards.slice(0, targetCards),
    };
  }

  const targetModule =
    modules.find((m) => m.id === rec.moduleId) ?? fallbackModules[0];
  if (!targetModule) {
    return { theoryCardIds: [], questionIds: [], flashcardIds: [] };
  }

  if (targetMinutes === 15) {
    return {
      theoryCardIds: targetModule.theoryCards.slice(0, 3).map((t) => t.id),
      questionIds: targetModule.questions.slice(0, 3).map((q) => q.id),
      flashcardIds: targetModule.flashcards.slice(0, 3).map((f) => f.id),
    };
  }

  if (targetMinutes === 20) {
    const mergedCards = [
      ...dueFlashcardIds.slice(0, 2),
      ...targetModule.flashcards.map((f) => f.id),
    ];
    return {
      theoryCardIds: targetModule.theoryCards.map((t) => t.id),
      questionIds: targetModule.questions.map((q) => q.id),
      flashcardIds: [...new Set(mergedCards)].slice(0, 4),
    };
  }

  // 25 or 30 min: full module + extra reinforcement questions/cards from sibling modules
  const extraCount = targetMinutes === 30 ? 3 : 2;
  const siblingQuestions = fallbackModules
    .filter((m) => m.id !== targetModule.id)
    .flatMap((m) => m.questions)
    .sort((a, b) => {
      const aWrong = wrongQuestionIds.has(a.id) ? 1 : 0;
      const bWrong = wrongQuestionIds.has(b.id) ? 1 : 0;
      return bWrong - aWrong;
    });

  const extraCardIds = [
    ...dueFlashcardIds,
    ...fallbackModules.filter((m) => m.id !== targetModule.id).flatMap((m) => m.flashcards.map((f) => f.id)),
  ];

  return {
    theoryCardIds: targetModule.theoryCards.map((t) => t.id),
    questionIds: [
      ...targetModule.questions.map((q) => q.id),
      ...siblingQuestions.slice(0, extraCount).map((q) => q.id),
    ],
    flashcardIds: [...new Set([...targetModule.flashcards.map((f) => f.id), ...extraCardIds])].slice(
      0,
      targetMinutes === 30 ? 6 : 5
    ),
  };
}
