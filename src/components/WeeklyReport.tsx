"use client";

import { useState } from "react";
import Link from "next/link";
import { Award, Check, ArrowRight } from "lucide-react";
import { useDeviceState } from "@/storage/use-device-state";
import { getLocalDateKey } from "@/domain/study-engine";
import { weeklyGoal, type ExamPlan } from "@/domain/planner";
import { summarizeWeek } from "@/domain/tutor";
import { useApp } from "./AppProvider";
import { defaultReminder } from "./DeviceTools";
import { Card, Button, ProgressBar } from "./ui/primitives";

function calendarFile(time: string) {
  const now = new Date();
  const start = getLocalDateKey(now).replaceAll("-", "") + "T" + time.replace(":", "") + "00";
  const stamp = now.toISOString().replaceAll("-", "").replaceAll(":", "").slice(0, 15) + "Z";
  const events = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Foco Bancario//Estudos//PT",
    "BEGIN:VEVENT",
    "UID:foco-diario-" + time.replace(":", "") + "@foco.local",
    "DTSTAMP:" + stamp,
    "DTSTART:" + start,
    "DURATION:PT15M",
    "RRULE:FREQ=DAILY",
    "SUMMARY:Estudar no Foco Bancário",
    "BEGIN:VALARM",
    "TRIGGER:PT0M",
    "ACTION:DISPLAY",
    "DESCRIPTION:Hora de estudar",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ];
  return "data:text/calendar;charset=utf-8," + encodeURIComponent(events.join("\r\n"));
}

export function WeeklyReport() {
  const { dailyStats: stats, attempts, timeSlices, catalog, settings, scopeSignal } = useApp();
  const [goal, setGoal, ready] = useDeviceState("weekly-goals", { minutes: 0, questions: 30 });
  const [exam] = useDeviceState<ExamPlan | null>("exam", null);
  const [reminder, setReminder, loaded] = useDeviceState("reminder", defaultReminder);
  const [message, setMessage] = useState("");
  if (!ready || !loaded) return null;
  const current = summarizeWeek(attempts, timeSlices, catalog.modules);
  const mins = Math.floor(current.seconds / 60);
  const prev = stats.last14Days.slice(0, 7).reduce((n, d) => n + d.minutes, 0);
  const suggested = weeklyGoal(prev, stats.goalMinutes);
  const target = goal.minutes || suggested;
  const challenge = new Set(
    attempts
      .filter(
        (a) =>
          getLocalDateKey(new Date(a.answeredAt)) >= current.from &&
          getLocalDateKey(new Date(a.answeredAt)) <= current.through,
      )
      .map((a) => a.questionId),
  ).size;
  const earned = [
    stats.streakDays >= 3 ? "3 dias seguidos" : "",
    challenge >= goal.questions ? "Desafio cumprido" : "",
    mins >= target ? "Meta atingida" : "",
  ].filter(Boolean);
  const topics = exam?.trackId === settings.activeTrackId ? exam.topics : [];
  return (
    <Card className="flex flex-col gap-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold tracking-tight">Últimos 7 dias</h2>
        <Link
          className="flex items-center gap-2 text-[var(--accent-ink)] font-bold"
          href="/professor?modo=semana"
        >
          Relatório semanal <ArrowRight size={16} />
        </Link>
      </div>
      <div className="flex flex-col gap-2">
        <strong>
          {mins} de {target} min · {current.correct} acertos em {current.attempts} tentativas
        </strong>
        <ProgressBar label="Meta semanal de tempo" value={mins} max={target} />
        <p className="text-xs text-[var(--ink-muted)]">
          {prev
            ? (mins - prev >= 0 ? "+" : "") + (mins - prev) + " min em relação aos 7 dias anteriores."
            : "Sem minutos registrados nos 7 dias anteriores."}{" "}
          {goal.minutes ? "Meta fixa." : "Meta sugerida pelo ritmo anterior e pela meta diária."}
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <strong>
          Desafio semanal · {challenge} de {goal.questions} questões diferentes
        </strong>
        <ProgressBar label="Desafio da semana" value={challenge} max={goal.questions} />
      </div>
      {topics.length > 0 && (
        <Link href="/estudar" className="font-semibold">
          Cobertura do edital · {topics.filter((t) => t.done).length} de {topics.length} tópicos →
        </Link>
      )}
      {earned.length > 0 && (
        <div className="flex items-center flex-wrap gap-2 text-[var(--accent-ink)] font-bold">
          <Award size={20} />
          {earned.join(" · ")}
        </div>
      )}
      <details className="border-t border-[var(--border)] pt-3">
        <summary className="cursor-pointer font-bold py-1">Metas e lembretes</summary>
        <div className="flex flex-col gap-3 pt-4">
          <label>
            Meta de 7 dias
            <select
              className="w-full rounded-lg bg-[var(--surface-muted)] p-3 mt-1"
              value={goal.minutes}
              onChange={(e) => setGoal({ ...goal, minutes: Number(e.target.value) })}
            >
              <option value={0}>Automática · {suggested} min</option>
              {[60, 120, 180, 300, 420, 600, 840, 1050, 1260].map((n) => (
                <option key={n} value={n}>
                  {n} min
                </option>
              ))}
            </select>
          </label>
          <label>
            Questões diferentes em 7 dias
            <select
              className="w-full rounded-lg bg-[var(--surface-muted)] p-3 mt-1"
              value={goal.questions}
              onChange={(e) => setGoal({ ...goal, questions: Number(e.target.value) })}
            >
              {[5, 10, 20, 30, 50, 70, 90].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            Horário local do lembrete
            <input
              type="time"
              className="block rounded-lg bg-[var(--surface-muted)] p-3 mt-1"
              value={reminder.time}
              onChange={(e) => {
                if (e.target.value) setReminder({ ...reminder, time: e.target.value });
              }}
            />
          </label>
          <p className="text-xs text-[var(--ink-muted)]">
            O aviso funciona enquanto o app está aberto e a meta do dia está pendente. Para receber com o
            app fechado, importe o arquivo na sua agenda. Cancele o evento na própria agenda.
          </p>
          <div className="flex flex-wrap gap-3 items-center">
            <Button
              variant="secondary"
              onClick={async () => {
                setMessage("");
                if (reminder.enabled) {
                  setReminder({ ...reminder, enabled: false });
                  return;
                }
                let granted = false;
                try {
                  granted =
                    "Notification" in window && (await Notification.requestPermission()) === "granted";
                } catch {}
                if (scopeSignal.aborted) return;
                setReminder({ ...reminder, enabled: true });
                if (!granted)
                  setMessage("Sem permissão para notificações. O aviso aparecerá dentro do app.");
              }}
            >
              {reminder.enabled && <Check size={15} />}
              {reminder.enabled ? "Desativar lembrete" : "Ativar lembrete"}
            </Button>
            <a
              className="text-[var(--accent-ink)] font-bold"
              href={calendarFile(reminder.time)}
              download="foco-diario.ics"
            >
              Baixar para agenda
            </a>
          </div>
          {message && <p role="status">{message}</p>}
        </div>
      </details>
    </Card>
  );
}
