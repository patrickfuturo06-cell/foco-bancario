import { expect, it } from "vitest";
import { CURATED_MODULES, CURATED_TRACKS } from "@/content/catalog";
import { buildBank, filterBank, draw, grade, remaining, toAttempts } from "@/domain/practice";

const subjects = CURATED_TRACKS[0].subjects;
const first = CURATED_MODULES[0];
const second = CURATED_MODULES.find((m) => m.subjectId !== first.subjectId)!;
const q = first.questions[0];
const wrong = {
  id: "a",
  sessionId: "s",
  moduleId: first.id,
  questionId: q.id,
  selectedOption: (q.correctIndex + 1) % 5,
  isCorrect: false,
  answeredAt: "2026-12-09T10:00:00Z",
};
const right = {
  ...wrong,
  id: "b",
  sessionId: "t",
  isCorrect: true,
  selectedOption: q.correctIndex,
  answeredAt: "2026-12-10T10:00:00Z",
};
const bank = buildBank([first, second], subjects, [wrong]);
const rules = [
  { subjectId: first.subjectId, weight: 3, minimum: 50, count: 1 },
  { subjectId: second.subjectId, weight: 1, minimum: 50, count: 1 },
];

it("preserva todos os erros em ordem temporal sem perpetuar um erro já corrigido", () => {
  const rows = buildBank([first], subjects, [right, wrong]);
  expect(rows[0].history.map((a) => a.id)).toEqual(["b", "a"]);
  expect(filterBank(rows, { performance: "Erros pendentes" })).toHaveLength(0);
  expect(filterBank(rows, { performance: "Já errei" })).toHaveLength(1);
  expect(filterBank(rows, { performance: "Inéditas" })).toHaveLength(first.questions.length - 1);
});

it("combina busca sem acento e filtros, sem atribuir prova oficial", () => {
  expect(
    filterBank(bank, {
      search: "conhecimentos bancarios",
      moduleId: first.id,
      difficulty: "Difícil",
      origin: "Autoral",
    }).map((r) => r.id),
  ).toEqual([q.id]);
  expect(filterBank(bank, { board: "Cesgranrio" })).toHaveLength(0);
  const tagged = { ...bank[0], board: "X", year: "2020", exam: "Banco", topic: "SFN" };
  expect(
    filterBank([tagged, ...bank], { board: "X", year: "2020", exam: "Banco", topic: "SFN" }),
  ).toEqual([tagged]);
});

it("prioriza erros no adaptativo, varia, não repete e não preenche déficit de outra disciplina", () => {
  const selected = draw([...bank].reverse(), 100, true);
  expect(selected[0].id).toBe(q.id);
  expect(new Set(selected.map((x) => x.id)).size).toBe(bank.length);
  expect(draw(bank, 2, false, rules).map((r) => r.subjectId)).toEqual(rules.map((r) => r.subjectId));
  expect(draw(bank, 2, false, [{ ...rules[0], count: 99 }])).toEqual([]);
});

it("conta brancos no denominador, aplica pesos e mínimos por disciplina e geral", () => {
  const rows = [bank[0], bank[first.questions.length]];
  const score = grade(rows, { [q.id]: q.correctIndex }, rules, 60);
  expect(score).toMatchObject({ correct: 1, blank: 1, percent: 75, passed: false });
  expect(score.subjects[1]).toMatchObject({ percent: 0, passed: false });
  expect(score.topics).toHaveLength(2);
  expect(
    grade(
      rows,
      { [q.id]: q.correctIndex },
      rules.map((r) => ({ ...r, minimum: 0 })),
      76,
    ).passed,
  ).toBe(false);
  expect(
    grade(
      rows,
      { [q.id]: q.correctIndex },
      rules.map((r) => ({ ...r, minimum: 0 })),
      75,
    ).passed,
  ).toBe(true);
});

it("registra somente opções marcadas com id estável e índice original inclusive zero", () => {
  const attempts = toAttempts("abc", bank, { [q.id]: 0 }, 1000);
  expect(attempts).toEqual([
    {
      id: "abc:" + q.id,
      questionId: q.id,
      moduleId: first.id,
      sessionId: "abc",
      selectedOption: 0,
      isCorrect: q.correctIndex === 0,
      answeredAt: "1970-01-01T00:00:01.000Z",
    },
  ]);
});

it("retoma usando o instante final salvo e limita a zero após o término", () => {
  expect(remaining(10_000, 6_500)).toBe(4);
  expect(remaining(10_000, 11_000)).toBe(0);
});

it("não monta prova com a mesma disciplina em duplicidade ou quantidade fracionária", () => {
  expect(draw(bank, 2, false, [rules[0], rules[0]])).toEqual([]);
  expect(draw(bank, 2, false, [{ ...rules[0], count: 1.5 }])).toEqual([]);
});
it("aceita exatamente 50% com pesos decimais",()=>{
  const questions=bank.slice(0,3).map((q,i)=>({...q,subjectId:String(i)}));
  const weights=[0.3,0.1,0.2].map((weight,i)=>({subjectId:String(i),weight,count:1,minimum:0}));
  const answers={[questions[0].id]:questions[0].correctIndex};
  expect(grade(questions,answers,weights,50).passed).toBe(true);
  expect(grade(questions,answers,weights,50.01).passed).toBe(false);
});
