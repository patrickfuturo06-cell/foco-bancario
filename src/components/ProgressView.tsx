"use client";

import Link from "next/link";
import { accuracySplit } from "@/domain/planner";
import { useState, type FormEvent, type ReactNode } from "react";
import {
  Cloud,
  CloudOff,
  Flame,
  LogOut,
  Moon,
  RefreshCw,
  Sun,
} from "lucide-react";
import type { AuthUserInfo } from "@/components/AppProvider";
import { Badge, Button, Card, ProgressBar, cn } from "@/components/ui/primitives";
import { calculateSubjectMastery, type DailyStats } from "@/domain/study-engine";
import type {
  BlockDuration,
  Module,
  QuestionAttempt,
  ReviewItem,
  StudySession,
  Subject,
  SyncStatus,
  UserSettings,
} from "@/domain/types";

interface ProgressViewProps {
  stats: DailyStats;
  report?: ReactNode;
  settings: UserSettings;
  subjects: Subject[];
  modules: Module[];
  attempts: QuestionAttempt[];
  reviews: ReviewItem[];
  sessions: StudySession[];
  supabaseConfigured: boolean;
  user: AuthUserInfo | null;
  accountConfirmed?: boolean;
  authNotice?: string | null;
  syncStatus: SyncStatus;
  hasGuestData: boolean;
  onUpdateSettings: (patch: Partial<UserSettings>) => Promise<void>;
  onSignIn: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  onSignOut: () => Promise<void>;
  onSyncNow: () => Promise<void>;
  onMergeGuest: () => Promise<number>;
}

const GOAL_OPTIONS = [15, 30, 60, 90, 120, 150, 180] as const;
const BLOCK_OPTIONS: BlockDuration[] = [15, 20, 25, 30];

export function ProgressView({
  stats,
  report,
  settings,
  subjects,
  modules,
  attempts,
  reviews,
  sessions,
  supabaseConfigured,
  user,
  accountConfirmed = true,
  authNotice = null,
  syncStatus,
  hasGuestData,
  onUpdateSettings,
  onSignIn,
  onSignOut,
  onSyncNow,
  onMergeGuest,
}: ProgressViewProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [mergeFeedback, setMergeFeedback] = useState<string | null>(null);
  const [merging, setMerging] = useState(false);

  const completedModuleIds = new Set(
    sessions.filter((s) => s.status === "completed" && s.moduleId).map((s) => s.moduleId as string)
  );

  const maxDayMinutes = Math.max(stats.goalMinutes, ...stats.last14Days.map((d) => d.minutes), 30);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    const res = await onSignIn(email.trim(), password);
    setAuthLoading(false);
    if (!res.ok) {
      setAuthError(res.error ?? "Não foi possível entrar.");
    } else {
      setPassword("");
    }
  };

  const handleMerge = async () => {
    if (!accountConfirmed || merging) return;
    setMerging(true);
    try {
      const count = await onMergeGuest();
      if (count > 0) {
        setMergeFeedback(`${count} registro(s) locais mesclados à sua conta.`);
      } else {
        setMergeFeedback("Confirme sua conta online antes de mesclar os dados locais.");
      }
    } catch (error) {
      setMergeFeedback(error instanceof Error && error.message.includes("simulado") ? error.message : "Não foi possível concluir a mesclagem. Confira o armazenamento e tente novamente.");
    } finally {
      setMerging(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--ink)]">
            Progresso e <span className="text-[var(--accent-bright)]">Ajustes</span>
          </h1>
          <p className="text-sm text-[var(--ink-muted)]">
            Ritmo dos últimos 14 dias, pontos fracos por matéria e sincronização pessoal.
          </p>
        </div>
        <Badge tone="accent">
          <Flame className="size-3.5" aria-hidden="true" />
          <span className="font-mono-num">{stats.streakDays}</span> dias
        </Badge>
      </header>

      {report}
      {/* 14-day consistency chart */}
      <Card className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[var(--ink)]">Últimos 14 dias</h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Laranja forte = meta batida ({stats.goalMinutes}m) · laranja suave = dia de resgate (≥ 15m)
            </p>
          </div>
          <span className="text-sm font-extrabold font-mono-num text-[var(--ink)]">
            {stats.todayMinutes}m hoje
          </span>
        </div>

        <div className="relative pt-5">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-5 flex items-center justify-end border-t border-dashed border-[var(--accent-bright)]/40"
          >
            <span className="-mt-4 bg-[var(--surface)] pl-1.5 text-[10px] font-mono-num font-semibold text-[var(--accent-ink)]">
              Meta {stats.goalMinutes}m
            </span>
          </div>
          <div className="grid grid-cols-14 items-end gap-1.5 h-32 pt-3" aria-label="Gráfico de minutos estudados nos últimos 14 dias">
          {stats.last14Days.map((day) => {
            const heightPct = day.minutes > 0 ? Math.max(8, Math.round((day.minutes / maxDayMinutes) * 100)) : 4;
            const dayNum = day.date.slice(8, 10);
            return (
              <div key={day.date} className="flex flex-col items-center gap-1.5 h-full justify-end">
                <div
                  title={`${day.date}: ${day.minutes} min`}
                  className={cn(
                    "w-full rounded-t-lg transition-[height] duration-300",
                    day.fullGoalMet
                      ? "bg-[var(--accent)]"
                      : day.rescueMet
                        ? "bg-[var(--accent-bright)]/55"
                        : day.minutes > 0
                          ? "bg-[var(--ink-muted)]/35"
                          : "bg-[var(--surface-muted)]"
                  )}
                  style={{ height: `${heightPct}%` }}
                />
                <span className="text-[10px] font-mono-num text-[var(--ink-muted)]">{dayNum}</span>
              </div>
            );
          })}
          </div>
        </div>
      </Card>

      {/* Accuracy by subject */}
      <Card className="flex flex-col gap-4">
        <h2 className="text-base font-bold text-[var(--ink)]">Desempenho por matéria</h2>
        <p className="text-xs text-[var(--ink-muted)]">Mapa da trilha ativa. Cada faixa mostra os acertos gerais. Veja abaixo os resultados da primeira tentativa e das repetições.</p>
        <div className="flex flex-col gap-3">
          {subjects.map((subject) => {
            const m = calculateSubjectMastery(
              subject.id,
              modules,
              attempts,
              reviews,
              completedModuleIds
            );
            const mine = modules.filter(mod=>mod.subjectId===subject.id);
            const split = accuracySplit(attempts.filter(a=>mine.some(mod=>a.moduleId===mod.id)));
            const isWeak = m.accuracyPercent !== null && m.accuracyPercent < 65;
            return (
              <div key={subject.id} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-semibold text-[var(--ink)]">{subject.name}</span>
                  <div className="flex items-center gap-2">
                    {isWeak ? <Badge tone="danger">Reforçar</Badge> : null}
                    <span className="font-mono-num text-xs font-bold text-[var(--ink-muted)]">
                      {m.accuracyPercent !== null
                        ? `${m.accuracyPercent}% (${m.correctAttempts}/${m.totalAttempts})`
                        : "Sem dados"}
                    </span>
                  </div>
                </div>
                <ProgressBar
                  value={m.accuracyPercent ?? 0}
                  max={100}
                  label={`Acerto em ${subject.name}`}
                />
                <div className="flex items-center flex-wrap justify-between gap-1 text-xs text-[var(--ink-muted)]">
                  <span>Inéditas {split.first===null?"—":split.first+"%"} · Repetições {split.repeat===null?"—":split.repeat+"%"} · {m.completedModules}/{m.totalModules} aulas</span>
                  <Link className="py-2 text-[var(--accent-ink)] font-semibold" href={"/questoes?materia="+encodeURIComponent(subject.id)}>Treinar →</Link>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Routine & Theme Preferences */}
      <Card className="flex flex-col gap-5">
        <h2 className="text-base font-bold text-[var(--ink)]">Rotina e aparência</h2>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-bold text-[var(--ink-muted)]">Meta diária líquida</span>
          <div className="flex flex-wrap gap-2">
            {GOAL_OPTIONS.map((mins) => (
              <button
                key={mins}
                type="button"
                aria-label={`Meta de ${mins} min`}
                aria-pressed={settings.dailyGoalMinutes === mins}
                onClick={() => onUpdateSettings({ dailyGoalMinutes: mins })}
                className={cn(
                  "pressable rounded-full px-4 min-h-10 text-xs font-bold font-mono-num cursor-pointer",
                  settings.dailyGoalMinutes === mins
                    ? "bg-[var(--accent)] text-white"
                    : "bg-[var(--surface-muted)] text-[var(--ink)]"
                )}
              >
                {mins} min
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-bold text-[var(--ink-muted)]">Duração de cada bloco</span>
          <div className="flex flex-wrap gap-2">
            {BLOCK_OPTIONS.map((mins) => (
              <button
                key={mins}
                type="button"
                aria-pressed={settings.blockDurationMinutes === mins}
                onClick={() => onUpdateSettings({ blockDurationMinutes: mins })}
                className={cn(
                  "pressable rounded-full px-4 min-h-10 text-xs font-bold font-mono-num cursor-pointer",
                  settings.blockDurationMinutes === mins
                    ? "bg-[var(--accent)] text-white"
                    : "bg-[var(--surface-muted)] text-[var(--ink)]"
                )}
              >
                {mins} min
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
          <span className="text-sm font-semibold text-[var(--ink)]">Tema visual</span>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={settings.theme === "light" ? "primary" : "secondary"}
              onClick={() => onUpdateSettings({ theme: "light" })}
            >
              <Sun className="size-4" aria-hidden="true" />
              Claro
            </Button>
            <Button
              size="sm"
              variant={settings.theme === "dark" ? "primary" : "secondary"}
              onClick={() => onUpdateSettings({ theme: "dark" })}
            >
              <Moon className="size-4" aria-hidden="true" />
              Escuro
            </Button>
          </div>
        </div>
      </Card>

      {/* Personal Account & Sync (Login-only, zero public signup) */}
      <Card id="conta" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {user ? (
              <Cloud className="size-5 text-[var(--success)]" aria-hidden="true" />
            ) : (
              <CloudOff className="size-5 text-[var(--ink-muted)]" aria-hidden="true" />
            )}
            <h2 className="text-base font-bold text-[var(--ink)]">Sincronização celular ↔ PC</h2>
          </div>
          <Badge tone={syncStatus.state === "synced" ? "success" : syncStatus.state === "error" ? "danger" : "neutral"}>
            {syncStatus.state === "synced"
              ? "Sincronizado"
              : syncStatus.state === "syncing"
                ? "Sincronizando"
                : syncStatus.state === "offline" || (user && !accountConfirmed)
                  ? "Offline (local)"
                  : syncStatus.state === "error"
                    ? "Erro de sync"
                    : "Local"}
          </Badge>
        </div>

        <p className="text-xs text-[var(--ink-muted)]">Editais, biblioteca, favoritos, causas de erro, histórico de simulados e metas semanais ficam neste navegador. A sincronização de estudos inclui as tentativas e o tempo registrado.</p>
        {!supabaseConfigured ? (
          <p className="text-sm text-[var(--ink-muted)]">
            Modo 100% local ativo. Quando conectar seu Supabase pessoal nas variáveis de ambiente, você poderá entrar aqui para sincronizar celular e computador.
          </p>
        ) : user ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-[var(--ink)]">
              {accountConfirmed ? "Conectado como " : "Sessão local salva como "}
              <strong>{user.email ?? user.id}</strong>
              {syncStatus.lastSyncedAt
                ? ` · última sync às ${new Date(syncStatus.lastSyncedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`
                : ""}
            </p>
            {authNotice ? (
              <p role="status" className="text-xs font-medium text-[var(--accent-ink)]">
                {authNotice}
              </p>
            ) : null}
            {syncStatus.lastError ? (
              <p className="text-xs text-[var(--danger)]">{syncStatus.lastError}</p>
            ) : null}

            {hasGuestData ? (
              <div className="rounded-2xl bg-[var(--accent-soft)] p-3.5 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-semibold text-[var(--accent-ink)]">
                  {accountConfirmed
                    ? "Há estudos de visitante. Mesclar move também os materiais locais para este perfil e mantém suas preferências em caso de conflito."
                    : "Há estudos locais de convidado. Confirme sua conta online antes de mesclar."}
                </span>
                <Button
                  size="sm"
                  disabled={!accountConfirmed || merging}
                  onClick={handleMerge}
                >
                  {merging ? "Mesclando..." : "Mesclar agora"}
                </Button>
              </div>
            ) : null}
            {mergeFeedback ? (
              <p className="text-xs font-semibold text-[var(--success)]">{mergeFeedback}</p>
            ) : null}

            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={onSyncNow}>
                <RefreshCw className="size-4" aria-hidden="true" />
                {accountConfirmed ? "Sincronizar agora" : "Confirmar e sincronizar"}
              </Button>
              <Button size="sm" variant="ghost" onClick={onSignOut}>
                <LogOut className="size-4" aria-hidden="true" />
                Sair
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleLogin} className="flex flex-col gap-3">
            {authNotice ? (
              <p role="status" className="rounded-2xl bg-[var(--accent-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--accent-ink)]">
                {authNotice}
              </p>
            ) : null}
            <p className="text-xs text-[var(--ink-muted)]">
              Acesso exclusivo da sua conta pessoal (cadastro público desativado por segurança).
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Seu e-mail"
                aria-label="E-mail"
                className="min-h-11 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 text-sm text-[var(--ink)]"
              />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Sua senha"
                aria-label="Senha"
                className="min-h-11 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 text-sm text-[var(--ink)]"
              />
            </div>
            {authError ? <p className="text-xs text-[var(--danger)]">{authError}</p> : null}
            <Button type="submit" size="md" disabled={authLoading} className="sm:w-fit">
              {authLoading ? "Entrando..." : "Entrar na conta pessoal"}
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
