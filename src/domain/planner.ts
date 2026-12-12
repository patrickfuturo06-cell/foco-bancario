import { getLocalDateKey } from "./study-engine";
import type { QuestionAttempt, Subject, Module, StudySession, Track } from "./types";

export interface ExamPlan {
  id: string;
  trackId?: string;
  name: string;
  board: string;
  date: string;
  minutes: number;
  subjects: { subjectId: string; weight: number; count: number; minimum: number; page?: number }[];
  minimum: number;
  topics: { label: string; subjectId: string; done: boolean; page: number }[];
  materialId?: string;
}

export interface StudyMaterial {
  id: string;
  title: string;
  pages: string[];
  note: string;
  url: string;
  createdAt: string;
}

export function daysUntil(date: string, today: string) {
  return Math.round((Date.parse(date) - Date.parse(today)) / 86400000);
}

export function distributeTime(minutes: number, light: boolean) {
  const blocks: (5 | 10 | 15 | 20 | 25 | 30)[] = [];
  const durations = [30, 25, 20, 15, 10, 5] as const;
  while (minutes >= 5) {
    const size = durations.find((d) => d <= minutes && (!light || d <= 15))!;
    blocks.push(size);
    minutes -= size;
  }
  return blocks;
}

export function accuracySplit(
  attempts: Pick<QuestionAttempt, "questionId" | "answeredAt" | "isCorrect">[],
) {
  const seen = new Set<string>();
  const totals = [0, 0],
    correct = [0, 0];
  for (const item of [...attempts].sort((a, b) => a.answeredAt.localeCompare(b.answeredAt))) {
    const index = Number(seen.has(item.questionId));
    seen.add(item.questionId);
    totals[index]++;
    if (item.isCorrect) correct[index]++;
  }
  const rate = (i: number) => (totals[i] ? Math.round((100 * correct[i]) / totals[i]) : null);
  return { first: rate(0), repeat: rate(1) };
}

function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function parseNotice(pages: string[], subjects: Subject[]) {
  const result: Pick<ExamPlan, "date" | "board" | "subjects" | "topics"> = {
    date: "",
    board: "",
    subjects: [],
    topics: [],
  };
  for (const [i, page] of pages.entries()) {
    let current = "";
    for (const line of page.split(/\n/)) {
      const label = line.trim().replace(/^\d+([.]\d+)*[).:\s-]+\s*/, "");
      const text = normalize(label);
      const date = text.match(
        /(?:data (?:de realizacao )?(?:da|das) )?provas?(?: objetivas?)?\s*[:–-]?\s*(\d{2})\/(\d{2})\/(\d{4})/,
      );
      if (date) {
        const value = date[3] + "-" + date[2] + "-" + date[1];
        if (Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value))
          result.date ||= value;
        continue;
      }
      const board = label.match(/^(?:banca(?: organizadora)?|organizadora)\s*[:–-]\s*(.{2,70})$/i);
      if (board) {
        result.board ||= board[1];
        continue;
      }
      const subject = subjects.find((s) =>
        [normalize(s.name), ...(s.id === "lingua-portuguesa" ? ["portugues"] : [])].some(
          (name) => text.startsWith(name) && !/[a-z]/.test(text[name.length] ?? ""),
        ),
      );
      if (subject) {
        current = subject.id;
        const weight = Number(text.match(/peso\s*[:=]?\s*(\d+(?:[,.]\d+)?)/)?.[1]?.replace(",", "."));
        const count = Number(text.match(/(\d+)\s*quest(?:oes|ao)/)?.[1]);
        const entry = result.subjects.find((s) => s.subjectId === current);
        const row = {
          subjectId: current,
          weight: weight || entry?.weight || subject.weight,
          count: count || entry?.count || 5,
          minimum: 0,
          page: i + 1,
        };
        if (!entry) result.subjects.push(row);
        else if (weight || count) Object.assign(entry, row);
        const inline = label.split(/:\s*/).slice(1).join(": ");
        if (inline && !weight && !count)
          result.topics.push({ subjectId: current, label: inline, page: i + 1, done: false });
      } else if (current && label.length > 2 && label.length <= 260 && result.topics.length < 300) {
        if (/^[A-ZÁ-ÚÇ\s]{6,}$/.test(label)) current = "";
        else result.topics.push({ subjectId: current, label, page: i + 1, done: false });
      }
    }
  }
  return result;
}

// Distribui o tempo por peso da prova e dificuldade. O divisor dá vez a
// matérias com menos blocos, inclusive se a primeira tiver peso muito alto.
export function rankSubjects(
  exam: ExamPlan,
  modules: Pick<Module, "id" | "subjectId">[],
  attempts: Pick<QuestionAttempt, "moduleId" | "questionId" | "answeredAt" | "isCorrect">[],
  completed: Pick<StudySession, "subjectId">[],
  today: string,
  count: number,
) {
  const days = daysUntil(exam.date, today);
  const candidates = exam.subjects.flatMap((rule) => {
    const ids = new Set(modules.filter((m) => m.subjectId === rule.subjectId).map((m) => m.id));
    if (!ids.size) return [];
    const { first } = accuracySplit(attempts.filter((a) => ids.has(a.moduleId)));
    const pending = exam.topics.filter((t) => !t.done && t.subjectId === rule.subjectId);
    const gap = Math.max(0, Math.max(75, rule.minimum, exam.minimum) - (first ?? 50)) / 100;
    const priority =
      rule.weight *
      rule.count *
      (1 + gap) *
      (pending.length ? (days <= 14 && days >= 0 ? 1.6 : 1.2) : 1);
    const used = completed.filter((s) => s.subjectId === rule.subjectId).length;
    const last = completed.map((s) => s.subjectId).lastIndexOf(rule.subjectId);
    return [{ subjectId: rule.subjectId, priority, used, first, wait: completed.length - last - 1 }];
  });
  const sequence = [];

  for (let i = 0; i < count && candidates.length; i++) {
    // Depois de duas voltas, a disciplina mais atrasada tem prioridade absoluta.
    const maxWait = 2 * candidates.length;
    const next = candidates.sort((a, b) => {
      if (Math.max(a.wait, b.wait) >= maxWait && a.wait !== b.wait) return b.wait - a.wait;
      return b.priority / (b.used + 1) - a.priority / (a.used + 1) || a.used - b.used;
    })[0];
    sequence.push({ ...next });
    next.used++;
    for (const candidate of candidates) candidate.wait = candidate === next ? 0 : candidate.wait + 1;
  }
  return sequence;
}

export function planForTrack(
  exam: ExamPlan,
  track: Track,
  modules: Module[],
  attempts: QuestionAttempt[],
  sessions: StudySession[],
  today: string,
  count: number,
) {
  const available = modules.filter(
    (m) => m.trackId === track.id && track.subjects.some((s) => s.id === m.subjectId),
  );
  const recent = sessions
    .filter((s) => s.status === "completed" && s.trackId === track.id)
    .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt))
    .slice(-Math.max(30, 3 * track.subjects.length));
  return rankSubjects(exam, available, attempts, recent, today, count);
}

export function weeklyGoal(previous: number, daily: number) {
  return previous ? Math.min(7 * daily, Math.ceil((previous * 1.1) / 15) * 15) : 7 * daily;
}

export function reminderDue(time: string, lastDay: string, now: Date) {
  return !!time && lastDay !== getLocalDateKey(now) && now.toTimeString().slice(0, 5) === time;
}
