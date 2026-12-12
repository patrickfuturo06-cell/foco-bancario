import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Professor } from "@/app/professor/Professor";
import { CURATED_MODULES, getEffectiveCatalog } from "@/content/catalog";
import { DEFAULT_USER_SETTINGS } from "@/domain/types";
import { useApp } from "@/components/AppProvider";

vi.mock("@/components/AppProvider", () => ({ useApp: vi.fn() }));
const mod = CURATED_MODULES[0];
const material = { id: "book", title: "Apostila", pages: ["Privada", "O mercado financeiro.".repeat(8)], note: "Anotação privada", url: "", createdAt: "" };
const save = vi.fn();
const fetchMock = vi.fn();
let scope: AbortController;
function init(ai = true) {
  scope = new AbortController();
  vi.mocked(useApp).mockReturnValue({
    ready: true, aiAvailable: ai, remoteAiAllowed: ai, supabaseConfigured: true,
    scopeEpoch: 1, scopeSignal: scope.signal, isScopeActive: () => !scope.signal.aborted,
    catalog: getEffectiveCatalog(), settings: DEFAULT_USER_SETTINGS, attempts: [], timeSlices: [],
    saveCustomModule: save, getAccessToken: async () => "session",
  } as unknown as ReturnType<typeof useApp>);
}
beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  init();
});
afterEach(() => { vi.unstubAllGlobals(); });

it("shows the selected lesson offline and keeps the scanner accessible", () => {
  init(false);
  render(<Professor materials={[]} params={new URLSearchParams()} />);
  fireEvent.click(screen.getByText("Ler aula"));
  expect(screen.getByText(mod.theoryCards[0].body)).toBeVisible();
  expect(screen.getByRole("link", { name: /Scanner/ })).toHaveAttribute("href", "/scanner");
  expect(screen.getByRole("button", { name: "Enviar" })).toBeDisabled();
  expect(fetchMock).not.toHaveBeenCalled();
});

it("only submits the chosen page and saves exclusively after review", async () => {
  const lesson = { ...mod, id: "ai-1", source: "ai_generated", title: "Lição · Apostila · p. 2" };
  fetchMock.mockResolvedValueOnce(Response.json({ lesson }));
  render(<Professor materials={[material]} params={new URLSearchParams("material=book")} />);
  fireEvent.change(screen.getByLabelText("Página"), { target: { value: "2" } });
  expect(fetchMock).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Gerar aula" }));
  const button = await screen.findByRole("button", { name: "Salvar na trilha" });
  const req = fetchMock.mock.calls[0][1];
  expect(JSON.parse(req.body)).toMatchObject({ page: 2, text: material.pages[1] });
  expect(req.body).not.toContain("Privada");
  expect(req.body).not.toContain(material.note);
  expect(req.headers.Authorization).toBe("Bearer session");
  expect(save).not.toHaveBeenCalled();
  fireEvent.click(button);
  expect(save).toHaveBeenCalledWith(lesson);
  expect(await screen.findByText(/Aula salva/)).toBeInTheDocument();
});

it("interrupts pending requests on scope change", async () => {
  fetchMock.mockReturnValueOnce(new Promise(() => {}));
  render(<Professor materials={[]} params={new URLSearchParams()} />);
  await waitFor(()=>expect(screen.getByRole("button", { name: "Simplificar" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "Simplificar" }));
  await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
  const signal = fetchMock.mock.calls[0][1].signal;
  scope.abort();
  expect(signal.aborted).toBe(true);
});

it("does not play automatically, picks a Portuguese device voice and stops on exit", () => {
  const local = { name: "Ana", lang: "pt-BR", localService: true };
  const voice = {
    getVoices: () => [{ name: "Online", lang: "pt-BR", localService: false }, local],
    addEventListener: vi.fn(), removeEventListener: vi.fn(), cancel: vi.fn(), speak: vi.fn(),
  };
  vi.stubGlobal("speechSynthesis", voice);
  vi.stubGlobal("SpeechSynthesisUtterance", class { constructor(public text: string) {} });
  init(false);
  render(<Professor materials={[]} params={new URLSearchParams("modo=audio")} />);
  expect(voice.speak).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Ouvir revisão" }));
  expect(voice.speak.mock.calls[0][0].voice).toBe(local);
  const cancelCalls = voice.cancel.mock.calls.length;
  fireEvent.click(screen.getByRole("button", { name: "Conversa" }));
  expect(voice.cancel.mock.calls.length).toBeGreaterThan(cancelCalls);
});

it("shows the score, justification and rewrite until the text changes", async () => {
  fetchMock.mockResolvedValueOnce(Response.json({
    rubric: [{criterion: "Conteúdo", score: 8, comment: "Boa tese."}],
    feedback: "Detalhe a conclusão.", rewrite: "Texto reescrito.",
  }));
  render(<Professor materials={[]} params={new URLSearchParams("modo=redacao")} />);
  fireEvent.change(screen.getByLabelText("Tema da proposta"), { target: { value: "Finanças" } });
  fireEvent.change(screen.getByLabelText("Critérios de avaliação"), { target: { value: "Conteúdo" } });
  const essay = screen.getByLabelText("Sua redação");
  fireEvent.change(essay, { target: { value: "Uma redação com tamanho suficiente para análise pelo professor." } });
  fireEvent.click(screen.getByRole("button", { name: "Corrigir com IA" }));
  expect(await screen.findByText("Conteúdo · 8/10")).toBeVisible();
  expect(screen.getByText("Texto reescrito.")).toBeVisible();
  fireEvent.change(essay, { target: { value: "Nova tese." } });
  expect(screen.queryByText("Texto reescrito.")).toBeNull();
});

it("sends the previous turn but clears context when the student changes source", async () => {
  fetchMock.mockResolvedValueOnce(Response.json({ answer: "Uma explicação." }))
    .mockResolvedValueOnce(Response.json({ answer: "A segunda explicação." }));
  render(<Professor materials={[]} params={new URLSearchParams()} />);
  await waitFor(()=>expect(screen.getByRole("button", { name: "Simplificar" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "Simplificar" }));
  await screen.findByText("Uma explicação.");
  fireEvent.click(screen.getByRole("button", { name: "Aprofundar" }));
  await screen.findByText("A segunda explicação.");
  expect(JSON.parse(fetchMock.mock.calls[1][1].body).history[0].answer).toBe("Uma explicação.");
  fireEvent.change(screen.getByLabelText("Material de estudo"), { target: { value: "" } });
  expect(screen.queryByText("Uma explicação.")).toBeNull();
});

it("keeps weekly advice local until requested and sends aggregates without attempt identifiers", async () => {
  const app = useApp();
  vi.mocked(useApp).mockReturnValue({ ...app, attempts: [{
    id: "private-id", sessionId: "private-session", moduleId: mod.id,
    questionId: mod.questions[0].id, selectedOption: 0, isCorrect: false,
    answeredAt: new Date().toISOString(),
  }] });
  fetchMock.mockResolvedValueOnce(Response.json({ answer: "Reveja o CMN." }));
  render(<Professor materials={[]} params={new URLSearchParams("modo=semana")} />);
  expect(fetchMock).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Analisar semana com IA" }));
  expect(await screen.findByText("Reveja o CMN.")).toBeVisible();
  const body = fetchMock.mock.calls[0][1].body;
  expect(JSON.parse(JSON.parse(body).context)).toMatchObject({ attempts: 1, correct: 0 });
  expect(body).not.toContain("private");
});

it("discards a late dictation result once the microphone is cancelled", () => {
  let deliver = () => {};
  class Mic {
    onresult!: (e: unknown) => void;
    start() { deliver = () => this.onresult({ results: [[{ transcript: "Texto cancelado" }]] }); }
    abort() {}
  }
  vi.stubGlobal("webkitSpeechRecognition", Mic);
  render(<Professor materials={[]} params={new URLSearchParams()} />);
  fireEvent.click(screen.getByRole("button", { name: "Ditar" }));
  fireEvent.click(screen.getByRole("button", { name: "Cancelar ditado" }));
  act(() => deliver());
  expect(screen.getByLabelText("Sua pergunta")).toHaveValue("");
  expect(fetchMock).not.toHaveBeenCalled();
});
