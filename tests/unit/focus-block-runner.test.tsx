import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FocusBlockRunner } from "@/components/FocusBlockRunner";
import { CURATED_MODULES } from "@/content/catalog";
import type { QuestionAttempt, StudySession } from "@/domain/types";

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

  it("distribui a resposta correta pelas cinco letras entre sessões e mantém a ordem na retomada", () => {
    const question = sampleModule.questions[0];
    const orders = new Map<string, string[]>();
    const letters = new Set<string>();
    for (let i = 0; i <= 30; i++) {
      const id = "questao-" + (i % 30);
      const { unmount } = render(<FocusBlockRunner
        session={{ ...makeSession(), currentStage: "questions", id }}
        modules={CURATED_MODULES}
        subjectName="Conhecimentos Bancários"
        aiAvailable={false}
        onSaveSession={vi.fn()} onRecordAttempt={vi.fn()} onRateReview={vi.fn()} onFlushSeconds={vi.fn()} onExit={vi.fn()}
      />);
      const order = question.options.map(option => screen.getByText(option).closest("button")!.textContent![0]);
      expect([...order].sort()).toEqual(["A", "B", "C", "D", "E"]);
      if (orders.has(id)) expect(order).toEqual(orders.get(id));
      orders.set(id, order);
      letters.add(order[question.correctIndex]);
      unmount();
    }
    expect(letters.size).toBe(5);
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
    expect(screen.getByRole("progressbar", { name: "Progresso do bloco" })).toHaveAttribute("aria-valuenow", "0");
    fireEvent.click(screen.getByRole("button", { name: /ir para questões|próximo/i }));

    // Etapa 2: Questão
    expect(await screen.findByText(sampleModule.questions[0].statement)).toBeInTheDocument();
    expect(screen.getByText(sampleModule.questions[0].statement)).toHaveFocus();
    expect(screen.getByRole("group", { name: "Alternativas" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: new RegExp(sampleModule.questions[0].options[0].slice(0, 12), "i") }));
    fireEvent.click(screen.getByRole("button", { name: /confirmar resposta/i }));

    expect(onRecordAttempt).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(sampleModule.questions[0].explanation)).toBeInTheDocument();
    // Botão contextual de IA aparece só após responder e comunica indisponibilidade quando aiAvailable=false
    expect(screen.getByText(/ia não configurada|destravar erro/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /ir para revisão|próxima/i }));

    // Etapa 3: Flashcard
    expect(await screen.findByText(sampleModule.flashcards[0].front)).toBeInTheDocument();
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

  it("restaura questão já respondida ao montar, mantém feedback/avanço e conta tentativas pré-reload e duplicadas uma vez", async () => {
    const q1 = sampleModule.questions[0];
    const q2 = sampleModule.questions[1];
    const wrongOptionForQ1 = (q1.correctIndex + 1) % 5;

    const resumedSession: StudySession = {
      ...makeSession(),
      currentStage: "questions",
      stageIndex: 0,
      itemSnapshot: {
        theoryCardIds: [],
        questionIds: [q1.id, q2.id],
        flashcardIds: [sampleModule.flashcards[0].id],
      },
    };

    const existingAttempts: QuestionAttempt[] = [
      // Duas tentativas históricas na mesma sessão para Q1 (deve preservar e contar só 1x)
      {
        id: "att-q1-first",
        sessionId: resumedSession.id,
        moduleId: sampleModule.id,
        questionId: q1.id,
        selectedOption: wrongOptionForQ1,
        isCorrect: false,
        answeredAt: "2026-12-04T12:01:00.000Z",
      },
      {
        id: "att-q1-legacy-dup",
        sessionId: resumedSession.id,
        moduleId: sampleModule.id,
        questionId: q1.id,
        selectedOption: q1.correctIndex,
        isCorrect: true,
        answeredAt: "2026-12-04T12:02:00.000Z",
      },
      // Tentativa de outra sessão para Q2 não deve afetar a sessão atual
      {
        id: "att-other-session-q2",
        sessionId: "sess-other",
        moduleId: sampleModule.id,
        questionId: q2.id,
        selectedOption: q2.correctIndex,
        isCorrect: true,
        answeredAt: "2026-12-04T11:00:00.000Z",
      },
    ];

    const onRecordAttempt = vi.fn().mockResolvedValue(undefined);

    render(
      <FocusBlockRunner
        session={resumedSession}
        modules={CURATED_MODULES}
        attempts={existingAttempts}
        subjectName="Conhecimentos Bancários"
        aiAvailable={false}
        onSaveSession={vi.fn().mockResolvedValue(undefined)}
        onRecordAttempt={onRecordAttempt}
        onRateReview={vi.fn().mockResolvedValue(undefined)}
        onFlushSeconds={vi.fn().mockResolvedValue(undefined)}
        onExit={vi.fn()}
      />
    );

    // Q1 já está respondida com a tentativa original (errada)
    expect(screen.getByText(/Etapa 1\/2 · Questões/i)).toBeVisible();
    expect(screen.queryByRole("button", { name: /confirmar resposta/i })).not.toBeInTheDocument();
    const correctLetter = screen.getByText(q1.options[q1.correctIndex]).closest("button")!.textContent![0];
    expect(screen.getByText(new RegExp(`gabarito: letra ${correctLetter}`, "i"))).toBeInTheDocument();
    expect(screen.getByText(q1.explanation)).toBeInTheDocument();

    const wrongButton = screen.getByText(q1.options[wrongOptionForQ1]).closest("button");
    expect(wrongButton).toBeDisabled();
    expect(wrongButton).toHaveAttribute("aria-pressed", "true");

    // Avança para Q2 (que deve estar em aberto apesar da tentativa em outra sessão)
    fireEvent.click(screen.getByRole("button", { name: /próxima questão/i }));
    expect(await screen.findByText(q2.statement)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /confirmar resposta/i })).toBeDisabled();

    fireEvent.click(screen.getByText(q2.options[q2.correctIndex]));
    fireEvent.click(screen.getByRole("button", { name: /confirmar resposta/i }));
    expect(onRecordAttempt).toHaveBeenCalledTimes(1);
    expect(onRecordAttempt.mock.calls[0][0].questionId).toBe(q2.id);
    expect(onRecordAttempt.mock.calls[0][0].selectedOption).toBe(q2.correctIndex);

    fireEvent.click(await screen.findByRole("button", { name: /ir para revisão/i }));
    expect(await screen.findByText(sampleModule.flashcards[0].front)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /mostrar resposta/i }));
    fireEvent.click(screen.getByRole("button", { name: /dominei/i }));

    expect(await screen.findByText(/bloco concluído/i)).toBeInTheDocument();
    // Q1 (errada, 1x) + Q2 (certa, 1x) = 50%
    expect(screen.getByText("50%")).toBeInTheDocument();
  });

  it("impede gravação dupla em clique repetido rápido de Confirmar resposta", async () => {
    let resolveRecord!: () => void;
    const onRecordAttempt = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveRecord = resolve;
        })
    );
    const session: StudySession = {
      ...makeSession(),
      currentStage: "questions",
      stageIndex: 0,
      itemSnapshot: {
        theoryCardIds: [],
        questionIds: [sampleModule.questions[0].id],
        flashcardIds: [sampleModule.flashcards[0].id],
      },
    };

    render(
      <FocusBlockRunner
        session={session}
        modules={CURATED_MODULES}
        subjectName="Conhecimentos Bancários"
        aiAvailable={false}
        onSaveSession={vi.fn().mockResolvedValue(undefined)}
        onRecordAttempt={onRecordAttempt}
        onRateReview={vi.fn().mockResolvedValue(undefined)}
        onFlushSeconds={vi.fn().mockResolvedValue(undefined)}
        onExit={vi.fn()}
      />
    );

    const buttons = screen.getAllByRole("button").filter((b) => /^[A-E]/.test(b.textContent ?? ""));
    fireEvent.click(buttons[0]);
    const confirmBtn = screen.getByRole("button", { name: /confirmar resposta/i });
    fireEvent.click(confirmBtn);
    fireEvent.click(screen.getByRole("button", { name: /confirmar resposta|salvando resposta/i }));

    expect(onRecordAttempt).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolveRecord();
    });
  });

  it("P1: bloqueia avanço e finalização enquanto gravação está pendente e mantém status completed em bloco sem flashcards", async () => {
    let resolveRecord!: () => void;
    const onRecordAttempt = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveRecord = resolve;
        })
    );
    const savedSessions: StudySession[] = [];
    let resolveFirstSave!: () => void;
    let firstSavePending = true;
    const onSaveSession = vi.fn(async (sess: StudySession) => {
      savedSessions.push(sess);
      if (firstSavePending && sess.status !== "completed") {
        firstSavePending = false;
        await new Promise<void>((resolve) => {
          resolveFirstSave = resolve;
        });
      }
    });

    const noFlashcardsOvertimeSession: StudySession = {
      ...makeSession(),
      activeSeconds: 15 * 60 + 5,
      currentStage: "questions",
      stageIndex: 0,
      itemSnapshot: {
        theoryCardIds: [],
        questionIds: [sampleModule.questions[0].id],
        flashcardIds: [],
      },
    };

    render(
      <FocusBlockRunner
        session={noFlashcardsOvertimeSession}
        modules={CURATED_MODULES}
        subjectName="Conhecimentos Bancários"
        aiAvailable={false}
        onSaveSession={onSaveSession}
        onRecordAttempt={onRecordAttempt}
        onRateReview={vi.fn().mockResolvedValue(undefined)}
        onFlushSeconds={vi.fn().mockResolvedValue(undefined)}
        onExit={vi.fn()}
      />
    );

    const buttons = screen.getAllByRole("button").filter((b) => /^[A-E]/.test(b.textContent ?? ""));
    fireEvent.click(buttons[0]);
    fireEvent.click(screen.getByRole("button", { name: /confirmar resposta/i }));

    // Enquanto onRecordAttempt está pendente: sem feedback/botão avançar/finalizar da questão,
    // botão confirmar e banner de finalizar desabilitados, status não vira completed
    expect(screen.queryByRole("button", { name: /próxima questão|ir para revisão/i })).not.toBeInTheDocument();
    const overtimeFinishBtn = screen.getByRole("button", { name: /finalizar bloco/i });
    expect(overtimeFinishBtn).toBeDisabled();
    fireEvent.click(overtimeFinishBtn);
    expect(screen.queryByText(/bloco concluído/i)).not.toBeInTheDocument();
    expect(savedSessions.some((s) => s.status === "completed")).toBe(false);

    // Libera onRecordAttempt; o checkpoint da confirmação fica pendente
    await act(async () => {
      resolveRecord();
    });

    // Enquanto o checkpoint da confirmação ainda está pendente, botão de finalizar segue travado
    expect(screen.getByRole("button", { name: /salvando resposta/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /finalizar bloco/i })).toBeDisabled();
    expect(savedSessions.some((s) => s.status === "completed")).toBe(false);

    await act(async () => {
      resolveFirstSave();
    });

    const finishButtons = await screen.findAllByRole("button", { name: /finalizar bloco/i });
    const questionFinishBtn = finishButtons[finishButtons.length - 1];
    expect(questionFinishBtn).toBeEnabled();
    fireEvent.click(questionFinishBtn);
    expect(await screen.findByText(/bloco concluído/i)).toBeInTheDocument();

    expect(savedSessions.length).toBeGreaterThan(0);
    expect(savedSessions[savedSessions.length - 1].status).toBe("completed");
  });

  it("P1: captura falha transitória de gravação, exibe alerta acessível, preserva alternativa e permite retentar sem unhandledRejection", async () => {
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => {
      unhandled.push(reason);
    };
    process.on("unhandledRejection", onUnhandled);

    try {
      const onRecordAttempt = vi
        .fn()
        .mockRejectedValueOnce(new Error("QuotaExceededError"))
        .mockResolvedValueOnce(undefined);
      const onSaveSession = vi.fn().mockResolvedValue(undefined);

      const session: StudySession = {
        ...makeSession(),
        currentStage: "questions",
        stageIndex: 0,
        itemSnapshot: {
          theoryCardIds: [],
          questionIds: [sampleModule.questions[0].id, sampleModule.questions[1].id],
          flashcardIds: [sampleModule.flashcards[0].id],
        },
      };

      render(
        <FocusBlockRunner
          session={session}
          modules={CURATED_MODULES}
          subjectName="Conhecimentos Bancários"
          aiAvailable={false}
          onSaveSession={onSaveSession}
          onRecordAttempt={onRecordAttempt}
          onRateReview={vi.fn().mockResolvedValue(undefined)}
          onFlushSeconds={vi.fn().mockResolvedValue(undefined)}
          onExit={vi.fn()}
        />
      );

      const q1 = sampleModule.questions[0];
      fireEvent.click(screen.getByText(q1.options[q1.correctIndex]));
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: /confirmar resposta/i }));
        await new Promise((r) => setTimeout(r, 15));
      });

      expect(unhandled).toHaveLength(0);
      const alert = screen.getByRole("alert");
      expect(alert).toHaveTextContent(/não foi possível salvar sua resposta/i);
      expect(screen.getByText(q1.statement)).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /próxima questão/i })).not.toBeInTheDocument();

      const keptButton = screen.getByText(q1.options[q1.correctIndex]).closest("button");
      expect(keptButton).toHaveAttribute("aria-pressed", "true");
      expect(keptButton).not.toBeDisabled();

      // Retentativa após falha transitória deve funcionar normalmente
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: /confirmar resposta/i }));
      });
      expect(onRecordAttempt).toHaveBeenCalledTimes(2);
      expect(await screen.findByText(/acertou!/i)).toBeInTheDocument();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: /próxima questão/i })).toBeEnabled();
    } finally {
      process.off("unhandledRejection", onUnhandled);
    }
  });

  it("P1: mantém status completed mesmo se um checkpoint posterior ou re-render com prop in_progress ocorrer em bloco sem flashcards", async () => {
    const savedSessions: StudySession[] = [];
    const onSaveSession = vi.fn(async (sess: StudySession) => {
      savedSessions.push(sess);
    });

    const baseNoFlashcards: StudySession = {
      ...makeSession(),
      activeSeconds: 15 * 60 + 2,
      currentStage: "questions",
      stageIndex: 0,
      itemSnapshot: {
        theoryCardIds: [],
        questionIds: [sampleModule.questions[0].id],
        flashcardIds: [],
      },
    };

    const { rerender } = render(
      <FocusBlockRunner
        session={baseNoFlashcards}
        modules={CURATED_MODULES}
        subjectName="Conhecimentos Bancários"
        aiAvailable={false}
        onSaveSession={onSaveSession}
        onRecordAttempt={vi.fn().mockResolvedValue(undefined)}
        onRateReview={vi.fn().mockResolvedValue(undefined)}
        onFlushSeconds={vi.fn().mockResolvedValue(undefined)}
        onExit={vi.fn()}
      />
    );

    const buttons = screen.getAllByRole("button").filter((b) => /^[A-E]/.test(b.textContent ?? ""));
    fireEvent.click(buttons[0]);
    fireEvent.click(screen.getByRole("button", { name: /confirmar resposta/i }));

    const finishBtn = await screen.findByRole("button", { name: /finalizar bloco/i });
    fireEvent.click(finishBtn);
    expect(await screen.findByText(/bloco concluído/i)).toBeInTheDocument();

    // Simula re-render atrasado com sessão ainda in_progress + visibilitychange disparando checkpoint
    rerender(
      <FocusBlockRunner
        session={{ ...baseNoFlashcards, updatedAt: "2026-12-04T12:00:05.000Z" }}
        modules={CURATED_MODULES}
        subjectName="Conhecimentos Bancários"
        aiAvailable={false}
        onSaveSession={onSaveSession}
        onRecordAttempt={vi.fn().mockResolvedValue(undefined)}
        onRateReview={vi.fn().mockResolvedValue(undefined)}
        onFlushSeconds={vi.fn().mockResolvedValue(undefined)}
        onExit={vi.fn()}
      />
    );

    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });

    const completedSaves = savedSessions.filter((s) => s.status === "completed");
    expect(completedSaves.length).toBeGreaterThanOrEqual(1);
    expect(savedSessions[savedSessions.length - 1].status).toBe("completed");
  });
});

it.each([
  { name: "módulo removido", modules: [], trackId: sampleModule.trackId },
  { name: "itens de outra trilha", modules: CURATED_MODULES, trackId: "trilha-ficticia" },
])("abre bloco com $name sem iniciar cronômetro e permite voltar", async ({ modules, trackId }) => {
  vi.useFakeTimers();
  try {
    const onSaveSession = vi.fn().mockResolvedValue(undefined);
    const onFlushSeconds = vi.fn().mockResolvedValue(undefined);
    const onExit = vi.fn();
    const { unmount } = render(
      <FocusBlockRunner
        session={{ ...makeSession(), trackId }}
        modules={modules}
        subjectName="Matéria fictícia"
        aiAvailable={false}
        onSaveSession={onSaveSession}
        onRecordAttempt={vi.fn()}
        onRateReview={vi.fn()}
        onFlushSeconds={onFlushSeconds}
        onExit={onExit}
      />
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(16_000);
      window.dispatchEvent(new Event("pagehide"));
    });

    expect(onFlushSeconds).not.toHaveBeenCalled();
    expect(onSaveSession).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: /pausar cronômetro/i })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /conteúdo indisponível/i })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /voltar para agora/i }));
    expect(onExit).toHaveBeenCalledOnce();
    unmount();
    expect(onFlushSeconds).not.toHaveBeenCalled();
  } finally {
    vi.useRealTimers();
  }
});
it("na retomada avança pelos IDs e dispensa um cartão reagendado fora do bloco", async()=>{
  const flashcards=sampleModule.flashcards.slice(0,2);
  const save=vi.fn().mockResolvedValue(undefined);
  const rate=vi.fn().mockResolvedValue(undefined);
  render(<FocusBlockRunner session={{...makeSession(),currentStage:"flashcards",
    itemSnapshot:{theoryCardIds:[], questionIds:[], flashcardIds:flashcards.map(f=>f.id)}}}
    modules={CURATED_MODULES} subjectName="Conhecimentos Bancários" aiAvailable={false}
    reviews={[{id:"flashcard:"+flashcards[0].id,itemId:flashcards[0].id,itemType:"flashcard",subjectId:sampleModule.subjectId,
      moduleId:sampleModule.id, frontOverride:null, backOverride:null, repetitions:1,intervalDays:4,easeFactor:2.5,dueAt:"2099-01-01T00:00:00Z",lastRating:"easy",updatedAt:"2026-12-04T13:00:00Z",deletedAt:null}]}
    onSaveSession={save} onRecordAttempt={vi.fn()} onRateReview={rate} onFlushSeconds={vi.fn()} onExit={vi.fn()}/>);
  expect(screen.queryByText(flashcards[0].front)).toBeNull();
  fireEvent.click(screen.getByRole("button",{name:/mostrar resposta/i}));
  fireEvent.click(screen.getByRole("button",{name:/dominei/i}));
  expect(await screen.findByText(/bloco concluído/i)).toBeInTheDocument();
  expect(rate).toHaveBeenCalledTimes(1);
  expect(rate.mock.calls[0][0].itemId).toBe(flashcards[1].id);
});
