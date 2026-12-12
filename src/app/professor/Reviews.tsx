import { useMemo, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { summarizeWeek, type EssayReview } from "@/domain/tutor";
import { useTutor } from "./use-tutor";
import s from "./professor.module.css";

export function Essay() {
  const [review, setReview] = useState<EssayReview>();
  const [text, setText] = useState("");
  const [topic, setTopic] = useState("");
  const [criteria, setCriteria] = useState("Adequação ao tema\nArgumentação\nCoesão e coerência\nNorma-padrão");
  const { ask, status, disabled, pending } = useTutor();
  const lines = criteria.split("\n").map(line => line.trim()).filter(Boolean);
  const valid = lines.length > 0 && lines.length <= 10 && lines.every(line => line.length <= 250);
  async function submit() {
    setReview(undefined);
    const result = await ask({ mode: "essay", topic, text, criteria: lines });
    if (result && "rubric" in result) setReview(result);
  }
  return <form onSubmit={e => { e.preventDefault(); void submit(); }} onChange={() => setReview(undefined)}>
    <div className={s.columns}>
      <aside className={s.stack}>
        <label>Tema da proposta
          <input required maxLength={400} disabled={pending} value={topic} placeholder="Ex. Inclusão financeira" onChange={e => setTopic(e.target.value)} />
        </label>
        <label>Critérios de avaliação
          <textarea required disabled={pending} rows={5} maxLength={2510} value={criteria} onChange={e => setCriteria(e.target.value)} />
        </label>
        <p>Adapte ao seu edital. Use até 10 critérios, um por linha, com até 250 caracteres cada.</p>
        {!valid && <p role="alert">Revise a quantidade ou o tamanho dos critérios.</p>}
      </aside>
      <div className={s.stack}>
        <label>Sua redação
          <textarea rows={11} required minLength={40} maxLength={10000} disabled={pending} value={text} onChange={e => setText(e.target.value)} />
        </label>
        <p>{text.trim().length} de 10.000 caracteres · mínimo de 40. O texto fica nesta tela até você sair.</p>
        <button className={s.primary} type="submit" disabled={disabled || !topic.trim() || !valid || text.trim().length < 40}>Corrigir com IA</button>
        <p role="status">{status || "O OpenRouter e o modelo de IA receberão o tema, a redação e os critérios. As notas de 0 a 10 são estimativas."}</p>
        {review && <section className={s.section}>
          <h2>Correção sugerida</h2>
          {review.rubric.map((r, i) => <article key={i}>
            <h3>{r.criterion} · {r.score}/10</h3>
            <p className={s.prose}>{r.comment}</p>
          </article>)}
          <h3>O que melhorar</h3>
          <p className={s.prose}>{review.feedback}</p>
          <h3>Reescrita sugerida</h3>
          <p className={s.prose}>{review.rewrite}</p>
        </section>}
      </div>
    </div>
  </form>;
}

export function Week() {
  const { attempts, timeSlices, catalog } = useApp();
  const stats = useMemo(() => summarizeWeek(attempts, timeSlices, catalog.modules), [attempts, timeSlices, catalog.modules]);
  const { ask, status, disabled } = useTutor();
  const [advice, setAdvice] = useState("");
  const context = JSON.stringify(stats);
  async function analyze() {
    const result = await ask({
      mode: "chat", history: [], context: context.length <= 16000 ? context
        : JSON.stringify({ ...stats, topics: [], note: "Detalhamento por módulo omitido." }),
      message: "Avalie os últimos sete dias de estudo. Considere tempo líquido em segundos, tentativas e acertos. Aponte um avanço observável, uma dificuldade e um plano para amanhã. Reconheça limitações da amostra.",
    });
    if (result && "answer" in result) setAdvice(result.answer);
  }
  return <div className={s.columns}>
    <aside className={s.stack}>
      <h2>Últimos 7 dias</h2>
      <p>{stats.from.split("-").reverse().join("/")} a {stats.through.split("-").reverse().join("/")}</p>
      <strong>{Math.floor(stats.seconds / 60)} min {stats.seconds % 60} s de estudo</strong>
      <p>{stats.correct} acertos em {stats.attempts} tentativas em todas as trilhas.</p>
    </aside>
    <section className={s.stack}>
      <h3>Desempenho por aula</h3>
      {stats.topics.length === 0 && <p>Resolva questões para ver os acertos por aula.</p>}
      {stats.topics.map((t, i) => <div className={s.row} key={i}>
        <span>{t.title}</span><strong>{t.correct}/{t.attempts}</strong>
      </div>)}
      <button className={s.primary} onClick={analyze} disabled={disabled || (!stats.attempts && !stats.seconds)}>Analisar semana com IA</button>
      <p role="status">{status || (context.length <= 16000 ? "O OpenRouter e o modelo de IA recebem os totais e os resultados por aula." : "O OpenRouter e o modelo de IA recebem apenas os totais da semana.")}</p>
      {advice && <article><h3>Sugestões da IA</h3><p className={s.prose}>{advice}</p></article>}
    </section>
  </div>;
}
