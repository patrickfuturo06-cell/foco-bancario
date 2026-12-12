import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CURATED_TRACKS } from "@/content/catalog";
import {
  parseNotice,
  daysUntil,
  accuracySplit,
  distributeTime,
  rankSubjects,
  weeklyGoal,
  reminderDue,
} from "@/domain/planner";
import { useDeviceState } from "@/storage/use-device-state";

const profile = vi.hoisted(() => ({ user: null as null | { id: string }, ready: true }));
vi.mock("@/components/AppProvider", () => ({ useApp: () => profile }));

describe("Planejamento pessoal", () => {
  it("lê somente indicações explícitas e conserva a página", () => {
    const draft = parseNotice(
      [
        "Data da prova: 21/02/2027\nBanca: FGV",
        "PORTUGUÊS - 10 questões - peso 1,5\n1. Concordância verbal",
      ],
      CURATED_TRACKS[0].subjects,
    );
    expect(draft.date).toBe("2027-02-21");
    expect(draft.board).toBe("FGV");
    expect(draft.subjects).toMatchObject([{ subjectId: "lingua-portuguesa", count: 10, weight: 1.5 }]);
    expect(draft.topics[0]).toMatchObject({ page: 2, label: "Concordância verbal" });
    expect(parseNotice(["Inscrições 15/01/2027\nData da prova 31/02/2027"], []).date).toBe("");
  });
  it("conta dias civis e distribui todo o tempo inclusive com baixa concentração", () => {
    expect(daysUntil("2027-01-01", "2026-12-31")).toBe(1);
    expect(daysUntil("2026-12-31", "2027-01-01")).toBe(-1);
    expect(distributeTime(120, true)).toEqual(Array(8).fill(15));
    expect(distributeTime(35, false)).toEqual([30, 5]);
    expect(distributeTime(10, false)).toEqual([10]);
    expect(distributeTime(0, false)).toEqual([]);
  });
  it("distingue inéditas de repetições em histórico fora de ordem", () => {
    expect(
      accuracySplit([
        { questionId: "a", answeredAt: "02", isCorrect: true },
        { questionId: "a", answeredAt: "01", isCorrect: false },
      ]),
    ).toEqual({ first: 0, repeat: 100 });
    expect(accuracySplit([])).toEqual({ first: null, repeat: null });
  });
  it("dá prioridade ao edital e compensa a matéria que já recebeu blocos", () => {
    const rules = ["a", "b"].map((subjectId) => ({ subjectId, weight: 1, count: 5, minimum: 60 }));
    const exam = {
      id: "p",
      name: "Prova",
      board: "",
      date: "",
      minutes: 30,
      minimum: 0,
      subjects: rules,
      topics: [],
    };
    const modules = rules.map((r) => ({ id: r.subjectId, subjectId: r.subjectId }));
    const attempts = [{ moduleId: "b", questionId: "1", answeredAt: "01", isCorrect: false }];
    const plan = rankSubjects(exam, modules, attempts, [], "2026-12-12", 3);
    expect(plan.map((p) => p.subjectId)).toEqual(["b", "a", "b"]);
    expect(rankSubjects(exam, [], attempts, [], "2026-12-12", 3)).toEqual([]);
  });
  it("sugere uma carga gradual e dispara o aviso apenas no horário escolhido", () => {
    expect(weeklyGoal(0, 120)).toBe(840);
    expect(weeklyGoal(200, 120)).toBe(225);
    expect(weeklyGoal(900, 120)).toBe(840);
    const now = new Date(2026, 11, 12, 19, 30);
    expect(reminderDue("19:30", "", now)).toBe(true);
    expect(reminderDue("19:30", "2026-12-12", now)).toBe(false);
    expect(reminderDue("19:31", "", now)).toBe(false);
  });
  it("impede que o peso do edital exclua uma disciplina do ciclo", () => {
    const subjects = ["a", "b"].map((subjectId, i) => ({
      subjectId,
      weight: i ? 1 : 2,
      count: i ? 1 : 20,
      minimum: 0,
    }));
    const exam = {
      id: "test",
      name: "",
      board: "",
      date: "",
      minutes: 5,
      subjects,
      minimum: 0,
      topics: [],
    };
    const modules = subjects.map((r) => ({ id: r.subjectId, subjectId: r.subjectId }));
    const done: { subjectId: string }[] = [];
    for (let i = 0; i < 60; i++) {
      done.push(rankSubjects(exam, modules, [], done.slice(-30), "2026-12-12", 1)[0]);
    }
    expect(done.filter((s) => s.subjectId === "b").length).toBeGreaterThanOrEqual(10);
  });
  it("preserva atualizações rápidas sem misturar convidado e conta", async () => {
    const { result, rerender } = renderHook(() => useDeviceState("test", 0));
    await waitFor(() => expect(result.current[2]).toBe(true));
    act(() => {
      result.current[1](2);
      result.current[1]((n) => n + 1);
    });
    expect(result.current[0]).toBe(3);
    profile.user = { id: "another" };
    rerender();
    expect(result.current[0]).toBe(0);
    await waitFor(() => expect(result.current[2]).toBe(true));
    profile.user = null;
    rerender();
    await waitFor(() => expect(result.current[0]).toBe(3));
  });
});
it("não anuncia confirmação durável se o IndexedDB rejeitar o conteúdo", async () => {
  const { result } = renderHook(() => useDeviceState<unknown>("quota", null));
  await waitFor(() => expect(result.current[2]).toBe(true));
  const observed = vi.fn();
  window.addEventListener("foco-storage-error", observed);
  try {
    const ok = await result.current[1]({ notCloneable: () => null }, true);
    expect(ok).toBe(false);
    expect(result.current[0]).toBeNull();
    expect(observed).toHaveBeenCalledOnce();
  } finally {
    window.removeEventListener("foco-storage-error", observed);
  }
});
