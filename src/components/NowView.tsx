"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Calculator,
  CloudCheck,
  Globe2,
  Handshake,
  Landmark,
  Languages,
  Layers3,
  Monitor,
  Flame,
  Play,
  RefreshCw,
  Sparkles,
  Zap,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { AppShell } from "@/components/AppShell";
import styles from "./NowView.module.css";
import { useDeviceState } from "@/storage/use-device-state";
import { planForTrack, type ExamPlan } from "@/domain/planner";
import { createBlockPlan, formatGoalDuration, hasSnapshotItems } from "@/domain/study-engine";
import type { BlockDuration } from "@/domain/types";

const subjectIcons: Record<string, typeof BookOpen> = {
  "conhecimentos-bancarios": Landmark,
  "vendas-negociacao": Handshake,
  "lingua-portuguesa": Languages,
  "matematica-financeira": Calculator,
  informatica: Monitor,
  "atualidades-mercado": Globe2,
};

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
    recommendation: original,
    recommendedSnapshot: originalItems,
    attempts, sessions, reviews,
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

  const [saved] = useDeviceState<ExamPlan|null>("exam",null);
  const exam = saved?.trackId === activeTrack.id ? saved : null;
  const preferred = exam && !inProgressSession
    ? planForTrack(exam, activeTrack, catalog.modules, attempts, sessions, dailyStats.todayDate, 1)[0]?.subjectId
    : undefined;
  const {recommendation, snapshot:recommendedSnapshot} = preferred
    ? createBlockPlan({track:activeTrack,modules:catalog.modules,sessions,attempts,reviews,nowIso:new Date().toISOString(),duration:settings.blockDurationMinutes,preferredSubjectId:preferred})
    : {recommendation:original,snapshot:originalItems};

  const handleStart = async (opts?: { duration?: BlockDuration; subjectId?: string }) => {
    if (starting || !ready) return;
    setStarting(true);
    setStartNotice(null);
    try {
      const session = await startRecommendedBlock({
        duration: opts?.duration ?? settings.blockDurationMinutes,
        subjectId: opts?.subjectId ?? preferred ?? null,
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
    ? catalog.tracks.find((track) => track.id === inProgressSession.trackId)?.subjects.find(
        (subject) => subject.id === inProgressSession.subjectId
      )?.name ??
      inProgressSession.subjectId
    : null;

  const goalLabel = formatGoalDuration(dailyStats.goalMinutes);
  const theoryCount = recommendedSnapshot.theoryCardIds.length;
  const questionCount = recommendedSnapshot.questionIds.length;
  const flashcardCount = recommendedSnapshot.flashcardIds.length;
  const hasBlockMaterial = hasSnapshotItems(recommendedSnapshot);

  const paused = ready ? inProgressSession : null;
  const subject = paused ? inProgressSubject : recommendation.subjectName;
  const SubjectIcon = subjectIcons[paused?.subjectId ?? recommendation.subjectId] ?? BookOpen;
  const blockTitle = paused
    ? catalog.modules.find((m) => m.id === paused.moduleId)?.title ?? "Reforço ativo em andamento"
    : hasBlockMaterial ? recommendation.title : "Sem material de estudo";
  const { goalMinutes, todayMinutes, blocksCompletedToday, estimatedBlocksRemaining, streakDays } = dailyStats;
  const duration = settings.blockDurationMinutes;
  const cannotStart = !ready || starting || !hasBlockMaterial;
  const synced = user && accountConfirmed && syncStatus.state === "synced" && !syncStatus.pendingCount;

  return (
    <AppShell dueCount={dueReviews.length} goalLabel={goalLabel}>
      <section className={styles.hero}>
        <div className={styles.lesson}>
          <div className={styles.subject}>
            <SubjectIcon size={19} aria-hidden="true" />
            {subject && <span>{subject}</span>}
            <span>{paused ? "Bloco em andamento" : `Próximo bloco · ${duration} min`}</span>
          </div>
          <h1>
            {(paused || hasBlockMaterial) && <span className="sr-only">Seu foco de hoje — </span>}
            <span>{blockTitle}</span>
          </h1>
          {paused ? (
            <>
              <p className={styles.muted}>
                {Math.floor(paused.activeSeconds / 60)} min feitos de {paused.targetMinutes} min.
                {" "}Retome de onde parou.
              </p>
              <div className={styles.actions}>
                <button className={styles.primary} onClick={() => router.push(`/bloco?id=${paused.id}`)}>
                  <Play size={16} fill="currentColor" aria-hidden="true" /> Retomar bloco agora
                </button>
                <button className={styles.alt} onClick={handleDiscardInProgress}>Descartar</button>
              </div>
            </>
          ) : (
            <>
              <div className={styles.meta}>
                <span><span data-testid="preview-theory-count">{theoryCount} {theoryCount === 1 ? "cartão" : "cartões"}</span> de teoria</span>
                <span data-testid="preview-questions-count">{questionCount} {questionCount === 1 ? "questão" : "questões"}</span>
                <span><span data-testid="preview-flashcards-count">{flashcardCount} {flashcardCount === 1 ? "card" : "cards"}</span> de revisão</span>
              </div>
              {hasBlockMaterial && (
                <details className={styles.reason}>
                  <summary>{recommendation.sessionType === "review_mix" ? "Reforço dinâmico" : "Por que este bloco?"}</summary>
                  <p>{recommendation.reason}</p>
                </details>
              )}
              <div className={styles.actions}>
                <button className={styles.primary} disabled={cannotStart}
                  onClick={() => handleStart()}>
                  <Play size={16} fill="currentColor" aria-hidden="true" />
                  {starting ? "Preparando…" : `Começar · ${duration} min`}
                </button>
                <button className={styles.alt} disabled={cannotStart}
                  aria-label="Bloco rápido (15 min)" onClick={() => handleStart({ duration: 15 })}>
                  <Zap size={18} aria-hidden="true" /> 15 min
                </button>
              </div>
              {ready && !hasBlockMaterial && (
                <button className={styles.change} onClick={() => router.push("/trilhas")}>
                  Abrir Trilhas <ArrowRight size={17} aria-hidden="true" />
                </button>
              )}
              <button
                className={styles.change}
                disabled={!ready || starting || activeTrack.subjects.length === 0}
                aria-expanded={pickingSubject}
                aria-controls="subject-picker"
                onClick={() => {
                  setStartNotice(null);
                  setPickingSubject((open) => !open);
                }}
              >
                <RefreshCw size={16} aria-hidden="true" />
                {pickingSubject ? "Fechar matérias" : "Trocar matéria"}
              </button>
              <div id="subject-picker" className={styles.picker} hidden={!pickingSubject}>
                <p>Escolha a matéria para iniciar um bloco de {duration} min.</p>
                {pickingSubject && activeTrack.subjects.map((item) => (
                  <button key={item.id} disabled={!ready || starting}
                    onClick={() => handleStart({ subjectId: item.id })}>
                    {item.name} <ArrowRight size={16} aria-hidden="true" />
                  </button>
                ))}
              </div>
              {startNotice && <p className={styles.notice} role="status">{startNotice}</p>}
            </>
          )}
        </div>
        <Image alt="" src="/icons/banco-foco.svg" width={540} height={450}
          className={styles.scene} unoptimized loading="eager" />
      </section>

      <section className={styles.daily} aria-label="Resumo de hoje">
        <div>
          <div className={styles.goal}>
            <strong>{dailyStats.fullGoalMet ? `Meta ${goalLabel} batida` : "Meta de hoje"}</strong>
            <span><b>{todayMinutes}</b> <span>/ {goalMinutes} min hoje</span></span>
          </div>
          <div className={styles.bar} role="progressbar" aria-label="Progresso diário rumo à meta de estudo"
            aria-valuemin={0} aria-valuemax={goalMinutes} aria-valuenow={Math.min(todayMinutes, goalMinutes)}
            aria-valuetext={`${todayMinutes} de ${goalMinutes} minutos`}>
            {Array.from({ length: Math.ceil(goalMinutes / duration) }, (_, i) => {
              const size = Math.min(duration, goalMinutes - i * duration);
              const fill = Math.max(0, Math.min(1, (todayMinutes - i * duration) / size));
              return <span key={i} style={{ flex: size }}><i style={{ width: `${100 * fill}%` }} /></span>;
            })}
          </div>
          <p>
            {blocksCompletedToday} {blocksCompletedToday === 1 ? "bloco concluído" : "blocos concluídos"}
            {estimatedBlocksRemaining > 0
              ? ` · ${estimatedBlocksRemaining === 1 ? "falta ~1 bloco" : `faltam ~${estimatedBlocksRemaining} blocos`} de ${duration} min`
              : " · meta diária concluída"}
          </p>
        </div>
        <Link href="/revisao" className={styles.metric}>
          <Layers3 aria-hidden="true" />
          <div>
            <strong>{dueReviews.length
              ? `${dueReviews.length} ${dueReviews.length === 1 ? "cartão vencido" : "cartões vencidos"} para revisão`
              : "Revisões em dia"}</strong>
            <p>Abrir fila de revisão</p>
            {dueReviews.length > 0 && (
              <span className="sr-only">Revisões avulsas também contam na sua meta de {goalLabel}.</span>
            )}
          </div>
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
        <Link href="/progresso" className={styles.metric}>
          <Flame aria-hidden="true" />
          <div>
            <strong>{streakDays === 1 ? "1 dia seguido" : `${streakDays} dias seguidos`}</strong>
            <p>{dailyStats.rescueDayMet ? "Constância mantida" : "Faça um bloco ou estude 15 min"}</p>
          </div>
        </Link>
      </section>

      {hasBlockMaterial && recommendation.allModulesCompleted && aiAvailable && (
        <Link href="/trilhas" className={styles.notice}>
          <Sparkles size={18} aria-hidden="true" />
          Você já completou o núcleo inicial desta trilha. Gere novos módulos com IA em Trilhas.
        </Link>
      )}
      {authNotice && <p role="status" className={styles.notice}>{authNotice}</p>}
      <footer className={styles.footer}>
        <Link href="/trilhas">Trilhas · {activeTrack.name}</Link>
        <Link href="/estudar">{exam?.name ?? "Planejar meu dia"} →</Link>
        <Link href="/scanner">Escanear questão</Link>
        <span>{synced && <CloudCheck size={16} aria-hidden="true" />}{syncLabel}</span>
      </footer>
    </AppShell>
  );
}
