"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useDeviceState } from "@/storage/use-device-state";
import Link from "next/link";
import { ScanLine, ArrowUp, BookOpen } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import type { StudyMaterial } from "@/domain/planner";
import type { Module, Track } from "@/domain/types";
import { moduleMistakes, type Turn } from "@/domain/tutor";
import { Dictation, Reader } from "./Voice";
import { Essay, Week } from "./Reviews";
import { useTutor } from "./use-tutor";
import s from "./professor.module.css";

const modes = { conversa: "Conversa", redacao: "Redação", audio: "Áudio", semana: "Semana" };
const shortcuts = {
  Simplificar: "Explique em termos mais simples, com uma analogia.",
  Aprofundar: "Aprofunde o raciocínio e mostre uma pegadinha de prova.",
  "Criar exercício": "Crie um exercício inédito com alternativas. Aguarde minha resposta antes de mostrar o gabarito.",
};

export function Professor({ materials, params }: {
  materials: StudyMaterial[]; params: Pick<URLSearchParams, "get">;
}) {
  const { settings, catalog } = useApp();
  const track = catalog.tracks.find(t => t.id === settings.activeTrackId) ?? catalog.tracks[0];
  const modules = catalog.modules.filter(m => m.trackId === track.id);
  const requested = params.get("modo") ?? "";
  const [mode, setMode] = useState(Object.hasOwn(modes, requested) ? requested : "conversa");
  const initial = params.get("material") ? "doc-" + params.get("material")
    : params.get("modulo") ? "mod-" + params.get("modulo")
    : modules.length ? "mod-" + modules[0].id : "";
  const [source, setSource] = useState(initial);
  const [page, setPage] = useState(1);
  const mod = modules.find(m => source === "mod-" + m.id);
  const doc = materials.find(m => source === "doc-" + m.id);
  const text = doc?.pages[page - 1] ?? "";
  const title = doc ? doc.title + " · p. " + page : mod?.title;
  const content = mod ? mod.theoryCards.map(t => [t.title, t.body, t.examTrap].join("\n")).join("\n\n") : text;
  const sourceKey = source + "/" + page;
  const audio = mode === "audio";
  const conversation = mode === "conversa";

  return <div className={s.root}>
    <header className={s.header}>
      <h1>Professor</h1>
      <Link href="/scanner"><ScanLine aria-hidden size={19} />Scanner de questões</Link>
    </header>
    <div className={s.nav} role="group" aria-label="Ferramentas do professor">
      {Object.entries(modes).map(([key, label]) =>
        <button key={key} aria-pressed={key === mode} onClick={() => setMode(key)}>{label}</button>)}
    </div>
    <div hidden={!audio && !conversation}>
      <div className={s.columns}>
        <aside className={s.stack}>
          <label>Material de estudo
            <select value={doc || mod ? source : ""} onChange={e => { setSource(e.target.value); setPage(1); }}>
              <option value="">Sem material</option>
              {materials.length > 0 && <optgroup label="Minha biblioteca">
                {materials.map(d => <option key={d.id} value={"doc-" + d.id}>{d.title}</option>)}
              </optgroup>}
              <optgroup label={track.name}>
                {modules.map(m => <option key={m.id} value={"mod-" + m.id}>{m.title}</option>)}
              </optgroup>
            </select>
          </label>
          {source && !mod && !doc && <p role="status">Material indisponível neste perfil ou nesta trilha.</p>}
          {doc && doc.pages.length > 0 && <label>Página
            <select value={page} onChange={e => setPage(Number(e.target.value))}>
              {doc.pages.map((_, i) => <option key={i} value={i + 1}>{i + 1} de {doc.pages.length}</option>)}
            </select>
          </label>}
          {doc && !text.trim() && <p>Sem texto nesta página. Adicione um trecho em Estudar.</p>}
          {mod && <p>{mod.source === "ai_generated" ? "Aula gerada por IA. Confira na fonte." : mod.source === "curated" ? "Conteúdo da trilha" : "Aula pessoal"}</p>}
          {content && <details key={sourceKey}>
            <summary>{mod ? "Ler aula" : "Ler página"}</summary>
            {mod ? <Theory lesson={mod} /> : <p className={s.prose}>{text}</p>}
          </details>}
          <Link href="/estudar?aba=biblioteca"><BookOpen aria-hidden size={17}/>Abrir biblioteca</Link>
        </aside>
        <div>
          {audio && (content.trim() ? <div className={s.stack}>
            <h2>{title}</h2>
            <Reader key={sourceKey} text={["Revisão de hoje. " + title, content,
              ...(mod?.flashcards.map(f => "Tente responder. " + f.front + " … Resposta. " + f.back) ?? []),
              "Para encerrar, resuma o que aprendeu com suas palavras."].join("\n\n")} />
          </div> : <p>Selecione uma aula ou página com texto para ouvir.</p>)}
          <div hidden={!conversation}>
            <Conversation key={sourceKey} {...{ mod, doc, page, track, title, content }} visible={conversation} />
          </div>
        </div>
      </div>
    </div>
    <div hidden={mode !== "redacao"}><Essay /></div>
    <div hidden={mode !== "semana"}><Week /></div>
  </div>;
}

function Conversation({ mod, doc, page, track, title, content, visible }: {
  mod?: Module; doc?: StudyMaterial; page: number; track: Track; title?: string; content: string; visible: boolean;
}) {
  const { attempts, catalog } = useApp();
  const [subjectId, setSubject] = useState(track.subjects[0].id);
  const subject = track.subjects.find(item => item.id === subjectId) ?? track.subjects[0];
  const [message, setMessage] = useState("");
  const [threads, setThreads, historyReady] = useDeviceState<Record<string, Turn[]>>("threads",{});
  const key = track.id+"/"+(doc?"doc-"+doc.id:mod?"mod-"+mod.id:"free")+"/"+page;
  const history = useMemo(()=>threads[key] ?? [],[threads,key]);
  const [lesson, setLesson] = useState<Module>();
  const thread = useRef<HTMLElement>(null);
  useEffect(() => {
    const log = thread.current;
    const latest = log?.querySelector("article:last-of-type");
    if (log && latest && visible) {
      log.scrollTop += latest.getBoundingClientRect().top - log.getBoundingClientRect().top;
    }
  }, [history, visible]);
  const { ask, status, disabled, pending } = useTutor();
  const errors = useMemo(() => mod ? moduleMistakes(attempts, mod) : [], [attempts, mod]);
  const excerpt = content.slice(0, 12000);
  const context = title && excerpt.trim() ? title + "\n" + excerpt : "";
  async function send(question: string, includeErrors = false) {
    const details = includeErrors ? "\nErros recentes: " + JSON.stringify(errors) : "";
    const result = await ask({ mode: "chat", message: question, history: history.slice(-4),
      context: (context + details).slice(0, 16000) || undefined });
    if (result && "answer" in result) {
      setThreads(prev => ({...prev, [key]:[...(prev[key]??[]), { question, answer: result.answer }].slice(-30)}));
      if (question === message) setMessage("");
    }
  }
  async function generate() {
    if (!doc) return;
    const order = Math.max(0, ...catalog.modules.filter(m => m.trackId === track.id && m.subjectId === subject.id).map(m => m.order)) + 1;
    const result = await ask({ mode: "lesson", title: doc.title, page, text: excerpt,
      subjectId: subject.id, subjectName: subject.name, trackId: track.id, order });
    if (result && "lesson" in result) setLesson(result.lesson);
  }
  return <div className={s.stack}>
    <h2>{title || "Qual é a sua dúvida?"}</h2>
    {content.length > excerpt.length && <p>O Professor usará os primeiros 12.000 caracteres.</p>}
    {history.length > 0 && <section ref={thread} tabIndex={0} className={s.thread} aria-label="Conversa" aria-live="polite">
      {history.map((turn, i) => <article key={i}>
        <strong>{turn.question}</strong>
        <p className={s.prose}>{turn.answer}</p>
      </article>)}
      <button onClick={() => setThreads(prev=>({...prev,[key]:[]}))} disabled={pending}>Limpar conversa</button>
    </section>}
    <form className={s.stack} onSubmit={e => { e.preventDefault(); void send(message); }}>
      <label>Sua pergunta
        <textarea rows={3} value={message} maxLength={2000} required disabled={pending}
          placeholder="Em que situação eu uso essa regra?" onChange={e => setMessage(e.target.value)} />
      </label>
      <div className={s.actions}>
        <button className={s.primary} type="submit" disabled={disabled || !historyReady || !message.trim()}>Enviar <ArrowUp aria-hidden size={16}/></button>
        {visible && !pending && <Dictation onText={t => setMessage(m => (m + " " + t).trim().slice(0, 2000))} />}
      </div>
    </form>
    {(context || history.length > 0) && <div className={s.actions}>
      {Object.entries(shortcuts).map(([label, prompt]) =>
        <button disabled={disabled || !historyReady} key={label} onClick={() => send(prompt)}>{label}</button>)}
      {errors.length > 0 && <button disabled={disabled || !historyReady} onClick={() => send("Explique meus erros recentes nesta aula.", true)}>Explicar meus erros ({errors.length})</button>}
    </div>}
    <p role="status">{status || "Ao enviar, o OpenRouter e o modelo de IA recebem a pergunta, o material selecionado e até quatro trocas anteriores. Confira as respostas. As últimas 30 trocas ficam neste navegador, separadas por aula ou página."}</p>
    {doc && <section className={s.section}>
      <h3>Aula a partir desta página</h3>
      <p>Gere teoria, questões e cartões com IA. Revise antes de incluir em {track.name}.</p>
      {lesson ? <Preview lesson={lesson} discard={() => setLesson(undefined)} /> : <>
        <label>Matéria de destino
          <select value={subject.id} disabled={pending} onChange={e => setSubject(e.target.value)}>
            {track.subjects.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
          </select>
        </label>
        {excerpt.trim().length < 80 && <p>A página precisa de pelo menos 80 caracteres de texto.</p>}
        <button disabled={disabled || excerpt.trim().length < 80} onClick={generate}>Gerar aula</button>
      </>}
    </section>}
  </div>;
}

function Theory({ lesson }: { lesson: Module }) {
  return lesson.theoryCards.map(t => <article key={t.id}>
    <h3>{t.title}</h3>
    <p className={s.prose}>{t.body}</p>
    <p>{t.examTrap}</p>
  </article>);
}

function Preview({ lesson, discard }: { lesson: Module; discard: () => void }) {
  const { saveCustomModule, scopeEpoch, isScopeActive, supabaseConfigured, user } = useApp();
  const [state, setState] = useState("draft");
  async function save() {
    if (!isScopeActive(scopeEpoch)) return;
    setState("saving");
    try {
      await saveCustomModule(lesson);
      if (isScopeActive(scopeEpoch)) setState("saved");
    } catch { setState("error"); }
  }
  if (state === "saved") return <p role="status">Aula salva. <Link href="/trilhas">Ver trilhas</Link></p>;
  return <div className={s.stack}>
    <h3>{lesson.title}</h3>
    <Theory lesson={lesson}/>
    <h3>Questões autorais de IA</h3>
    {lesson.questions.map(q => <article key={q.id}>
      <strong>{q.statement}</strong>
      <ol>{q.options.map((o, i) => <li key={i}>{o}</li>)}</ol>
      <p>Gabarito {String.fromCharCode(65 + q.correctIndex)} · {q.explanation}</p>
    </article>)}
    <h3>Cartões</h3>
    {lesson.flashcards.map(f => <article key={f.id}><strong>{f.front}</strong><p>{f.back}</p></article>)}
    <p>Confira as sugestões da IA com a página original. {supabaseConfigured && user && "A aula salva será sincronizada com sua conta."}</p>
    <div className={s.actions}>
      <button className={s.primary} disabled={state === "saving"} onClick={save}>Salvar na trilha</button>
      <button disabled={state === "saving"} onClick={discard}>Descartar</button>
    </div>
    {state === "error" && <p role="alert">Falha ao salvar. Tente de novo.</p>}
  </div>;
}
