import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FocusBlockRunner } from "@/components/FocusBlockRunner";
import { CURATED_MODULES } from "@/content/catalog";
import type { StudySession } from "@/domain/types";

const sampleModule = CURATED_MODULES[0];

function makeSession(): StudySession {
  return {
    id: "sess-test-1",
    sessionType: "module",
    trackId: "bancario-comercial",
    subjectId: sampleModule.subjectId,
    moduleId: sampleModule.id,
    status: "in_progress",
    targetMinutes: 15,
    activeSeconds: 0,
    currentStage: "theory",
    stageIndex: 0,
    itemSnapshot: {
      theoryCardIds: [sampleModule.theoryCards[0].id],
      questionIds: [sampleModule.questions[0].id],
      flashcardIds: [sampleModule.flashcards[0].id],
    },
    startedAt: "2026-12-04T12:00:00.000Z",
    completedAt: null,
    updatedAt: "2026-12-04T12:00:00.000Z",
  };
}

describe("FocusBlockRunner (Modo Foco, timer anti-inflação e 3 etapas)", () => {
  afterEach(() => {
    vi.useRealTimers();
    Object.defineProperty(document, "hidden", { configurable: true, value: false });
  });

  it("percorre micro-teoria -> questão com feedback + destravar IA -> flashcard -> conclusão", async () => {
    const onSaveSession = vi.fn().mockResolvedValue(undefined);
    const onRecordAttempt = vi.fn().mockResolvedValue(undefined);
    const onRateReview = vi.fn().mockResolvedValue(undefined);
    const onFlushSeconds = vi.fn().mockResolvedValue(undefined);
    const onExit = vi.fn();

    render(
      <FocusBlockRunner
        session={makeSession()}
        modules={CURATED_MODULES}
        subjectName="Conhecimentos Bancários"
        aiAvailable={false}
        onSaveSession={onSaveSession}
        onRecordAttempt={onRecordAttempt}
        onRateReview={onRateReview}
        onFlushSeconds={onFlushSeconds}
        onExit={onExit}
      />
    );

    // Etapa 1: Micro-teoria
    expect(screen.getByText(sampleModule.theoryCards[0].title)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /ir para questões|próximo/i }));

    // Etapa 2: Questão
    expect(screen.getByText(sampleModule.questions[0].statement)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: new RegExp(sampleModule.questions[0].options[0].slice(0, 12), "i") }));
    fireEvent.click(screen.getByRole("button", { name: /confirmar resposta/i }));

    expect(onRecordAttempt).toHaveBeenCalledTimes(1);
    expect(screen.getByText(sampleModule.questions[0].explanation)).toBeInTheDocument();
    // Botão contextual de IA aparece só após responder e comunica indisponibilidade quando aiAvailable=false
    expect(screen.getByText(/ia não configurada|destravar erro/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /ir para revisão|próxima/i }));

    // Etapa 3: Flashcard
    expect(screen.getByText(sampleModule.flashcards[0].front)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /mostrar resposta/i }));
    expect(screen.getByText(sampleModule.flashcards[0].back)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /dominei/i }));

    expect(onRateReview).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/bloco concluído/i)).toBeInTheDocument();
  });

  it("Review Focus #2: pausa automaticamente quando a aba fica oculta > 30s sem inflar tempo", () => {
    vi.useFakeTimers();
    const onSaveSession = vi.fn().mockResolvedValue(undefined);
    const onFlushSeconds = vi.fn().mockResolvedValue(undefined);

    render(
      <FocusBlockRunner
        session={makeSession()}
        modules={CURATED_MODULES}
        subjectName="Conhecimentos Bancários"
        aiAvailable={false}
        onSaveSession={onSaveSession}
        onRecordAttempt={vi.fn()}
        onRateReview={vi.fn()}
        onFlushSeconds={onFlushSeconds}
        onExit={vi.fn()}
      />
    );

    act(() => {
      vi.advanceTimersByTime(5_000);
    });
    // Aba fica oculta por 90s
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
      vi.advanceTimersByTime(90_000);
    });
    Object.defineProperty(document, "hidden", { configurable: true, value: false });
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });

    expect(screen.getByText(/pausado/i)).toBeInTheDocument();
    // Não pode ter contado 95s (deve ter pausado em torno de 5s)
    expect(screen.queryByText(/13:25/)).not.toBeInTheDocument();
  });

  it("exibe aviso suave ao zerar o cronômetro sem expulsar o usuário da questão", () => {
    vi.useFakeTimers();
    const almostDoneSession = {
      ...makeSession(),
      targetMinutes: 15 as const,
      activeSeconds: 15 * 60 - 2,
    };

    render(
      <FocusBlockRunner
        session={almostDoneSession}
        modules={CURATED_MODULES}
        subjectName="Conhecimentos Bancários"
        aiAvailable={false}
        onSaveSession={vi.fn().mockResolvedValue(undefined)}
        onRecordAttempt={vi.fn()}
        onRateReview={vi.fn()}
        onFlushSeconds={vi.fn().mockResolvedValue(undefined)}
        onExit={vi.fn()}
      />
    );

    act(() => {
      vi.advanceTimersByTime(3_000);
    });

    expect(screen.getByText(/tempo do bloco atingido/i)).toBeInTheDocument();
    expect(screen.getByText(sampleModule.theoryCards[0].title)).toBeInTheDocument();
  });

  it("Important #4: faz flush imediato ao ocultar aba antes da meia-noite sem deslocar segundos para o dia seguinte", () => {
    vi.useFakeTimers();
    const beforeMidnight = new Date(2026, 11, 3, 23, 59, 50);
    vi.setSystemTime(beforeMidnight);

    const onFlushSeconds = vi.fn().mockResolvedValue(undefined);
    render(
      <FocusBlockRunner
        session={makeSession()}
        modules={CURATED_MODULES}
        subjectName="Conhecimentos Bancários"
        aiAvailable={false}
        onSaveSession={vi.fn().mockResolvedValue(undefined)}
        onRecordAttempt={vi.fn()}
        onRateReview={vi.fn()}
        onFlushSeconds={onFlushSeconds}
        onExit={vi.fn()}
      />
    );

    // Estuda 5s (23:59:50 -> 23:59:55)
    act(() => {
      vi.advanceTimersByTime(5_000);
    });

    // Oculta aba às 23:59:55 -> deve flushar imediatamente ainda no dia 2026-12-03
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });

    expect(onFlushSeconds).toHaveBeenCalledTimes(1);
    const [, endIso, flushedSeconds] = onFlushSeconds.mock.calls[0];
    expect(flushedSeconds).toBe(5);
    const endDate = new Date(endIso);
    expect(endDate.getDate()).toBe(3);
    expect(endDate.getHours()).toBe(23);
  });
});
