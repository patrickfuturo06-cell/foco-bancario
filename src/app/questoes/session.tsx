import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Flag, Star } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { ProgressBar } from "@/components/ui/primitives";
import type { ExamPlan } from "@/domain/planner";
import { optionOrder } from "@/domain/option-order";
import { grade, remaining, toAttempts, type Item } from "@/domain/practice";
import s from "./practice.module.css";

export type Run = {
  id: string;
  name: string;
  items: Item[];
  answers: Record<string, number>;
  flagged: string[];
  index: number;
  start: number;
  deadline: number;
  end?: number;
  rules?: ExamPlan["subjects"];
  minimum?: number;
};

export function toggle(values: string[], id: string) {
  return values.includes(id) ? values.filter((x) => x !== id) : [...values, id];
}

export function Favorite({ active, onToggle }: { active: boolean; onToggle: () => void }) {
  return (
    <button
      className={s.star}
      aria-pressed={active}
      onClick={onToggle}
      aria-label={active ? "Remover dos favoritos" : "Favoritar"}
    >
      <Star size={19} fill={active ? "currentColor" : "none"} aria-hidden="true" />
    </button>
  );
}

export function Reason({ value, change }: { value?: string; change: (value: string) => void }) {
  return (
    <label>
      Motivo do erro
      <select value={value ?? ""} onChange={(e) => change(e.target.value)}>
        <option value="">Classificar erro</option>
        {["Distração", "Interpretação", "Confusão entre conceitos", "Conteúdo", "Cálculo", "Falta de tempo", "Chute"].map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
}

export function clock(seconds: number) {
  return [Math.floor(seconds / 60), seconds % 60].map((n) => String(n).padStart(2, "0")).join(":");
}

export const when = (date: number | string) =>
  new Date(date).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
export const pct = (value: number) => value.toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + "%";

function useClock(run: Run, expire: () => void) {
  const { flushActiveSeconds } = useApp();
  const { deadline, end } = run;
  const [left, setLeft] = useState(() => remaining(deadline, Date.now()));
  const expireLatest = useEffectEvent(expire);
  useEffect(() => {
    if (end) return;
    let start = document.hidden ? null : Date.now();
    const flush = () => {
      if (start === null) return;
      const now = Math.min(deadline, Date.now());
      const seconds = Math.floor((now - start) / 1000);
      if (seconds > 0) {
        const from = start;
        start += seconds * 1000;
        void flushActiveSeconds(
          "review",
          null,
          new Date(from).toISOString(),
          new Date(start).toISOString(),
          seconds,
        );
      }
    };
    const tick = () => {
      const now = Date.now();
      const seconds = remaining(deadline, now);
      setLeft(seconds);
      if (!seconds) expireLatest();
      if (start !== null && now - start >= 15000) flush();
    };
    const visible = () => {
      flush();
      start = document.hidden ? null : Date.now();
      tick();
    };
    const timer = window.setInterval(tick, 500);
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("pagehide", flush);
    tick();
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [deadline, end, flushActiveSeconds]);
  return left;
}

export function Quiz({
  run,
  update,
  complete,
  star,
  favorite,
}: {
  run: Run;
  update: (r: Run) => void;
  complete: (r: Run) => void;
  star: (id: string) => void;
  favorite: boolean;
}) {
  const { recordAttempt, scopeEpoch, isScopeActive } = useApp();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState(false);
  const lock = useRef(false);
  const { items, index, answers, flagged } = run;
  const q = items[index];
  const blank = items.length - Object.keys(answers).length;
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus();
  }, [index]);

  function finish() {
    if (!run.end && !lock.current) update({ ...run, end: Math.min(Date.now(), run.deadline) });
  }
  const left = useClock(run, finish);
  // O fechamento fica salvo antes da primeira gravação para suportar recargas no meio do lote.
  useEffect(() => {
    const end = run.end;
    if (!end || error || lock.current) return;
    lock.current = true;
    async function save() {
      try {
        for (const attempt of toAttempts(run.id, items, answers, end!)) {
          if (!isScopeActive(scopeEpoch)) return;
          await recordAttempt(attempt);
        }
        if (isScopeActive(scopeEpoch)) await complete(run);
      } catch {
        lock.current = false;
        setError(true);
      }
    }
    void save();
  }, [error, run, recordAttempt, scopeEpoch, isScopeActive, complete, items, answers]);

  function edit(patch: Partial<Run>) {
    if (Date.now() >= run.deadline) return finish();
    setConfirm(false);
    update({ ...run, ...patch });
  }
  if (run.end)
    return error ? (
      <div role="alert">
        Não foi possível salvar a prova.{" "}
        <button onClick={() => setError(false)}>Tentar novamente</button>
      </div>
    ) : (
      <p role="status">Salvando respostas…</p>
    );

  return (
    <section className={s.stack}>
      <div className={s.row}>
        <h1 tabIndex={-1} ref={title} className={s.counter}>
          Questão {index + 1} de {items.length}
        </h1>
        <span role="timer" className={s.timer}>
          {clock(left)}
        </span>
      </div>
      <ProgressBar label="Respondidas" value={items.length - blank} max={items.length} />
      <div className={s.row}>
        <span className={s.meta}>
          {q.subject} · {q.origin}
        </span>
        <div className={s.inline}>
          <button
            className={s.text}
            aria-pressed={flagged.includes(q.id)}
            onClick={() => edit({ flagged: toggle(flagged, q.id) })}
          >
            <Flag size={16} aria-hidden="true" fill={flagged.includes(q.id) ? "currentColor" : "none"} />{" "}
            Marcar dúvida
          </button>
          <Favorite active={favorite} onToggle={() => star(q.id)} />
        </div>
      </div>
      <fieldset className={s.options} key={q.id}>
        <legend>{q.statement}</legend>
        {optionOrder(run.id, q.id).map((option, i) => (
          <label className={s.option} key={option}>
            <input
              type="radio"
              name="answer"
              checked={answers[q.id] === option}
              onChange={() => edit({ answers: { ...answers, [q.id]: option } })}
            />
            <span>{String.fromCharCode(65 + i)}</span> {q.options[option]}
          </label>
        ))}
      </fieldset>
      <div className={s.row}>
        <button className={s.text} disabled={index === 0} onClick={() => edit({ index: index - 1 })}>
          Anterior
        </button>
        {answers[q.id] != null && (
          <button
            className={s.text}
            onClick={() => {
              const next = { ...answers };
              delete next[q.id];
              edit({ answers: next });
            }}
          >
            Limpar resposta
          </button>
        )}
        {index < items.length - 1 && (
          <button className={s.primary} onClick={() => edit({ index: index + 1 })}>
            Próxima
          </button>
        )}
      </div>
      {items.length > 1 && (
        <nav aria-label="Navegar pelas questões" className={s.numbers}>
          {items.map((item, i) => (
            <button
              key={item.id}
              aria-current={index === i ? "step" : undefined}
              aria-label={[
                "Questão " + (i + 1),
                answers[item.id] != null ? "respondida" : "em branco",
                flagged.includes(item.id) ? "com dúvida" : "",
              ].join(" ")}
              data-done={answers[item.id] != null}
              onClick={() => edit({ index: i })}
            >
              {i + 1}
              {flagged.includes(item.id) && <Flag size={12} aria-hidden="true" />}
            </button>
          ))}
        </nav>
      )}
      <div className={s.row}>
        <span className={s.meta}>
          {blank} em branco · {flagged.length} com dúvida
        </span>
        {confirm ? (
          <div className={s.inline}>
            <button className={s.text} onClick={() => setConfirm(false)}>
              Continuar
            </button>
            <button className={s.primary} onClick={finish}>
              Confirmar entrega
            </button>
          </div>
        ) : (
          <button
            className={index === items.length - 1 ? s.primary : s.text}
            onClick={() => (items.length > 1 || blank ? setConfirm(true) : finish())}
          >
            Finalizar
          </button>
        )}
      </div>
      {confirm && (
        <p role="status">
          Ao entregar, as questões em branco valem zero e você não poderá mudar as respostas.
        </p>
      )}
      <p className={s.meta}>As respostas ficam neste aparelho. O relógio continua ao sair da página.</p>
    </section>
  );
}

export function Results({
  run,
  back,
  reason,
  reasons,
  retry,
}: {
  run: Run;
  back: () => void;
  reason: (id: string, value: string) => void;
  reasons: Record<string, string>;
  retry: (items: Item[]) => void;
}) {
  const score = grade(run.items, run.answers, run.rules, run.minimum);
  const mistakes = run.items.filter((q) => run.answers[q.id] !== q.correctIndex);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus();
  }, []);
  return (
    <section className={s.stack}>
      <div className={s.row}>
        <h1 ref={title} tabIndex={-1}>
          Resultado
        </h1>
        <button className={s.text} onClick={back}>
          Voltar ao banco
        </button>
      </div>
      <div>
        <h2>
          {run.name} · {pct(score.percent)}
        </h2>
        <p>
          {score.correct} de {run.items.length} acertos · {score.blank} em branco ·{" "}
          {clock(Math.floor((run.end! - run.start) / 1000))}
        </p>
        {run.end === run.deadline && (
          <p>Tempo esgotado. As respostas foram entregues automaticamente.</p>
        )}
        {run.rules && (
          <p>
            {score.points.toLocaleString("pt-BR")} de {score.possible.toLocaleString("pt-BR")} pontos.
            Mínimo geral de {run.minimum}%.{" "}
            <b>
              {score.passed ? "Atingiu todos os mínimos" : "Abaixo do mínimo geral ou por disciplina"}
            </b>
          </p>
        )}
      </div>
      {score.subjects.map((g) => (
        <div key={g.name} className={s.row}>
          <b>{g.name}</b>
          <span>
            {g.hits}/{g.total} · {pct(g.percent)}
          </span>
          {run.rules && (
            <span>
              Peso {g.weight} · mínimo {g.minimum}% · {g.passed ? "Atingido" : "Abaixo"}
            </span>
          )}
        </div>
      ))}
      <div>
        <h2>Por assunto</h2>
        {score.topics.map((g) => (
          <div key={g.key} className={s.line}>
            <span>
              {g.name}
              <small>{g.subject}</small>
            </span>
            <b>
              {g.hits}/{g.total}
            </b>
          </div>
        ))}
      </div>
      {mistakes.length > 0 && (
        <button className={s.primary} onClick={() => retry(mistakes)}>
          Refazer erros e questões em branco ({mistakes.length})
        </button>
      )}
      <h2>Gabarito comentado</h2>
      {run.items.map((q, i) => {
        const answer = run.answers[q.id];
        const hit = answer === q.correctIndex;
        const option = (index: number) =>
          String.fromCharCode(65 + optionOrder(run.id, q.id).indexOf(index)) + " · " + q.options[index];
        return (
          <details key={q.id} open={run.items.length === 1} className={s.detail}>
            <summary>
              {i + 1}. {q.topic} · {hit ? "Acerto" : answer == null ? "Em branco" : "Erro"}
              {run.flagged.includes(q.id) ? " · Dúvida" : ""}
            </summary>
            <p className={s.meta}>
              {[q.subject, q.origin, q.exam, q.board, q.year].filter(Boolean).join(" · ")}
            </p>
            <p>{q.statement}</p>
            {!hit && answer != null && <p>Sua resposta foi {option(answer)}</p>}
            <p>
              <b>Correta · {option(q.correctIndex)}</b>
            </p>
            <p>{q.explanation}</p>
            {!hit && answer != null && (
              <Reason
                value={reasons[run.id + ":" + q.id]}
                change={(v) => reason(run.id + ":" + q.id, v)}
              />
            )}
          </details>
        );
      })}
    </section>
  );
}
