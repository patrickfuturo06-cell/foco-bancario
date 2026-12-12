"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Search, SlidersHorizontal } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { formatGoalDuration } from "@/domain/study-engine";
import {
  buildBank,
  draw,
  filterBank,
  grade,
  validRules,
  type BankRow,
  type Filters,
  type Item,
} from "@/domain/practice";
import type { ExamPlan } from "@/domain/planner";
import { useDeviceState } from "@/storage/use-device-state";
import { Favorite, Quiz, Reason, Results, pct, toggle, when, type Run } from "./session";
import s from "./practice.module.css";

type Notebook = {
  favorites: string[];
  reasons: Record<string, string>;
  history: Run[];
  active: Run | null;
};
const initial: Notebook = { favorites: [], reasons: {}, history: [], active: null };
const sections = ["Banco", "Favoritas", "Caderno de erros", "Simulados", "Histórico"] as const;
const modes = [
  "Rápido",
  "Adaptativo",
  "Por matéria",
  "Erros pendentes",
  "Inéditas",
  "Personalizado",
  "Modo prova",
] as const;
const labels = {
  topic: "Assunto",
  moduleId: "Módulo",
  difficulty: "Dificuldade",
  origin: "Origem",
  exam: "Concurso",
  board: "Banca",
  year: "Ano",
};

function Choices({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value?: string;
  options: Map<string, string>;
  onChange: (v: string) => void;
}) {
  return (
    <label>
      {label}
      <select value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
        <option value="">Todos</option>
        {Array.from(options).map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

function Selector({
  bank,
  filters,
  change,
  fixedPerformance,
}: {
  fixedPerformance: boolean;
  bank: BankRow[];
  filters: Filters;
  change: (filters: Filters) => void;
}) {
  const group = bank.filter((q) => !filters.subjectId || q.subjectId === filters.subjectId);
  const [show, setShow] = useState(false);
  const count = Object.entries(filters).filter(
    ([key, value]) => value && key !== "search" && key !== "subjectId",
  ).length;
  return (
    <div className={s.stack}>
      <div className={s.filters}>
        <label>
          Disciplina
          <select
            value={filters.subjectId ?? ""}
            onChange={(e) => change({ ...filters, subjectId: e.target.value, moduleId: "", topic: "" })}
          >
            <option value="">Todas</option>
            {Array.from(new Map(bank.map((q) => [q.subjectId, q.subject]))).map(([key, text]) => (
              <option key={key} value={key}>
                {text}
              </option>
            ))}
          </select>
        </label>
        <div className={s.search}>
          <Search size={17} aria-hidden="true" />
          <input
            name="busca"
            type="search"
            aria-label="Buscar questão"
            placeholder="Buscar questão…"
            autoComplete="off"
            value={filters.search ?? ""}
            onChange={(e) => change({ ...filters, search: e.target.value })}
          />
        </div>
        <button aria-expanded={show} className={s.secondary} onClick={() => setShow(!show)}>
          <SlidersHorizontal size={16} aria-hidden="true" /> Filtros {count || ""}
        </button>
      </div>
      {show && (
        <>
          <div className={s.grid}>
            {!fixedPerformance && (
              <Choices
                label="Desempenho"
                value={filters.performance}
                options={
                  new Map(["Inéditas", "Acertei", "Erros pendentes", "Já errei"].map((v) => [v, v]))
                }
                onChange={(v) => change({ ...filters, performance: v })}
              />
            )}
            {(Object.keys(labels) as (keyof typeof labels)[]).map((key) => {
              const options = new Map<string, string>();
              for (const row of key === "topic" || key === "moduleId" ? group : bank) {
                const value = row[key];
                if (value)
                  options.set(
                    value,
                    key === "moduleId"
                      ? row.subject + " · " + row.order + " · " + row.moduleTitle
                      : value,
                  );
              }
              return (
                options.size > 0 && (
                  <Choices
                    key={key}
                    label={labels[key]}
                    value={filters[key]}
                    options={options}
                    onChange={(v) => change({ ...filters, [key]: v })}
                  />
                )
              );
            })}
          </div>
          <p className={s.meta}>
            A dificuldade pessoal usa seus acertos. Abaixo de 50% é difícil, a partir de 80% é fácil. Sem
            assunto específico, usamos o título do módulo.
          </p>
        </>
      )}
    </div>
  );
}

function Questions({ params }: { params: URLSearchParams }) {
  const { settings, catalog, attempts, dueReviews } = useApp();
  const [book, setBook, ready] = useDeviceState<Notebook>("practice", initial);
  const [plan, , examReady] = useDeviceState<ExamPlan | null>("exam", null);
  const minutes = [5, 10].find((n) => String(n) === params.get("min"));
  const [section, setSection] = useState<(typeof sections)[number]>(minutes ? "Simulados" : "Banco");
  const [mode, setMode] = useState<(typeof modes)[number]>(minutes ? "Personalizado" : "Rápido");
  const [filters, setFilters] = useState<Filters>({ subjectId: params.get("materia") ?? "" });
  const [reasonFilter, setReasonFilter] = useState("");
  const [recentOnly, setRecentOnly] = useState(false);
  const [duration, setDuration] = useState(String(minutes ?? 20));
  const [size, setSize] = useState(String(minutes ? (minutes / 5) * 3 : 10));
  const [limit, setLimit] = useState(10);
  const [result, setResult] = useState<Run | null>(null);
  const track = catalog.tracks.find((t) => t.id === settings.activeTrackId) ?? catalog.tracks[0];
  const exam = plan?.trackId === track.id ? plan : null;
  const bank = useMemo(
    () =>
      buildBank(
        catalog.modules.filter((m) => m.trackId === track.id),
        track.subjects,
        attempts,
      ),
    [catalog.modules, track, attempts],
  );

  if (!ready || !examReady) return <p role="status">Carregando questões…</p>;
  const { active, favorites, reasons, history } = book;
  const star = (id: string) => setBook((prev) => ({ ...prev, favorites: toggle(prev.favorites, id) }));
  const reason = (id: string, value: string) =>
    setBook((prev) => ({ ...prev, reasons: { ...prev.reasons, [id]: value } }));
  const update = (run: Run) =>
    setBook((prev) => {
      if (!active) return prev.active ? prev : { ...prev, active: run };
      const latest = prev.active;
      if (!latest || latest.id !== run.id || latest.end) return prev;
      const id = active.items[active.index].id;
      const answers = { ...latest.answers };
      if (run.answers[id] !== active.answers[id]) {
        if (run.answers[id] == null) delete answers[id];
        else answers[id] = run.answers[id];
      }
      const flagged =
        run.flagged.includes(id) === active.flagged.includes(id)
          ? latest.flagged
          : [...latest.flagged.filter((x) => x !== id), ...run.flagged.filter((x) => x === id)];
      return { ...prev, active: { ...latest, answers, flagged, index: run.index, end: run.end } };
    }, Boolean(run.end));
  async function complete(run: Run) {
    const saved = await setBook(
      (prev) =>
        prev.active?.id !== run.id
          ? prev
          : {
              ...prev,
              active: null,
              history: [run, ...prev.history.filter((r) => r.id !== run.id)].slice(0, 20),
            },
      true,
    );
    if (!saved) throw Error("Falha ao salvar o resultado.");
    setResult(run);
  }

  function start(rows: Item[], name: string, time: number, plan?: ExamPlan | null) {
    if (!rows.length || active) return;
    const start = Date.now();
    // Congela apenas o enunciado e a configuração. Tentativas continuam no armazenamento do perfil.
    const items = rows.map((q) => {
      const copy: Item & Partial<Pick<BankRow, "history">> = { ...q };
      delete copy.history;
      return copy;
    });
    setResult(null);
    update({
      id: globalThis.crypto?.randomUUID?.() ?? `treino-${start}-${Math.random().toString(36).slice(2)}`,
      items,
      name,
      start,
      deadline: start + time * 60_000,
      answers: {},
      flagged: [],
      index: 0,
      rules: plan?.subjects,
      minimum: plan?.minimum,
    });
  }

  if (active)
    return (
      <AppShell focusMode>
        <div className={s.root}>
          <Quiz
            key={active.id}
            run={active}
            update={update}
            complete={complete}
            star={star}
            favorite={favorites.includes(active.items[active.index].id)}
          />
        </div>
      </AppShell>
    );

  const isMock = section === "Simulados";
  const errors = section === "Caderno de erros";
  const weekStart = new Date();
  weekStart.setHours(0, 0, 0, 0);
  weekStart.setDate(weekStart.getDate() - 6);
  const lastError = (row: BankRow) =>
    row.history.find(
      (a) =>
        !a.isCorrect &&
        (!recentOnly || new Date(a.answeredAt) >= weekStart) &&
        (!reasonFilter || reasons[a.id] === reasonFilter),
    );
  const official = isMock && mode === "Modo prova";
  const fixedPerformance = isMock && (mode === "Erros pendentes" || mode === "Inéditas");
  const available = filterBank(
    bank,
    fixedPerformance ? { ...filters, performance: mode } : filters,
  ).filter((row) => {
    if (section === "Favoritas") return favorites.includes(row.id);
    if (errors) return Boolean(lastError(row));
    return true;
  });
  if (errors)
    available.sort(
      (a, b) => Date.parse(lastError(b)!.answeredAt) - Date.parse(lastError(a)!.answeredAt),
    );
  const requested = official ? (exam?.subjects.reduce((sum, r) => sum + r.count, 0) ?? 0) : Number(size);
  const count = official ? requested : Math.min(requested, available.length);
  const time = official ? (exam?.minutes ?? 0) : Number(duration);
  const quota = exam?.subjects
    .filter((rule) => rule.count > 0)
    .map((rule) => ({
      ...rule,
      name: track.subjects.find((s) => s.id === rule.subjectId)?.name ?? rule.subjectId,
      available: bank.filter((q) => q.subjectId === rule.subjectId).length,
    }));
  const valid =
    Number.isInteger(time) &&
    time > 0 &&
    time <= 1440 &&
    count > 0 &&
    Number.isInteger(requested) &&
    (!official || (exam && validRules(exam.subjects) && !quota?.some((r) => r.count > r.available))) &&
    (mode !== "Por matéria" || !!filters.subjectId);
  function change(next: Filters) {
    setFilters(next);
    setLimit(10);
  }
  function clear() {
    change({});
    setReasonFilter("");
    setRecentOnly(false);
  }
  function configure() {
    setSection("Simulados");
    setMode("Personalizado");
    setSize(String(Math.min(10, available.length)));
    setDuration("20");
  }

  return (
    <AppShell goalLabel={formatGoalDuration(settings.dailyGoalMinutes)} dueCount={dueReviews.length}>
      <div className={s.root}>
        {result ? (
          <Results
            run={result}
            back={() => {
              setResult(null);
              setSection("Banco");
            }}
            reasons={reasons}
            reason={reason}
            retry={(items) => start(items, "Retentativa", Math.max(5, items.length * 2))}
          />
        ) : (
          <section className={s.stack}>
            <header className={s.row}>
              <h1>Questões</h1>
              <Link href="/revisao">Revisão ({dueReviews.length})</Link>
            </header>
            <nav className={s.tabs} aria-label="Questões">
              {sections.map((name) => (
                <button
                  key={name}
                  aria-label={name}
                  aria-current={section === name ? "page" : undefined}
                  onClick={() => {
                    setSection(name);
                    setLimit(10);
                    setReasonFilter("");
                    setRecentOnly(false);
                    if (name !== section) setFilters({ subjectId: filters.subjectId });
                  }}
                >
                  {name === "Caderno de erros" ? (
                    <>
                      <span className={s.longLabel}>Caderno de erros</span>
                      <span className={s.shortLabel}>Erros</span>
                    </>
                  ) : (
                    name
                  )}
                </button>
              ))}
            </nav>
            {section === "Histórico" ? (
              <>
                <h2>Últimas provas e treinos</h2>
                <p className={s.meta}>Até 20 resultados neste aparelho.</p>
                {!history.length && <p>Conclua uma questão ou um simulado para ver o gabarito aqui.</p>}
                {history.map((run) => {
                  const score = grade(run.items, run.answers, run.rules, run.minimum);
                  return (
                    <button className={s.line} key={run.id} onClick={() => setResult(run)}>
                      <span>
                        {run.name}
                        <small>{when(run.end!)}</small>
                      </span>
                      <span>
                        {score.correct}/{run.items.length} · {pct(score.percent)}
                      </span>
                    </button>
                  );
                })}
              </>
            ) : (
              <>
                {isMock && (
                  <label>
                    Tipo de simulado
                    <select
                      value={mode}
                      onChange={(e) => {
                        setMode(e.target.value as typeof mode);
                        setFilters({ subjectId: filters.subjectId });
                        setSize("10");
                        setDuration("20");
                      }}
                    >
                      {modes.map((m) => (
                        <option key={m}>{m}</option>
                      ))}
                    </select>
                  </label>
                )}
                {!official && (
                  <Selector
                    fixedPerformance={fixedPerformance}
                    bank={bank}
                    filters={filters}
                    change={change}
                  />
                )}
                {errors && (
                  <>
                    <p className={s.meta}>
                      Inclui erros já corrigidos. Filtre por “Erros pendentes” para ver só os que ainda
                      precisa acertar.
                    </p>
                    <label className={s.inline}>
                      <input
                        type="checkbox"
                        checked={recentOnly}
                        onChange={(e) => setRecentOnly(e.target.checked)}
                      />
                      Somente erros dos últimos 7 dias
                    </label>
                    <Choices
                      label="Filtrar por motivo"
                      value={reasonFilter}
                      options={
                        new Map(
                          Object.values(reasons)
                            .filter(Boolean)
                            .map((v) => [v, v]),
                        )
                      }
                      onChange={setReasonFilter}
                    />
                  </>
                )}
                {!official && (
                  <div className={s.row}>
                    <span role="status">
                      {available.length} {available.length === 1 ? "questão" : "questões"}
                    </span>
                    {(Object.values(filters).some(Boolean) || reasonFilter || recentOnly) && (
                      <button className={s.text} onClick={clear}>
                        Limpar filtros
                      </button>
                    )}
                    {!isMock && available.length > 0 && (
                      <button
                        className={s.primary}
                        onClick={() => {
                          if (section === "Favoritas" || errors)
                            start(draw(available, 10, false), section, 20);
                          else configure();
                        }}
                      >
                        {section === "Banco" ? "Montar simulado" : "Treinar até 10"}
                      </button>
                    )}
                  </div>
                )}
                {!official && !available.length && (
                  <p>
                    {!bank.length
                      ? "A trilha ativa ainda não tem questões."
                      : errors
                        ? "Nenhum erro encontrado."
                        : section === "Favoritas"
                          ? "Use a estrela para guardar questões aqui."
                          : "Nenhuma questão disponível. Altere a seleção."}
                  </p>
                )}
                {isMock ? (
                  <div className={s.stack}>
                    {official ? (
                      !exam ? (
                        <p>
                          <Link href="/estudar?aba=edital">Configure seu edital</Link> para definir
                          duração, pesos e mínimos da prova.
                        </p>
                      ) : (
                        <>
                          <h2>{exam.name}</h2>
                          <p>
                            {time} min · {count} questões · mínimo geral de {exam.minimum}%
                          </p>
                          {quota?.map((r) => (
                            <div key={r.subjectId} className={s.line}>
                              <span>
                                {r.name}
                                <small>
                                  Peso {r.weight} · mínimo {r.minimum}%
                                </small>
                              </span>
                              <span>
                                {r.count} questões
                                {r.available < r.count && (
                                  <small>Somente {r.available} disponíveis</small>
                                )}
                              </span>
                            </div>
                          ))}
                          {!valid && (
                            <p>
                              Confira as quantidades e a duração em{" "}
                              <Link href="/estudar?aba=edital">Estudar</Link>. A prova usa questões
                              distintas da trilha ativa.
                            </p>
                          )}
                        </>
                      )
                    ) : (
                      <>
                        {mode === "Adaptativo" && (
                          <p>Primeiro os erros pendentes, depois as inéditas e as menos praticadas.</p>
                        )}
                        {mode === "Por matéria" && !filters.subjectId && (
                          <p>Escolha uma disciplina para começar.</p>
                        )}
                        <div className={s.grid}>
                          <label>
                            Quantidade
                            {mode === "Rápido" ? (
                              <select
                                value={size}
                                onChange={(e) => {
                                  setSize(e.target.value);
                                  setDuration(String(Number(e.target.value) * 2));
                                }}
                              >
                                {[10, 20, 30].map((n) => (
                                  <option key={n} value={n}>
                                    {n} questões
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <input
                                type="number"
                                min="1"
                                value={size}
                                onChange={(e) => setSize(e.target.value)}
                              />
                            )}
                          </label>
                          <label>
                            Duração em minutos
                            <input
                              type="number"
                              min="1"
                              max="1440"
                              value={duration}
                              onChange={(e) => setDuration(e.target.value)}
                            />
                          </label>
                        </div>
                        {requested > available.length && (
                          <p>O treino usará as {available.length} disponíveis, sem repetir questões.</p>
                        )}
                        {(!Number.isInteger(time) ||
                          time < 1 ||
                          time > 1440 ||
                          !Number.isInteger(requested) ||
                          requested < 1) && (
                          <p>Use números inteiros positivos e duração de até 1.440 minutos.</p>
                        )}
                      </>
                    )}
                    <p className={s.meta}>
                      O relógio continua ao sair da página. O gabarito aparece após a entrega. A
                      estrutura do edital não indica a origem das questões.
                    </p>
                    <button
                      className={s.primary}
                      disabled={!valid}
                      onClick={() => {
                        const selectedPlan = official ? exam : null;
                        start(
                          draw(
                            official ? bank : available,
                            count,
                            mode === "Adaptativo",
                            selectedPlan?.subjects,
                          ),
                          selectedPlan?.name || mode,
                          time,
                          selectedPlan,
                        );
                      }}
                    >
                      Iniciar simulado
                      {valid ? " · " + count + (count === 1 ? " questão" : " questões") : ""}
                    </button>
                  </div>
                ) : (
                  <>
                    {available.slice(0, limit).map((row) => (
                      <article className={s.entry} key={row.id}>
                        <div className={s.row}>
                          <b>{row.subject}</b>
                          <Favorite active={favorites.includes(row.id)} onToggle={() => star(row.id)} />
                        </div>
                        <small>
                          {[row.topic, row.origin, row.exam, row.board, row.year]
                            .filter(Boolean)
                            .join(" · ")}
                        </small>
                        <p>{row.statement}</p>
                        <div className={s.row}>
                          <span className={s.meta}>
                            {row.history.length === 0
                              ? "Inédita"
                              : row.performance + " · " + row.difficulty}
                          </span>
                          <button className={s.secondary} onClick={() => start([row], row.subject, 5)}>
                            {row.history.length ? "Refazer" : "Resolver"}
                          </button>
                        </div>
                        {row.history.length > 0 && (
                          <details open={errors} className={s.detail}>
                            <summary>Histórico de tentativas ({row.history.length})</summary>
                            {row.history.map((a) => (
                              <div key={a.id} className={s.line}>
                                <span>
                                  {a.isCorrect ? "Acerto" : "Erro"} · {when(a.answeredAt)}
                                  <small>{row.options[a.selectedOption]}</small>
                                </span>
                                {!a.isCorrect && (
                                  <Reason value={reasons[a.id]} change={(v) => reason(a.id, v)} />
                                )}
                              </div>
                            ))}
                          </details>
                        )}
                      </article>
                    ))}
                    {available.length > limit && (
                      <button className={s.secondary} onClick={() => setLimit(limit + 10)}>
                        Ver mais questões
                      </button>
                    )}
                  </>
                )}
              </>
            )}
          </section>
        )}
      </div>
    </AppShell>
  );
}

function ReadyQuestions() {
  const { ready, scopeKey } = useApp();
  const params = useSearchParams();
  return ready ? (
    <Questions key={scopeKey + ":" + params.toString()} params={params} />
  ) : (
    <p role="status">Carregando…</p>
  );
}

export default function QuestionsPage() {
  return (
    <Suspense fallback={<p>Carregando…</p>}>
      <ReadyQuestions />
    </Suspense>
  );
}
