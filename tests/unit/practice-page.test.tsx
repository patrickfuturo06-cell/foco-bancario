import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import QuestionsPage from "@/app/questoes/page";
import { AppProvider } from "@/components/AppProvider";
import { createLocalStore } from "@/storage/local-store";

const params = new URLSearchParams();
const store = createLocalStore("guest");
vi.mock("next/navigation", () => ({ usePathname: () => "/questoes", useSearchParams: () => params }));

beforeEach(async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  localStorage.clear();
  await store.clearScope();
  params.delete("min");
  params.delete("materia");
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const open = () =>
  render(
    <AppProvider>
      <QuestionsPage />
    </AppProvider>,
  );
const click = async (name: RegExp) => fireEvent.click(await screen.findByRole("button", { name }));

it("pré-configura o treino breve da disciplina na URL", async () => {
  params.set("min", "5");
  params.set("materia", "lingua-portuguesa");
  open();
  expect(await screen.findByLabelText("Duração em minutos")).toHaveValue(5);
  expect(screen.getByLabelText("Disciplina")).toHaveValue("lingua-portuguesa");
});

it("retoma alternativa e dúvida, registra o erro uma vez e permite refazer", async () => {
  open();
  fireEvent.change(await screen.findByRole("searchbox"), { target: { value: "cb-m1-q1" } });
  await click(/^Favoritar$/);
  await click(/^Resolver$/);
  fireEvent.click(await screen.findByRole("radio", { name: /Tesouro Nacional/ }));
  await click(/Marcar dúvida/);
  cleanup();
  open();
  expect(await screen.findByRole("radio", { name: /Tesouro Nacional/ })).toBeChecked();
  expect(screen.getByRole("button", { name: /Marcar dúvida/ })).toHaveAttribute("aria-pressed", "true");
  await click(/^Finalizar$/);
  await screen.findByText(/Gabarito comentado/);
  const attempts = await store.getQuestionAttempts();
  expect(attempts).toHaveLength(1);
  expect(attempts[0]).toMatchObject({ questionId: "cb-m1-q1", selectedOption: 3, isCorrect: false });
  await click(/Voltar ao banco/);
  await click(/^Caderno de erros/);
  fireEvent.change(screen.getByLabelText("Motivo do erro"), { target: { value: "Distração" } });
  cleanup();
  open();
  await click(/^Caderno de erros/);
  expect(screen.getByLabelText("Motivo do erro")).toHaveValue("Distração");
  expect(screen.getByRole("button", { name: "Remover dos favoritos" })).toBeInTheDocument();
  await click(/^Refazer$/);
  fireEvent.click(await screen.findByRole("radio", { name: /Banco Central do Brasil/ }));
  await click(/^Finalizar$/);
  await screen.findByText(/Gabarito comentado/);
  expect((await store.getQuestionAttempts()).filter((a) => a.isCorrect)).toHaveLength(1);
  expect(await store.getQuestionAttempts()).toHaveLength(2);
});

it("ao voltar depois do prazo, entrega uma vez e deixa as questões em branco fora das tentativas", async () => {
  params.set("min", "10");
  open();
  await click(/^Iniciar simulado/);
  expect(await screen.findByText("Questão 1 de 6")).toBeInTheDocument();
  fireEvent.click(screen.getAllByRole("radio")[0]);
  await click(/^Próxima$/);
  expect(screen.getByText("Questão 2 de 6")).toBeVisible();
  cleanup();
  vi.spyOn(Date, "now").mockReturnValue(Date.now() + 620_000);
  open();
  expect(await screen.findByText(/Tempo esgotado/)).toBeVisible();
  expect(screen.getByText(/5 em branco/)).toBeVisible();
  expect(await store.getQuestionAttempts()).toHaveLength(1);
  await click(/Voltar ao banco/);
  await click(/^Histórico$/);
  await click(/Personalizado/);
  expect(await screen.findByText(/Tempo esgotado/)).toBeVisible();
  expect(await store.getQuestionAttempts()).toHaveLength(1);
});

it("impede iniciar prova com menos questões que a quantidade por matéria", async () => {
  const { createStore, set } = await import("idb-keyval");
  await set(
    JSON.stringify([null, "exam"]),
    {
      id: "ex",
      trackId: "bancario-comercial",
      name: "Teste de limite",
      board: "",
      date: "",
      minutes: 100,
      subjects: [{ subjectId: "lingua-portuguesa", count: 99, weight: 1, minimum: 50 }],
      minimum: 60,
      topics: [],
    },
    createStore("foco-device", "personal"),
  );
  open();
  await click(/^Simulados$/);
  fireEvent.change(screen.getByLabelText("Tipo de simulado"), { target: { value: "Modo prova" } });
  expect(screen.getByRole("button", { name: /Iniciar simulado/ })).toBeDisabled();
  expect(screen.getByText(/Somente .* disponíveis/)).toBeVisible();
});

it("mantém a disciplina da URL ao configurar um simulado e evita filtros contraditórios", async () => {
  params.set("materia", "informatica");
  open();
  await click(/^Simulados$/);
  expect(screen.getByLabelText("Disciplina")).toHaveValue("informatica");
  fireEvent.change(screen.getByLabelText("Tipo de simulado"), { target: { value: "Inéditas" } });
  await click(/^Filtros/);
  expect(screen.queryByLabelText("Desempenho")).not.toBeInTheDocument();
});

it("conta só o tempo de página visível e aceita navegador sem randomUUID", async () => {
  vi.stubGlobal("crypto", {});
  open();
  fireEvent.change(await screen.findByRole("searchbox"), { target: { value: "cb-m1-q1" } });
  const base = Date.now();
  const now = vi.spyOn(Date, "now").mockReturnValue(base);
  await click(/^Resolver$/);
  await screen.findByRole("timer");
  const visibility = vi.spyOn(document, "hidden", "get");
  now.mockReturnValue(base + 4000);
  visibility.mockReturnValue(true);
  fireEvent(document, new Event("visibilitychange"));
  now.mockReturnValue(base + 14000);
  visibility.mockReturnValue(false);
  fireEvent(document, new Event("visibilitychange"));
  now.mockReturnValue(base + 17000);
  fireEvent.click(screen.getAllByRole("radio")[0]);
  await click(/^Finalizar$/);
  await screen.findByText(/Gabarito comentado/);
  expect((await store.getTimeSlices()).reduce((n, t) => n + t.activeSeconds, 0)).toBe(7);
});
