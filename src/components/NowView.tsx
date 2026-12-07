"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Zap,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { AppShell } from "@/components/AppShell";
import { Badge, Button, Card, ProgressBar } from "@/components/ui/primitives";
import { formatGoalDuration, hasSnapshotItems } from "@/domain/study-engine";
import type { BlockDuration } from "@/domain/types";

function formatSyncText(
  state: string,
  pendingCount: number,
  hasUser: boolean,
  accountConfirmed: boolean
): string {
  if (!hasUser) return "Salvo localmente neste aparelho";
  if (!accountConfirmed || state === "offline") {
    return pendingCount > 0
      ? `Offline · ${pendingCount} registro(s) salvos na conta`
      : "Offline nesta conta (aguardando confirmação online)";
  }
  if (state === "syncing") return "Sincronizando com a nuvem...";
  if (state === "error") return "Sincronização pendente (offline ou erro)";
  if (pendingCount > 0) return `${pendingCount} registro(s) aguardando sync`;
  return "Sincronizado entre celular e computador";
}

export function NowView() {
  const router = useRouter();
  const {
    ready,
    settings,
    catalog,
    dailyStats,
    dueReviews,
    inProgressSession,
    recommendation,
    recommendedSnapshot,
    user,
    accountConfirmed,
    authNotice,
    syncStatus,
    aiAvailable,
    startRecommendedBlock,
    saveSession,
  } = useApp();

  const [pickingSubject, setPickingSubject] = useState(false);
  const [starting, setStarting] = useState(false);
  const [startNotice, setStartNotice] = useState<string | null>(null);

  const activeTrack =
    catalog.tracks.find((t) => t.id === settings.activeTrackId) ?? catalog.tracks[0];

  const handleStart = async (opts?: { duration?: BlockDuration; subjectId?: string }) => {
    if (starting || !ready) return;
    setStarting(true);
    setStartNotice(null);
    try {
      const session = await startRecommendedBlock({
        duration: opts?.duration ?? settings.blockDurationMinutes,
        subjectId: opts?.subjectId ?? null,
      });
      if (session) {
        router.push(`/bloco?id=${session.id}`);
      } else {
        setStartNotice(opts?.subjectId
          ? "Esta matéria está sem material para um bloco."
          : "Sem material para iniciar este bloco.");
      }
    } finally {
      setStarting(false);
    }
  };

  const handleDiscardInProgress = async () => {
    if (!inProgressSession) return;
    await saveSession({
      ...inProgressSession,
      status: "abandoned",
      updatedAt: new Date().toISOString(),
    });
  };

  const syncLabel = formatSyncText(
    syncStatus.state,
    syncStatus.pendingCount,
    Boolean(user),
    accountConfirmed
  );

  const inProgressSubject = inProgressSession
    ? activeTrack.subjects.find((s) => s.id === inProgressSession.subjectId)?.name ??
      inProgressSession.subjectId
    : null;

  const goalLabel = formatGoalDuration(dailyStats.goalMinutes);
  const theoryCount = recommendedSnapshot.theoryCardIds.length;
  const questionCount = recommendedSnapshot.questionIds.length;
  const flashcardCount = recommendedSnapshot.flashcardIds.length;
  const hasBlockMaterial = hasSnapshotItems(recommendedSnapshot);

  return (
    <AppShell dueCount={dueReviews.length} syncLabel={syncLabel} goalLabel={goalLabel}>
      <div className="flex flex-col gap-5">
        {/* Compact Header & Configured Daily Goal */}
        <header className="flex flex-col gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--ink)]">
                Seu foco de{" "}
                <span className="text-[var(--accent-bright)]">hoje</span>
              </h1>
              <p className="text-sm text-[var(--ink-muted)]">
                {activeTrack.name}
              </p>
            </div>
            <Badge tone={dailyStats.streakDays > 0 ? "accent" : "neutral"}>
              <Flame className="size-3.5" aria-hidden="true" />
              <span className="font-mono-num">{dailyStats.streakDays}</span>{" "}
              {dailyStats.streakDays === 1 ? "dia" : "dias"}
            </Badge>
          </div>

          <Card className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-extrabold font-mono-num text-[var(--ink)]">
                  {dailyStats.todayMinutes}
                </span>
                <span className="text-sm font-medium text-[var(--ink-muted)]">
                  / {dailyStats.goalMinutes} min hoje
                </span>
              </div>
              {dailyStats.fullGoalMet ? (
                <Badge tone="success">
                  <CheckCircle2 className="size-3.5" aria-hidden="true" />
                  Meta {goalLabel} batida
                </Badge>
              ) : dailyStats.rescueDayMet ? (
                <Badge tone="accent">Constância mantida</Badge>
              ) : (
                <span className="text-xs font-medium text-[var(--ink-muted)]">
                  Dia de resgate: 15 min
                </span>
              )}
            </div>

            <ProgressBar
              value={dailyStats.todayMinutes}
              max={dailyStats.goalMinutes}
              label="Progresso diário rumo à meta de estudo"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
              <span>
                {dailyStats.blocksCompletedToday}{" "}
                {dailyStats.blocksCompletedToday === 1 ? "bloco concluído" : "blocos concluídos"}
                {dailyStats.estimatedBlocksRemaining > 0
                  ? ` · ${
                      dailyStats.estimatedBlocksRemaining === 1
                        ? "falta ~1 bloco"
                        : `faltam ~${dailyStats.estimatedBlocksRemaining} blocos`
                    } de ${settings.blockDurationMinutes} min`
                  : " · meta diária concluída"}
              </span>
              <span className="md:hidden">{syncLabel}</span>
            </div>
            {authNotice ? (
              <p role="status" className="text-xs font-medium text-[var(--accent-ink)]">
                {authNotice}
              </p>
            ) : null}
          </Card>
        </header>

        {/* Resume paused block if present */}
        {ready && inProgressSession ? (
          <Card className="border-[var(--accent-bright)]/60 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <Badge tone="accent">
                <RotateCcw className="size-3.5" aria-hidden="true" />
                Bloco em andamento
              </Badge>
              <span className="text-xs font-mono-num text-[var(--ink-muted)]">
                {Math.floor(inProgressSession.activeSeconds / 60)} min feitos
              </span>
            </div>

            <div className="flex flex-col gap-1">
              <p className="text-sm font-semibold text-[var(--accent-ink)]">{inProgressSubject}</p>
              <h2 className="text-xl font-bold text-[var(--ink)]">
                {catalog.modules.find((m) => m.id === inProgressSession.moduleId)?.title ??
                  "Reforço ativo em andamento"}
              </h2>
              <p className="text-sm text-[var(--ink-muted)]">
                Retome exatamente de onde você parou — seu progresso e tempo estão salvos.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <Button
                size="lg"
                className="flex-1"
                onClick={() => router.push(`/bloco?id=${inProgressSession.id}`)}
              >
                <Play className="size-4.5 fill-current" aria-hidden="true" />
                Retomar bloco agora
              </Button>
              <Button variant="ghost" size="lg" onClick={handleDiscardInProgress}>
                Descartar
              </Button>
            </div>
          </Card>
        ) : (
          /* Single Dominant Next Block Card */
          <Card className="flex flex-col gap-5">
            <div className="flex items-center justify-between gap-2">
              <Badge tone="accent">
                <Clock className="size-3.5" aria-hidden="true" />
                Próximo bloco · {settings.blockDurationMinutes} min
              </Badge>
              {hasBlockMaterial && recommendation.sessionType === "review_mix" ? (
                <Badge tone="neutral">Reforço dinâmico</Badge>
              ) : null}
            </div>

            <div className="flex flex-col gap-1.5">
              {recommendation.subjectName ? (
                <p className="text-sm font-semibold text-[var(--accent-ink)]">
                  {recommendation.subjectName}
                </p>
              ) : null}
              <h2 className="text-2xl font-extrabold tracking-tight text-[var(--ink)] leading-snug">
                {hasBlockMaterial ? recommendation.title : "Sem material de estudo"}
              </h2>
              {hasBlockMaterial ? (
                <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
                  {recommendation.reason}
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[var(--surface-muted)] p-3 text-center">
              <div className="flex flex-col">
                <span className="text-xs text-[var(--ink-muted)]">Teoria</span>
                <span data-testid="preview-theory-count" className="text-sm font-bold text-[var(--ink)]">
                  {theoryCount} {theoryCount === 1 ? "cartão" : "cartões"}
                </span>
              </div>
              <div className="flex flex-col border-x border-[var(--border)]">
                <span className="text-xs text-[var(--ink-muted)]">Questões</span>
                <span data-testid="preview-questions-count" className="text-sm font-bold text-[var(--ink)]">
                  {questionCount} {questionCount === 1 ? "questão" : "questões"}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-xs text-[var(--ink-muted)]">Revisão</span>
                <span data-testid="preview-flashcards-count" className="text-sm font-bold text-[var(--ink)]">
                  {flashcardCount} {flashcardCount === 1 ? "card" : "cards"}
                </span>
              </div>
            </div>

            <Button
              size="lg"
              className="w-full text-base"
              disabled={!ready || starting || !hasBlockMaterial}
              onClick={() => handleStart()}
            >
              <Play className="size-5 fill-current" aria-hidden="true" />
              {starting ? "Preparando bloco..." : "Começar bloco agora"}
            </Button>

            {ready && !hasBlockMaterial ? (
              <Button variant="secondary" className="w-full" onClick={() => router.push("/trilhas")}>
                Abrir Trilhas
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            ) : null}

            {/* Quiet anti-friction shortcuts */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border)]">
              <button
                type="button"
                disabled={!ready || starting || !hasBlockMaterial}
                onClick={() => handleStart({ duration: 15 })}
                className="pressable inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Zap className="size-3.5 text-[var(--accent-bright)]" aria-hidden="true" />
                Bloco rápido (15 min)
              </button>
              <button
                type="button"
                disabled={!ready || activeTrack.subjects.length === 0}
                onClick={() => {
                  setStartNotice(null);
                  setPickingSubject((v) => !v);
                }}
                className="pressable inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                {pickingSubject ? "Fechar matérias" : "Trocar matéria"}
              </button>
            </div>

            {pickingSubject ? (
              <div className="flex flex-wrap gap-2 pt-1">
                {activeTrack.subjects.map((subj) => (
                  <button
                    key={subj.id}
                    type="button"
                    disabled={!ready || starting}
                    onClick={() => handleStart({ subjectId: subj.id })}
                    className="pressable rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold text-[var(--ink)] hover:border-[var(--accent-bright)] hover:bg-[var(--accent-soft)] cursor-pointer"
                  >
                    {subj.name}
                  </button>
                ))}
              </div>
            ) : null}
            {startNotice ? (
              <p role="status" className="text-sm text-[var(--ink-muted)]">{startNotice}</p>
            ) : null}
          </Card>
        )}

        {/* Quick secondary invitation only when meaningful (due reviews or completed curated set) */}
        {dueReviews.length > 0 ? (
          <Card className="flex items-center justify-between gap-4 py-4">
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-bold text-[var(--ink)]">
                {dueReviews.length} {dueReviews.length === 1 ? "cartão vencido" : "cartões vencidos"} para revisão
              </span>
              <span className="text-xs text-[var(--ink-muted)]">
                Revisões avulsas também contam na sua meta de {goalLabel}.
              </span>
            </div>
            <Button variant="secondary" size="sm" onClick={() => router.push("/revisao")}>
              Revisar
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          </Card>
        ) : null}

        {hasBlockMaterial && recommendation.allModulesCompleted && aiAvailable ? (
          <Card className="flex items-center justify-between gap-4 py-4 bg-[var(--accent-soft)]/50">
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-bold text-[var(--ink)]">
                Você já completou o núcleo inicial desta trilha
              </span>
              <span className="text-xs text-[var(--ink-muted)]">
                Continue nos blocos de reforço ou gere novos módulos com IA em Trilhas.
              </span>
            </div>
            <Button variant="primary" size="sm" onClick={() => router.push("/trilhas")}>
              <Sparkles className="size-4" aria-hidden="true" />
              Gerar
            </Button>
          </Card>
        ) : null}
      </div>
    </AppShell>
  );
}
