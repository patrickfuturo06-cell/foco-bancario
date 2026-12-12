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
    expect(screen.getByRole("link", { name: /escanear/i })).toHaveAttribute("href", "/scanner");
    expect(screen.getAllByRole("link", { name: /trilhas/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: /revisão/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: /progresso/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: /scanner|escanear/i }).length).toBeGreaterThan(0);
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
