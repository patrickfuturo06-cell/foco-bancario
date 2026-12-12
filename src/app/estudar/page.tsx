"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, CalendarDays, Play } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { formatGoalDuration } from "@/domain/study-engine";
import {
  daysUntil,
  distributeTime,
  planForTrack,
  type ExamPlan,
  type StudyMaterial,
} from "@/domain/planner";
import { useDeviceState } from "@/storage/use-device-state";
import { ExamEditor, blankExam } from "./ExamEditor";
import { Library } from "./Library";
import s from "./Study.module.css";

function Study() {
  const params = useSearchParams();
  const tab = params.get("aba") ?? "plano";
  const {
    settings,
    catalog,
    attempts,
    sessions,
    dailyStats: stats,
    startRecommendedBlock,
    inProgressSession: paused,
  } = useApp();
  const router = useRouter();
  const track = catalog.tracks.find((t) => t.id === settings.activeTrackId) ?? catalog.tracks[0];
  const [current, setCurrent, ready] = useDeviceState<ExamPlan | null>("exam", null);
  const [saved, setSaved, listReady] = useDeviceState<ExamPlan[]>("exams", []);
  const [items, setItems, itemsReady] = useDeviceState<StudyMaterial[]>("materials", []);
  const [budget, setBudget, budgetReady] = useDeviceState("budget", {
    date: "",
    target: 0,
    light: false,
  });
  const [topicStatus, setTopicStatus] = useState("");
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");
  if (!ready || !listReady || !itemsReady || !budgetReady) return <p>Carregando plano…</p>;

  const exam = current?.trackId === track.id ? current : null;
  const choices = saved.filter((e) => e.trackId === track.id);
  const plan = exam ?? blankExam(track);
  const left = daysUntil(plan.date, stats.todayDate);
  const expired = left < 0;
  const custom = budget.date === stats.todayDate;
  const light = custom && budget.light;
  const remaining = Math.max(0, (custom ? budget.target : stats.goalMinutes) - stats.todayMinutes);
  const durations = distributeTime(Math.ceil(remaining / 5) * 5, light);
  const sequence = planForTrack(
    plan,
    track,
    catalog.modules,
    attempts,
    sessions,
    stats.todayDate,
    durations.length,
  );
  const pending = plan.topics.filter((t) => !t.done).length;
  const perDay = left > 0 ? Math.ceil(pending / left) : 0;
  const first = sequence[0];
  const duration = durations[0];
  async function activate(next: ExamPlan | null, durable = false) {
    if (!durable) {
      const active = setCurrent(next);
      const list = next ? setSaved((items) => [next, ...items.filter((e) => e.id !== next.id)]) : true;
      return (await active) && (await list);
    }
    if (next && !(await setSaved((list) => [next, ...list.filter((e) => e.id !== next.id)], true)))
      return false;
    return setCurrent(next, true);
  }

  async function start() {
    if (paused) return router.push("/bloco?id=" + encodeURIComponent(paused.id));
    if (!first || starting) return;
    if (duration === 5 || duration === 10)
      return router.push(
        "/questoes?min=" + duration + "&materia=" + encodeURIComponent(first.subjectId),
      );
    setStarting(true);
    try {
      const session = await startRecommendedBlock({ subjectId: first.subjectId, duration });
      if (session) router.push("/bloco?id=" + encodeURIComponent(session.id));
      else setError("Sem conteúdo para este bloco. Escolha outra matéria em Trilhas.");
    } catch {
      setError("O bloco não pôde ser iniciado. Tente novamente.");
    } finally {
      setStarting(false);
    }
  }

  return (
    <div className={s.page}>
      <div className={s.tabs}>
        {[
          ["plano", "Plano"],
          ["edital", "Edital"],
          ["biblioteca", "Biblioteca"],
        ].map(([id, label]) => (
          <Link key={id} aria-current={tab === id ? "page" : undefined} href={"/estudar?aba=" + id}>
            {label}
          </Link>
        ))}
        <Link href="/trilhas">Trilhas ↗</Link>
      </div>
      {tab === "biblioteca" ? (
        <Library items={items} setItems={setItems} />
      ) : tab === "edital" ? (
        <ExamEditor
          key={exam?.id ?? "novo"}
          track={track}
          exam={exam}
          items={items}
          onSave={async (edited, source) => {
            if (
              source &&
              !(await setItems((old) => [source, ...old.filter((i) => i.id !== source.id)], true))
            )
              return;
            if (await activate(edited, true)) router.push("/estudar");
          }}
        />
      ) : (
        <>
          <header className={s.stack}>
            <div className={s.row}>
              <span className={s.eyebrow}>{exam ? "Concurso ativo" : "Plano de hoje"}</span>
              <Link className={s.link} href="/estudar?aba=edital">
                <CalendarDays size={16} />
                {exam ? "Editar edital" : "Configurar edital"}
              </Link>
            </div>
            <h1>{exam?.name ?? "Quanto tempo você tem?"}</h1>
            {exam ? (
              <p>
                {exam.board && exam.board + " · "}
                {!exam.date
                  ? "Data a definir"
                  : expired
                    ? "Prova encerrada · ajuste a data ou altere o concurso"
                    : left === 0
                      ? "Prova hoje"
                      : left === 1
                        ? "Prova amanhã"
                        : "Faltam " + left + " dias para a prova"}
                {left > 0 &&
                  pending > 0 &&
                  " · " +
                    perDay +
                    (perDay === 1 ? " tópico" : " tópicos") +
                    " por dia para fechar o edital"}
              </p>
            ) : (
              <p>Escolha o tempo disponível. O plano se ajusta à sua meta e ao desempenho na trilha.</p>
            )}
            {choices.length > 0 && (
              <details>
                <summary>Gerenciar concursos</summary>
                <div className={s.row}>
                  <label>
                    Meu concurso
                    <select
                      value={exam?.id ?? ""}
                      onChange={(e) => activate(choices.find((c) => c.id === e.target.value) ?? null)}
                    >
                      <option value="">Somente trilha</option>
                      {choices.map((c) => (
                        <option value={c.id} key={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {exam && (
                    <button
                      className={s.link}
                      onClick={() => {
                        if (
                          window.confirm(
                            "Excluir este concurso e sua lista de tópicos? O material continuará na biblioteca.",
                          )
                        ) {
                          setSaved((old) => old.filter((c) => c.id !== exam.id));
                          setCurrent(null);
                        }
                      }}
                    >
                      Excluir concurso
                    </button>
                  )}
                </div>
              </details>
            )}
          </header>
          <section className={s.stack}>
            {exam && <h2>Tempo disponível agora</h2>}
            <div className={s.choices}>
              {[5, 10, 15, 30, 60, 120].map((n) => (
                <button
                  key={n}
                  aria-label={n + " minutos"}
                  aria-pressed={custom && remaining === n}
                  onClick={() =>
                    setBudget({ date: stats.todayDate, target: stats.todayMinutes + n, light })
                  }
                >
                  {n >= 60 ? n / 60 + "h" : n + "′"}
                </button>
              ))}
            </div>
            <div className={s.row}>
              <label>
                <input
                  type="checkbox"
                  checked={light}
                  onChange={(e) =>
                    setBudget({
                      date: stats.todayDate,
                      target: stats.todayMinutes + remaining,
                      light: e.target.checked,
                    })
                  }
                />
                Pouca concentração · até 15 min por vez
              </label>
              {custom && (
                <button
                  className={s.link}
                  onClick={() => setBudget({ date: "", target: 0, light: false })}
                >
                  Usar meta diária
                </button>
              )}
            </div>
          </section>
          <section className={s.box}>
            <div className={s.row}>
              <h2>
                {paused
                  ? "Continue de onde parou"
                  : !remaining
                    ? "Tempo planejado cumprido"
                    : remaining + " min restantes"}
              </h2>
              <small>{stats.todayMinutes} min estudados hoje</small>
            </div>
            {(paused || first) && (
              <button
                disabled={starting}
                style={{ marginBlock: 14 }}
                className={s.primary}
                onClick={start}
              >
                <Play size={16} fill="currentColor" />
                {paused
                  ? "Retomar bloco"
                  : duration < 15
                    ? "Treinar " + duration + " min"
                    : "Iniciar bloco de " + duration + " min"}
              </button>
            )}
            {paused ? (
              <p>
                Há um bloco de {paused.targetMinutes} min em andamento. O roteiro será recalculado depois
                dele.
              </p>
            ) : !remaining ? (
              <p>Escolha mais tempo acima para continuar.</p>
            ) : !first ? (
              <Link className={s.link} href="/trilhas">
                Adicionar conteúdo em Trilhas →
              </Link>
            ) : (
              <ol className={s.schedule}>
                {sequence.map((item, i) => (
                  <li key={i}>
                    <div>
                      <strong>{track.subjects.find((x) => x.id === item.subjectId)?.name}</strong>
                      <p>
                        {durations[i] < 15 ? "Treino rápido" : "Bloco de estudo"} ·{" "}
                        {item.first === null ? "Sem tentativas" : item.first + "% em inéditas"}
                      </p>
                    </div>
                    <span>{durations[i]} min</span>
                  </li>
                ))}
              </ol>
            )}
            {error && (
              <p role="alert" className={s.error}>
                {error}
              </p>
            )}
          </section>
          {exam && (
            <section className={s.stack}>
              <div className={s.row}>
                <h2>Conteúdo programático</h2>
                <strong>
                  {plan.topics.length - pending} / {plan.topics.length}
                </strong>
              </div>
              <p>
                Marque cada tópico depois de estudá-lo. A cobertura declarada e o desempenho nas questões
                são medidos separadamente.
              </p>
              {topicStatus && <small role="status">{topicStatus}</small>}
              {plan.subjects.map((r) => {
                const topics = plan.topics.filter((t) => t.subjectId === r.subjectId);
                return (
                  <details key={r.subjectId} className={s.line}>
                    <summary>
                      {track.subjects.find((t) => t.id === r.subjectId)?.name} ·{" "}
                      {topics.filter((t) => t.done).length}/{topics.length}
                    </summary>
                    <div className={s.stack}>
                      {topics.map((t) => (
                        <label key={plan.topics.indexOf(t)}>
                          <input
                            type="checkbox"
                            checked={t.done}
                            onChange={async () => {
                              setTopicStatus("Salvando…");
                              const saved = await activate({
                                ...plan,
                                topics: plan.topics.map((x) => (x === t ? { ...x, done: !x.done } : x)),
                              });
                              setTopicStatus(
                                saved ? "Progresso salvo neste aparelho." : "Falha ao salvar o tópico.",
                              );
                            }}
                          />
                          {t.label}
                          {t.page > 0 && <small> · p. {t.page}</small>}
                        </label>
                      ))}
                      <Link
                        className={s.link}
                        href={"/questoes?materia=" + encodeURIComponent(r.subjectId)}
                      >
                        Treinar matéria <ArrowRight size={16} />
                      </Link>
                    </div>
                  </details>
                );
              })}
            </section>
          )}
          <p>
            O plano considera o peso das questões, a cobertura, os blocos recentes e os acertos em
            questões inéditas. O tempo é estimado e se ajusta aos minutos efetivos.
          </p>
        </>
      )}
      <small>Editais, preferências do plano e biblioteca ficam neste navegador, no perfil atual.</small>
    </div>
  );
}

export default function StudyPage() {
  const { ready, scopeKey, settings, dueReviews } = useApp();
  return (
    <AppShell dueCount={dueReviews.length} goalLabel={formatGoalDuration(settings.dailyGoalMinutes)}>
      <Suspense fallback={<p>Carregando…</p>}>
        {ready && <Study key={scopeKey + settings.activeTrackId} />}
      </Suspense>
    </AppShell>
  );
}
