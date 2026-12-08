import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { QuestionScannerView } from "@/components/QuestionScannerView";
import { BANCARIO_COMERCIAL_TRACK } from "@/content/tracks/bancario-comercial";
import type { SolvedQuestion } from "@/domain/types";

describe("QuestionScannerView (Scanner multimodal IA e fallback honesto)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("Review Focus #5: exibe aviso honesto quando IA não está configurada", () => {
    render(
      <QuestionScannerView
        subjects={BANCARIO_COMERCIAL_TRACK.subjects}
        aiAvailable={false}
        history={[]}
        onSaveSolved={vi.fn()}
        onSaveAsFlashcard={vi.fn()}
        onDeleteSolved={vi.fn()}
      />
    );

    expect(screen.getByText(/ia não configurada neste ambiente/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /resolver passo a passo/i })).toBeDisabled();
  });

  it("oferece Entrar na conta no aviso offline quando o Supabase está configurado", () => {
    render(
      <QuestionScannerView
        subjects={BANCARIO_COMERCIAL_TRACK.subjects}
        aiAvailable={true}
        remoteAiAllowed={false}
        supabaseConfigured={true}
        history={[]}
        onSaveSolved={vi.fn()}
        onSaveAsFlashcard={vi.fn()}
        onDeleteSolved={vi.fn()}
      />
    );

    expect(screen.getByText(/ia indisponível no modo offline ou somente local/i)).toBeInTheDocument();
    const link = screen.getByRole("link", { name: /entrar na conta/i });
    expect(link).toHaveAttribute("href", "/progresso#conta");
  });

  it("oculta Entrar na conta no aviso offline quando o Supabase não está configurado", () => {
    render(
      <QuestionScannerView
        subjects={BANCARIO_COMERCIAL_TRACK.subjects}
        aiAvailable={true}
        remoteAiAllowed={false}
        supabaseConfigured={false}
        history={[]}
        onSaveSolved={vi.fn()}
        onSaveAsFlashcard={vi.fn()}
        onDeleteSolved={vi.fn()}
      />
    );

    expect(screen.getByText(/ia indisponível no modo offline ou somente local/i)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /entrar na conta/i })).not.toBeInTheDocument();
  });

  it("oferece Entrar na conta no aviso sem IA quando visitante e Supabase configurado", () => {
    render(
      <QuestionScannerView
        subjects={BANCARIO_COMERCIAL_TRACK.subjects}
        aiAvailable={false}
        remoteAiAllowed={false}
        supabaseConfigured={true}
        history={[]}
        onSaveSolved={vi.fn()}
        onSaveAsFlashcard={vi.fn()}
        onDeleteSolved={vi.fn()}
      />
    );

    expect(screen.getByText(/ia não configurada neste ambiente/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /entrar na conta/i })).toHaveAttribute(
      "href",
      "/progresso#conta"
    );
  });

  it("oculta Entrar na conta no aviso sem IA quando Supabase não está configurado", () => {
    render(
      <QuestionScannerView
        subjects={BANCARIO_COMERCIAL_TRACK.subjects}
        aiAvailable={false}
        remoteAiAllowed={false}
        supabaseConfigured={false}
        history={[]}
        onSaveSolved={vi.fn()}
        onSaveAsFlashcard={vi.fn()}
        onDeleteSolved={vi.fn()}
      />
    );

    expect(screen.getByText(/ia não configurada neste ambiente/i)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /entrar na conta/i })).not.toBeInTheDocument();
  });

  it("envia questão via multipart/form-data, mostra passo a passo e salva como flashcard", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          extractedQuestion: "Calcule o montante de R$ 1.000 a 10% a.m. por 2 meses.",
          directAnswer: "R$ 1.210,00",
          confidence: "alta",
          steps: ["M = 1000 × (1,10)²", "M = 1000 × 1,21 = R$ 1.210,00"],
          trapOrRule: "Juros compostos incidem sobre o montante do mês anterior.",
          suggestedFlashcard: {
            front: "Fórmula do montante em juros compostos",
            back: "M = C × (1 + i)^n",
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      )
    );

    const onSaveSolved = vi.fn().mockResolvedValue(undefined);
    const onSaveAsFlashcard = vi.fn().mockResolvedValue(undefined);
    const onDeleteSolved = vi.fn().mockResolvedValue(undefined);

    const existing: SolvedQuestion = {
      id: "sq-old",
      subjectId: "conhecimentos-bancarios",
      userPrompt: "Quem preside o CMN?",
      userNotes: "",
      extractedQuestion: "Quem preside o CMN?",
      directAnswer: "Ministro da Fazenda",
      confidence: "alta",
      steps: ["Lei 14.600/2023 define o Ministro da Fazenda como presidente."],
      trapOrRule: "Não é o Presidente do Bacen.",
      savedAsFlashcard: false,
      createdAt: "2026-12-03T10:00:00.000Z",
      updatedAt: "2026-12-03T10:00:00.000Z",
      deletedAt: null,
    };

    render(
      <QuestionScannerView
        subjects={BANCARIO_COMERCIAL_TRACK.subjects}
        aiAvailable={true}
        history={[existing]}
        onSaveSolved={onSaveSolved}
        onSaveAsFlashcard={onSaveAsFlashcard}
        onDeleteSolved={onDeleteSolved}
      />
    );

    fireEvent.change(screen.getByLabelText(/enunciado ou dúvida/i), {
      target: { value: "Montante de 1000 a 10% a.m. por 2 meses" },
    });
    fireEvent.click(screen.getByRole("button", { name: /resolver passo a passo/i }));

    await waitFor(() => expect(screen.getByText("R$ 1.210,00")).toBeInTheDocument());
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1]?.body).toBeInstanceOf(FormData);
    expect(onSaveSolved).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /salvar na revisão/i }));
    await waitFor(() => expect(onSaveAsFlashcard).toHaveBeenCalledTimes(1));

    // Exclusão lógica do histórico
    fireEvent.click(screen.getByRole("button", { name: /excluir dúvida/i }));
    expect(onDeleteSolved).toHaveBeenCalledWith("sq-old");
  });
});
