import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AppShell } from "@/components/AppShell";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}));

describe("AppShell (navegação enxuta e ocultação no Modo Foco)", () => {
  it("destaca a página atual e oferece os cinco destinos em uma única navegação", () => {
    render(
      <AppShell focusMode={false}>
        <div>Conteúdo principal</div>
      </AppShell>
    );

    expect(screen.getAllByRole("navigation")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Agora" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("navigation").querySelectorAll("a")).toHaveLength(5);
    for (const [name, href] of [["Estudar","/estudar"],["Questões","/questoes"],["Professor","/professor"],["Progresso","/progresso"]]) {
      expect(screen.getByRole("link", {name: new RegExp(name)})).toHaveAttribute("href", href);
    }
  });

  it("oculta completamente a barra de navegação e o botão Scanner durante o Modo Foco", () => {
    render(
      <AppShell focusMode={true}>
        <div>Bloco ativo</div>
      </AppShell>
    );

    expect(screen.getByText("Bloco ativo")).toBeInTheDocument();
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /scanner|escanear/i })).not.toBeInTheDocument();
  });

  it("exibe a meta configurada via goalLabel no cabeçalho", () => {
    render(
      <AppShell focusMode={false} goalLabel="1h30">
        <div>Rota secundária</div>
      </AppShell>
    );

    expect(screen.getByText("Cesgranrio · 1h30/dia")).toBeInTheDocument();
  });
});
