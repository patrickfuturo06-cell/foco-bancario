import { z } from "zod";
import { getLocalDateKey } from "./study-engine";
import type { Module, QuestionAttempt, StudyTimeSlice } from "./types";

const text = (max: number, min = 1) => z.string().trim().min(min).max(max);
const TurnSchema = z.object({ question: text(2000), answer: text(4000) });
export type Turn = z.infer<typeof TurnSchema>;
export const TutorRequestSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("chat"), message: text(2000), context: text(16000).optional(),
    history: z.array(TurnSchema).max(4),
  }),
  z.object({
    mode: z.literal("essay"), topic: text(400), text: text(10000, 40),
    criteria: z.array(text(250)).min(1).max(10),
  }),
  z.object({
    mode: z.literal("lesson"), trackId: text(150), subjectId: text(150),
    subjectName: text(200), order: z.number().int().positive(),
    title: text(240), page: z.number().int().positive(), text: text(12000, 80),
  }),
]);
export type TutorRequest = z.infer<typeof TutorRequestSchema>;
export const AnswerSchema = TurnSchema.pick({ answer: true });
export const EssaySchema = z.object({
  rubric: z.array(z.object({ score: z.number().min(0).max(10), comment: text(1000) })).min(1).max(10),
  feedback: text(3000), rewrite: text(12000),
});
export type EssayReview = Omit<z.infer<typeof EssaySchema>, "rubric"> & {
  rubric: Array<{ criterion: string; score: number; comment: string }>;
};

export function summarizeWeek(
  attempts: QuestionAttempt[], slices: Pick<StudyTimeSlice, "studyDate" | "activeSeconds">[],
  modules: Module[], now = new Date(),
) {
  const start = new Date(now);
  start.setDate(start.getDate() - 6);
  start.setHours(0, 0, 0, 0);
  const from = getLocalDateKey(start);
  const through = getLocalDateKey(now);
  const seconds = slices.reduce((sum, row) =>
    row.studyDate >= from && row.studyDate <= through ? sum + row.activeSeconds : sum, 0);
  const topics = new Map<string, { title: string; attempts: number; correct: number }>();
  let total = 0, correct = 0;
  for (const a of attempts) {
    const date = new Date(a.answeredAt);
    if (!(date >= start && date <= now)) continue;
    const topic = topics.get(a.moduleId) ?? {
      title: modules.find(m => m.id === a.moduleId)?.title ?? "Sem módulo", attempts: 0, correct: 0,
    };
    topic.attempts++;
    total++;
    if (a.isCorrect) { topic.correct++; correct++; }
    topics.set(a.moduleId, topic);
  }
  return { from, through, seconds, attempts: total, correct, topics: Array.from(topics.values()) };
}

export function moduleMistakes(attempts: QuestionAttempt[], mod: Module) {
  const errors = attempts.filter(a => !a.isCorrect && a.moduleId === mod.id)
    .sort((a, b) => b.answeredAt.localeCompare(a.answeredAt));
  const seen = new Set<string>();
  return errors.flatMap(a => {
    const q = mod.questions.find(q => q.id === a.questionId);
    if (!q || seen.has(q.id)) return [];
    seen.add(q.id);
    return [{ statement: q.statement, selected: q.options[a.selectedOption],
      correct: q.options[q.correctIndex], explanation: q.explanation }];
  }).slice(0, 3);
}
