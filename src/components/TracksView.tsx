"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { BookOpen, Play, Plus, Sparkles, Trash2 } from "lucide-react";
import { Badge, Button, Card, Dialog, ProgressBar, cn } from "@/components/ui/primitives";
import { calculateSubjectMastery } from "@/domain/study-engine";
import type {
  Module,
  QuestionAttempt,
  ReviewItem,
  StudySession,
  Subject,
  SubjectColorToken,
  Track,
} from "@/domain/types";

interface TracksViewProps {
  tracks: Track[];
  activeTrackId: string;
  modules: Module[];
  attempts: QuestionAttempt[];
  reviews: ReviewItem[];
  sessions: StudySession[];
  aiAvailable: boolean;
  remoteAiAllowed?: boolean;
  supabaseConfigured?: boolean;
  scopeEpoch?: number;
  scopeKey?: string;
  scopeSignal?: AbortSignal;
  isScopeActive?: (epoch: number) => boolean;
  getAccessToken?: () => Promise<string | null>;
  onSelectTrack: (trackId: string) => Promise<void>;
  onStartModule: (moduleId: string, subjectId: string) => Promise<void>;
  unavailableModuleId?: string | null;
  onCreateTrack: (input: { name: string; description: string; subjects: Subject[] }) => Promise<void>;
  onDeleteTrack: (trackId: string) => Promise<void>;
  onGenerateModule: (input: {
    trackId: string;
    subjectId: string;
    subjectName: string;
    topic: string;
    order: number;
  }) => Promise<{ ok: boolean; error?: string }>;
  onDeleteModule: (moduleId: string) => Promise<void>;
}

const COLOR_ROTATION: SubjectColorToken[] = ["orange", "amber", "emerald", "sky", "violet", "stone"];

export function TracksView(props: TracksViewProps) {
  const instanceKey =
    props.scopeKey ??
    (props.scopeEpoch !== undefined ? `epoch:${props.scopeEpoch}` : "default");
  return <TracksViewInner key={instanceKey} {...props} />;
}

function TracksViewInner({
  tracks,
  activeTrackId,
  modules,
  attempts,
  reviews,
  sessions,
  aiAvailable,
  remoteAiAllowed = true,
  supabaseConfigured = false,
  scopeEpoch,
  scopeSignal,
  isScopeActive,
  getAccessToken,
  onSelectTrack,
  onStartModule,
  unavailableModuleId,
  onCreateTrack,
  onDeleteTrack,
  onGenerateModule,
  onDeleteModule,
}: TracksViewProps) {
  const activeTrack = tracks.find((t) => t.id === activeTrackId) ?? tracks[0];
  const [expandedSubjectId, setExpandedSubjectId] = useState<string | null>(
    activeTrack?.subjects[0]?.id ?? null
  );

  // Create track modal
  const [newTrackOpen, setNewTrackOpen] = useState(false);
  const [trackName, setTrackName] = useState("");
  const [trackDesc, setTrackDesc] = useState("");
  const [subjectsText, setSubjectsText] = useState("");

  // Generate module modal
  const [genOpen, setGenOpen] = useState(false);
  const [genSubjectId, setGenSubjectId] = useState(activeTrack?.subjects[0]?.id ?? "");
  const [genTopic, setGenTopic] = useState("");
  const [genLoading, setGenLoading] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const generateControllerRef = useRef<AbortController | null>(null);

  // A entrada na conta não depende da IA: um visitante sem sessão precisa dela mesmo sem OpenRouter.
  const accountLink = supabaseConfigured && !remoteAiAllowed ? (
    <>
      {" "}
      <Link href="/progresso#conta" className="font-bold underline underline-offset-2">
        Entrar na conta
      </Link>
    </>
  ) : null;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      generateControllerRef.current?.abort();
    };
  }, []);

  const completedModuleIds = new Set(
    sessions.filter((s) => s.status === "completed" && s.moduleId).map((s) => s.moduleId as string)
  );

  const handleCreateTrackSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const names = subjectsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!trackName.trim() || names.length === 0) return;

    const subjects: Subject[] = names.map((name, idx) => ({
      id: `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${idx + 1}`,
      name,
      weight: idx < 2 ? 3 : idx < 4 ? 2 : 1,
      colorToken: COLOR_ROTATION[idx % COLOR_ROTATION.length],
    }));

    await onCreateTrack({
      name: trackName.trim(),
      description: trackDesc.trim() || "Trilha personalizada",
      subjects,
    });
    setTrackName("");
    setTrackDesc("");
    setSubjectsText("");
    setNewTrackOpen(false);
  };

  const handleGenerateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!genTopic.trim() || genLoading) return;
    const originEpoch = scopeEpoch;
    const originSignal = scopeSignal;
    const isStillActive = () => {
      if (!mountedRef.current) return false;
      if (originSignal?.aborted) return false;
      if (originEpoch !== undefined && isScopeActive && !isScopeActive(originEpoch)) return false;
      return true;
    };
    if (!remoteAiAllowed || !isStillActive()) {
      setGenError("Modo offline ou sessão somente local: confirme sua conta online para gerar módulos com IA.");
      return;
    }
    const subject =
      activeTrack.subjects.find((s) => s.id === genSubjectId) ?? activeTrack.subjects[0];
    if (!subject) return;

    const reqController = new AbortController();
    generateControllerRef.current?.abort();
    generateControllerRef.current = reqController;
    const onScopeAbort = () => reqController.abort();
    if (originSignal) {
      if (originSignal.aborted) {
        reqController.abort();
        return;
      }
      originSignal.addEventListener("abort", onScopeAbort, { once: true });
    }

    setGenLoading(true);
    setGenError(null);
    const existingCount = modules.filter(
      (m) => m.trackId === activeTrack.id && m.subjectId === subject.id
    ).length;

    try {
      if (getAccessToken) {
        const token = await getAccessToken();
        if (reqController.signal.aborted || !isStillActive()) {
          return;
        }
        if (supabaseConfigured && !token) {
          setGenError("Sessão ausente ou expirada. Entre novamente para usar a IA.");
          return;
        }
      }

      const res = await onGenerateModule({
        trackId: activeTrack.id,
        subjectId: subject.id,
        subjectName: subject.name,
        topic: genTopic.trim(),
        order: existingCount + 1,
      });
      if (reqController.signal.aborted || !isStillActive()) {
        return;
      }
      if (!res.ok) {
        setGenError(res.error ?? "Não foi possível gerar o módulo.");
        return;
      }
      setGenTopic("");
      setGenOpen(false);
    } finally {
      originSignal?.removeEventListener("abort", onScopeAbort);
      if (generateControllerRef.current === reqController) {
        generateControllerRef.current = null;
      }
      if (mountedRef.current) {
        setGenLoading(false);
      }
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--ink)]">
            Trilhas e <span className="text-[var(--accent-bright)]">Módulos</span>
          </h1>
          <p className="text-sm text-[var(--ink-muted)]">
            Acompanhe seu domínio por matéria, escolha um módulo específico ou crie novas trilhas.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setNewTrackOpen(true)}>
            <Plus className="size-4" aria-hidden="true" />
            Nova trilha
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setGenSubjectId(activeTrack.subjects[0]?.id ?? "");
              setGenError(null);
              setGenOpen(true);
            }}
          >
            <Sparkles className="size-4" aria-hidden="true" />
            Gerar módulo
          </Button>
        </div>
      </header>

      {/* Track selector pills */}
      <div className="flex flex-wrap items-center gap-2">
        {tracks.map((track) => {
          const isActive = track.id === activeTrack.id;
          return (
            <div key={track.id} className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => onSelectTrack(track.id)}
                className={cn(
                  "pressable rounded-full px-4 min-h-10 text-xs font-bold cursor-pointer",
                  isActive
                    ? "bg-[var(--accent)] text-white"
                    : "bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)] hover:border-[var(--accent-bright)]"
                )}
              >
                {track.name}
              </button>
              {track.source === "custom" ? (
                <button
                  type="button"
                  aria-label={`Excluir trilha ${track.name}`}
                  onClick={() => onDeleteTrack(track.id)}
                  className="pressable inline-flex size-9 items-center justify-center rounded-full text-[var(--ink-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] cursor-pointer"
                >
                  <Trash2 className="size-3.5" />
                </button>
              ) : null}
            </div>
          );
        })}
      </div>

      {/* Subjects & expandable modules */}
      <div className="flex flex-col gap-3">
        {activeTrack.subjects.map((subject) => {
          const subModules = modules
            .filter((m) => m.trackId === activeTrack.id && m.subjectId === subject.id)
            .sort((a, b) => a.order - b.order);
          const mastery = calculateSubjectMastery(
            subject.id,
            modules.filter((m) => m.trackId === activeTrack.id),
            attempts,
            reviews,
            completedModuleIds
          );
          const isExpanded = expandedSubjectId === subject.id;

          return (
            <Card key={subject.id} className="flex flex-col gap-3.5 p-5">
              <button
                type="button"
                onClick={() => setExpandedSubjectId(isExpanded ? null : subject.id)}
                className="flex w-full items-start justify-between gap-3 text-left cursor-pointer"
              >
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-bold text-[var(--ink)]">{subject.name}</span>
                    <Badge tone={subject.weight === 3 ? "accent" : "neutral"}>
                      Peso {subject.weight}
                    </Badge>
                  </div>
                  <span className="text-xs text-[var(--ink-muted)]">
                    {mastery.completedModules}/{mastery.totalModules} módulos ·{" "}
                    {mastery.accuracyPercent !== null
                      ? `${mastery.accuracyPercent}% de acerto`
                      : "sem questões ainda"}
                  </span>
                </div>
                <span className="text-sm font-extrabold font-mono-num text-[var(--accent-ink)]">
                  {mastery.masteryPercent}%
                </span>
              </button>

              <ProgressBar
                value={mastery.masteryPercent}
                max={100}
                label={`Domínio em ${subject.name}`}
              />

              {isExpanded ? (
                <div className="flex flex-col gap-2 pt-2 border-t border-[var(--border)]">
                  {subModules.length === 0 ? (
                    <p className="text-xs text-[var(--ink-muted)] py-2">
                      Ainda não há módulos nesta matéria. Use &ldquo;Gerar módulo&rdquo; com IA para criar o primeiro.
                    </p>
                  ) : (
                    subModules.map((mod) => {
                      const done = completedModuleIds.has(mod.id);
                      return (
                        <div
                          key={mod.id}
                          className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--surface-muted)] px-3.5 py-3"
                        >
                          <div className="flex flex-col gap-0.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <BookOpen className="size-3.5 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
                              <span className="text-sm font-semibold text-[var(--ink)]">
                                {mod.title}
                              </span>
                              {mod.source === "ai_generated" ? (
                                <Badge tone="accent">Gerado por IA</Badge>
                              ) : null}
                              {done ? <Badge tone="success">Concluído</Badge> : null}
                            </div>
                            <span className="text-xs text-[var(--ink-muted)]">
                              {mod.theoryCards.length} cartões · {mod.questions.length} questões ·{" "}
                              {mod.flashcards.length} flashcards
                            </span>
                            {unavailableModuleId === mod.id ? (
                              <p role="status" className="text-xs text-[var(--ink-muted)]">
                                Sem material para iniciar este módulo.
                              </p>
                            ) : null}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {mod.source !== "curated" ? (
                              <button
                                type="button"
                                aria-label={`Excluir módulo ${mod.title}`}
                                onClick={() => onDeleteModule(mod.id)}
                                className="pressable inline-flex size-9 items-center justify-center rounded-full text-[var(--ink-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] cursor-pointer"
                              >
                                <Trash2 className="size-4" />
                              </button>
                            ) : null}
                            <Button
                              size="sm"
                              variant={done ? "secondary" : "primary"}
                              onClick={() => onStartModule(mod.id, subject.id)}
                            >
                              <Play className="size-3.5 fill-current" aria-hidden="true" />
                              Estudar
                            </Button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              ) : null}
            </Card>
          );
        })}
      </div>

      {/* New Track Modal */}
      <Dialog open={newTrackOpen} title="Nova trilha de concurso" onClose={() => setNewTrackOpen(false)}>
        <form onSubmit={handleCreateTrackSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="track-name" className="text-xs font-bold text-[var(--ink)]">
              Nome da trilha
            </label>
            <input
              id="track-name"
              required
              value={trackName}
              onChange={(e) => setTrackName(e.target.value)}
              placeholder="Ex.: BASA Técnico Bancário"
              className="min-h-11 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 text-sm text-[var(--ink)]"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="track-desc" className="text-xs font-bold text-[var(--ink)]">
              Descrição curta (opcional)
            </label>
            <input
              id="track-desc"
              value={trackDesc}
              onChange={(e) => setTrackDesc(e.target.value)}
              placeholder="Ex.: Edital Cesgranrio com foco regional"
              className="min-h-11 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 text-sm text-[var(--ink)]"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="track-subjects" className="text-xs font-bold text-[var(--ink)]">
              Matérias (separadas por vírgula — as 2 primeiras recebem peso 3)
            </label>
            <textarea
              id="track-subjects"
              required
              rows={3}
              value={subjectsText}
              onChange={(e) => setSubjectsText(e.target.value)}
              placeholder="Conhecimentos Bancários, Português, Matemática Financeira"
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-2.5 text-sm text-[var(--ink)]"
            />
          </div>
          <Button type="submit" size="lg" className="w-full">
            Criar trilha
          </Button>
        </form>
      </Dialog>

      {/* Generate AI Module Modal */}
      <Dialog open={genOpen} title="Gerar módulo com IA" onClose={() => setGenOpen(false)}>
        <form onSubmit={handleGenerateSubmit} className="flex flex-col gap-4">
          {!aiAvailable ? (
            <p className="rounded-2xl bg-[var(--accent-soft)] p-3.5 text-xs text-[var(--accent-ink)]">
              Configure o OpenRouter no servidor para gerar módulos sob demanda.{accountLink}
            </p>
          ) : !remoteAiAllowed ? (
            <p className="rounded-2xl bg-[var(--accent-soft)] p-3.5 text-xs text-[var(--accent-ink)]">
              Modo offline ou sessão somente local: confirme sua conta online para gerar módulos com IA.{accountLink}
            </p>
          ) : null}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="gen-subject" className="text-xs font-bold text-[var(--ink)]">
              Matéria
            </label>
            <select
              id="gen-subject"
              value={genSubjectId}
              onChange={(e) => setGenSubjectId(e.target.value)}
              className="min-h-11 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 text-sm text-[var(--ink)]"
            >
              {activeTrack.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="gen-topic" className="text-xs font-bold text-[var(--ink)]">
              Tema específico do edital
            </label>
            <input
              id="gen-topic"
              required
              value={genTopic}
              onChange={(e) => setGenTopic(e.target.value)}
              placeholder="Ex.: Mercado de Capitais e Debêntures"
              className="min-h-11 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 text-sm text-[var(--ink)]"
            />
          </div>
          {genError ? (
            <p role="alert" className="rounded-2xl bg-[var(--danger-soft)] px-3.5 py-2.5 text-xs text-[var(--danger)]">
              {genError}
            </p>
          ) : null}
          <Button type="submit" size="lg" className="w-full" disabled={!aiAvailable || !remoteAiAllowed || genLoading}>
            <Sparkles className="size-4" aria-hidden="true" />
            {genLoading ? "Gerando módulo (teoria + 5 questões + 4 cards)..." : "Gerar e salvar módulo"}
          </Button>
        </form>
      </Dialog>
    </div>
  );
}
