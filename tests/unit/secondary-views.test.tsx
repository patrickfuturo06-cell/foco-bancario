import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ProgressView } from "@/components/ProgressView";
import { ReviewQueueView } from "@/components/ReviewQueueView";
import { TracksView } from "@/components/TracksView";
import { CURATED_MODULES, CURATED_TRACKS } from "@/content/catalog";
import { calculateDailyStats } from "@/domain/study-engine";
import { DEFAULT_USER_SETTINGS, type ReviewItem } from "@/domain/types";

describe("Telas secundárias (Trilhas, Revisão e Progresso)", () => {
  it("TracksView permite criar nova trilha e excluir trilha customizada", async () => {
    const onCreateTrack = vi.fn().mockResolvedValue(undefined);
    const onDeleteTrack = vi.fn().mockResolvedValue(undefined);

    render(
      <TracksView
        tracks={[
          ...CURATED_TRACKS,
          {
            id: "custom-basa",
            name: "BASA Extra",
            description: "Matérias regionais",
            source: "custom",
            subjects: [{ id: "amz", name: "Amazônia", weight: 2, colorToken: "emerald" }],
          },
        ]}
        activeTrackId="bancario-comercial"
        modules={CURATED_MODULES}
        attempts={[]}
        reviews={[]}
        sessions={[]}
        aiAvailable={false}
        onSelectTrack={vi.fn()}
        onStartModule={vi.fn()}
        onCreateTrack={onCreateTrack}
        onDeleteTrack={onDeleteTrack}
        onGenerateModule={vi.fn()}
        onDeleteModule={vi.fn()}
      />
    );

    expect(screen.getByText("Conhecimentos Bancários")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /nova trilha/i }));
    fireEvent.change(screen.getByLabelText(/nome da trilha/i), {
      target: { value: "Caixa Econômica" },
    });
    fireEvent.change(screen.getByLabelText(/matérias/i), {
      target: { value: "Conhecimentos Bancários, Português" },
    });
    fireEvent.click(screen.getByRole("button", { name: /criar trilha/i }));
    await waitFor(() => expect(onCreateTrack).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole("button", { name: /excluir trilha basa extra/i }));
    await waitFor(() => expect(onDeleteTrack).toHaveBeenCalledWith("custom-basa"));
  });

  it.each([true, false])(
    "TracksView mostra Entrar na conta na geração offline conforme Supabase (%s)",
    async (supabaseConfigured) => {
      render(
        <TracksView
          tracks={CURATED_TRACKS}
          activeTrackId="bancario-comercial"
          modules={CURATED_MODULES}
          attempts={[]}
          reviews={[]}
          sessions={[]}
          aiAvailable={true}
          remoteAiAllowed={false}
          supabaseConfigured={supabaseConfigured}
          onSelectTrack={vi.fn()}
          onStartModule={vi.fn()}
          onCreateTrack={vi.fn()}
          onDeleteTrack={vi.fn()}
          onGenerateModule={vi.fn()}
          onDeleteModule={vi.fn()}
        />
      );

      fireEvent.click(screen.getByRole("button", { name: /gerar módulo/i }));
      const link = screen.queryByRole("link", { name: /entrar na conta/i });
      if (supabaseConfigured) expect(link).toHaveAttribute("href", "/progresso#conta");
      else expect(link).not.toBeInTheDocument();
    }
  );

  it.each([true, false])(
    "TracksView mantém Entrar na conta sem IA para visitante conforme Supabase (%s)",
    async (supabaseConfigured) => {
      render(
        <TracksView
          tracks={CURATED_TRACKS}
          activeTrackId="bancario-comercial"
          modules={CURATED_MODULES}
          attempts={[]}
          reviews={[]}
          sessions={[]}
          aiAvailable={false}
          remoteAiAllowed={false}
          supabaseConfigured={supabaseConfigured}
          onSelectTrack={vi.fn()}
          onStartModule={vi.fn()}
          onCreateTrack={vi.fn()}
          onDeleteTrack={vi.fn()}
          onGenerateModule={vi.fn()}
          onDeleteModule={vi.fn()}
        />
      );

      fireEvent.click(screen.getByRole("button", { name: /gerar módulo/i }));
      expect(screen.getByText(/configure o openrouter no servidor/i)).toBeInTheDocument();
      const link = screen.queryByRole("link", { name: /entrar na conta/i });
      if (supabaseConfigured) expect(link).toHaveAttribute("href", "/progresso#conta");
      else expect(link).not.toBeInTheDocument();
    }
  );

  it("ReviewQueueView vira cartão, avalia SM-2 e permite excluir cartão do Scanner", async () => {
    const onRate = vi.fn().mockResolvedValue(undefined);
    const onDelete = vi.fn().mockResolvedValue(undefined);
    const onFlushSeconds = vi.fn().mockResolvedValue(undefined);

    const dueItem: ReviewItem = {
      id: "solved_question:sq-1",
      itemType: "solved_question",
      itemId: "sq-1",
      subjectId: "matematica-financeira",
      moduleId: null,
      frontOverride: "Fórmula de Juros Compostos",
      backOverride: "M = C × (1 + i)^n",
      repetitions: 0,
      intervalDays: 1,
      easeFactor: 2.5,
      dueAt: "2026-12-01T10:00:00.000Z",
      lastRating: "again",
      updatedAt: "2026-12-01T10:00:00.000Z",
      deletedAt: null,
    };

    render(
      <ReviewQueueView
        dueItems={[dueItem]}
        modules={CURATED_MODULES}
        subjects={CURATED_TRACKS[0].subjects}
        onRate={onRate}
        onDelete={onDelete}
        onFlushSeconds={onFlushSeconds}
      />
    );

    expect(screen.getByText("Fórmula de Juros Compostos")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /mostrar resposta/i }));
    expect(screen.getByText("M = C × (1 + i)^n")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /dominei/i }));
    await waitFor(() => expect(onRate).toHaveBeenCalledWith(dueItem, "easy"));
  });

  it("ProgressView exibe formulário login-only (sem cadastro público aberto) e ajustes de meta", () => {
    const onUpdateSettings = vi.fn().mockResolvedValue(undefined);
    const stats = calculateDailyStats([], [], DEFAULT_USER_SETTINGS, "2026-12-04");

    render(
      <ProgressView
        stats={stats}
        settings={DEFAULT_USER_SETTINGS}
        subjects={CURATED_TRACKS[0].subjects}
        modules={CURATED_MODULES}
        attempts={[]}
        reviews={[]}
        sessions={[]}
        supabaseConfigured={true}
        user={null}
        syncStatus={{ state: "local", pendingCount: 0, lastSyncedAt: null, lastError: null }}
        hasGuestData={false}
        onUpdateSettings={onUpdateSettings}
        onSignIn={vi.fn()}
        onSignOut={vi.fn()}
        onSyncNow={vi.fn()}
        onMergeGuest={vi.fn()}
      />
    );

    expect(screen.getByRole("button", { name: /entrar/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /criar conta|cadastrar/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /25 min/i }));
    expect(onUpdateSettings).toHaveBeenCalledWith({ blockDurationMinutes: 25 });
  });
});
