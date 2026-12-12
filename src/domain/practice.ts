import type { Module, Question, QuestionAttempt, Subject } from "./types";
import type { ExamPlan } from "./planner";

type Rules = ExamPlan["subjects"];
type Answers = Record<string, number>;
type Metadata = {
  board?: string;
  year?: number | string;
  exam?: string;
  topic?: string;
  difficulty?: string;
};
const origins = { curated: "Autoral", manual: "Manual", ai_generated: "Gerada por IA" };

export function buildBank(modules: Module[], subjects: Subject[], attempts: QuestionAttempt[]) {
  const byQuestion = new Map<string, QuestionAttempt[]>();
  for (const a of attempts) {
    const history = byQuestion.get(a.questionId) ?? [];
    history.push(a);
    byQuestion.set(a.questionId, history);
  }
  return modules.flatMap((m) =>
    m.questions.map((q: Question & Metadata) => {
      const history = (byQuestion.get(q.id) ?? [])
        .filter((a) => a.moduleId === m.id)
        .sort((a, b) => Date.parse(b.answeredAt) - Date.parse(a.answeredAt));
      const accuracy = history.filter((a) => a.isCorrect).length / history.length;
      const performance = !history.length
        ? "Inéditas"
        : history[0].isCorrect
          ? "Acertei"
          : "Erros pendentes";
      return {
        ...q,
        moduleId: m.id,
        moduleTitle: m.title,
        order: m.order,
        subjectId: m.subjectId,
        subject: subjects.find((s) => s.id === m.subjectId)?.name ?? m.subjectId,
        topic: q.topic || m.title,
        origin: origins[m.source],
        board: q.board,
        exam: q.exam,
        year: q.year == null ? undefined : String(q.year),
        difficulty:
          q.difficulty ||
          (!history.length
            ? "Sem estimativa"
            : accuracy < 0.5
              ? "Difícil"
              : accuracy < 0.8
                ? "Média"
                : "Fácil"),
        history,
        performance,
      };
    }),
  );
}
export type BankRow = ReturnType<typeof buildBank>[number];
export type Item = Omit<BankRow, "history">;
export type Filters = Partial<
  Record<
    | "search"
    | "subjectId"
    | "topic"
    | "moduleId"
    | "origin"
    | "difficulty"
    | "board"
    | "exam"
    | "year"
    | "performance",
    string
  >
>;

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function filterBank(bank: BankRow[], { search = "", performance, ...fields }: Filters) {
  const term = normalize(search);
  return bank.filter((row) => {
    if (
      performance === "Já errei"
        ? !row.history.some((a) => !a.isCorrect)
        : performance && performance !== row.performance
    )
      return false;
    if (
      term &&
      !normalize([row.statement, row.topic, row.subject, row.id, ...row.options].join(" ")).includes(
        term,
      )
    )
      return false;
    return (Object.keys(fields) as (keyof typeof fields)[]).every(
      (key) => !fields[key] || row[key] === fields[key],
    );
  });
}

export function validRules(rules: Rules) {
  return (
    new Set(rules.map((r) => r.subjectId)).size === rules.length &&
    rules.every(
      (r) =>
        Number.isInteger(r.count) && r.count >= 0 && r.weight > 0 && r.minimum >= 0 && r.minimum <= 100,
    )
  );
}

export function draw(rows: BankRow[], count: number, adaptive: boolean, rules?: Rules) {
  const pool = [...new Map(rows.map((q) => [q.id, q])).values()];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  if (rules) {
    if (!validRules(rules)) return [];
    const selected = rules.flatMap((rule) =>
      pool.filter((q) => q.subjectId === rule.subjectId).slice(0, rule.count),
    );
    return selected.length === rules.reduce((sum, r) => sum + r.count, 0) ? selected : [];
  }
  if (adaptive) {
    const rank = (row: BankRow) =>
      row.performance === "Erros pendentes" ? 0 : row.history.length ? 2 : 1;
    pool.sort((a, b) => rank(a) - rank(b) || a.history.length - b.history.length);
  }
  return pool.slice(0, count);
}

export function remaining(end: number, now: number) {
  return Math.max(0, Math.ceil((end - now) / 1000));
}

export function toAttempts(
  sessionId: string,
  rows: Item[],
  answers: Answers,
  end: number,
): QuestionAttempt[] {
  return rows
    .filter((q) => answers[q.id] != null)
    .map((q) => ({
      id: sessionId + ":" + q.id,
      questionId: q.id,
      moduleId: q.moduleId,
      sessionId,
      selectedOption: answers[q.id],
      isCorrect: answers[q.id] === q.correctIndex,
      answeredAt: new Date(end).toISOString(),
    }));
}

export function grade(rows: Item[], answers: Answers, rules: Rules = [], minimum = 0) {
  const correct = (q: Item) => answers[q.id] === q.correctIndex;
  const subjects = [...new Set(rows.map((q) => q.subjectId))].map((id) => {
    const group = rows.filter((q) => q.subjectId === id);
    const rule = rules.find((r) => r.subjectId === id);
    const hits = group.filter(correct).length;
    const percent = (100 * hits) / group.length;
    const threshold = rule?.minimum ?? 0;
    return {
      name: group[0].subject,
      percent,
      minimum: threshold,
      weight: rule?.weight ?? 1,
      total: group.length,
      hits,
      passed: percent >= threshold,
    };
  });
  const groups = new Map<string, Item[]>();
  for (const q of rows) {
    const key = JSON.stringify([q.subjectId, q.topic]);
    const group = groups.get(key) ?? [];
    group.push(q);
    groups.set(key, group);
  }
  const topics = Array.from(groups, ([key, group]) => {
    return {
      key,
      name: group[0].topic,
      subject: group[0].subject,
      total: group.length,
      hits: group.filter(correct).length,
    };
  });
  const points = subjects.reduce((n, s) => n + s.hits * s.weight, 0);
  const possible = subjects.reduce((n, s) => n + s.total * s.weight, 0);
  // Elimina o erro binário de pesos como 0,1 + 0,2 no limite de aprovação.
  const percent = possible ? Number(((100 * points) / possible).toFixed(10)) : 0;
  return {
    correct: rows.filter(correct).length,
    blank: rows.filter((q) => answers[q.id] == null).length,
    percent,
    points,
    possible,
    subjects,
    topics,
    passed: possible > 0 && percent >= minimum && subjects.every((s) => s.passed),
  };
}
