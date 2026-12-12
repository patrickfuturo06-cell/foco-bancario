import { useState } from "react";
import Link from "next/link";
import { parseNotice, type ExamPlan, type StudyMaterial } from "@/domain/planner";
import type { Track } from "@/domain/types";
import { readPages } from "@/storage/read-pages";
import { SourceReader } from "./Library";
import s from "./Study.module.css";

export function blankExam(track: Track): ExamPlan {
  return {
    id: "",
    name: "",
    trackId: track.id,
    minutes: 60,
    minimum: 0,
    board: "",
    date: "",
    topics: [],
    subjects: track.subjects.map((subject) => ({
      subjectId: subject.id,
      weight: subject.weight,
      count: 5,
      minimum: 0,
    })),
  };
}

export function ExamEditor({
  exam,
  track,
  items,
  onSave,
}: {
  exam: ExamPlan | null;
  track: Track;
  items: StudyMaterial[];
  onSave: (exam: ExamPlan, source?: StudyMaterial) => void;
}) {
  const [draft, setDraft] = useState(exam ?? blankExam(track));
  const [source, setSource] = useState<StudyMaterial>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const doc = source ?? items.find((i) => i.id === draft.materialId);
  const patch = (partial: Partial<ExamPlan>) => setDraft((old) => ({ ...old, ...partial }));
  const defaults = blankExam(track);
  const enabled = new Set(draft.subjects.map((rule) => rule.subjectId));
  const subjects = track.subjects.filter((x) => enabled.has(x.id));
  function load(file: StudyMaterial) {
    const parsed = parseNotice(file.pages, track.subjects);
    setDraft({
      ...defaults,
      ...parsed,
      name: file.title,
      materialId: file.id,
      subjects: parsed.subjects.length ? parsed.subjects : defaults.subjects,
    });
    setNotice(
      parsed.subjects.length
        ? parsed.subjects.length + " matéria(s) reconhecida(s) na trilha. Confira cada regra e tópico."
        : "Nenhuma matéria identificada. Selecione manualmente as que aparecem no edital.",
    );
    setSource(items.some((item) => item.id === file.id) ? undefined : file);
    setError("");
  }

  return (
    <>
      <header className={s.stack}>
        <div className={s.row}>
          <h1>{draft.id ? "Editar edital" : "Novo edital"}</h1>
          {draft.id && (
            <button
              className={s.link}
              onClick={() => {
                setDraft(defaults);
                setSource(undefined);
                setNotice("");
                setError("");
              }}
            >
              Novo concurso
            </button>
          )}
        </div>
        <p>
          Use a trilha {track.name}. Se faltar uma disciplina,{" "}
          <Link className={s.link} href="/trilhas">
            crie uma trilha própria
          </Link>{" "}
          antes de configurar o edital.
        </p>
      </header>
      <section className={s.box + " " + s.stack}>
        <h2>Importar como novo concurso</h2>
        <p>
          A leitura local procura banca, data da prova, matérias, pesos e tópicos no texto. A importação
          substitui este rascunho e preserva os concursos salvos.
        </p>
        <label>
          Escolha um edital em PDF ou TXT
          <input
            type="file"
            accept=".pdf,.txt"
            disabled={busy}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              e.target.value = "";
              setBusy(true);
              setNotice("");
              setError("");
              try {
                load({
                  id: crypto.randomUUID(),
                  title: file.name.replace(/\.[^.]+$/, ""),
                  pages: await readPages(file),
                  url: "",
                  note: "",
                  createdAt: new Date().toISOString(),
                });
              } catch (err) {
                setError(err instanceof Error ? err.message : "Falha ao ler o edital.");
              } finally {
                setBusy(false);
              }
            }}
          />
        </label>
        {items.some((i) => i.pages.length > 0) && (
          <label>
            Ou use a biblioteca
            <select
              disabled={busy}
              value=""
              onChange={(e) => {
                const selected = items.find((i) => i.id === e.target.value);
                if (selected) load(selected);
              }}
            >
              <option value="">Escolher documento</option>
              {items
                .filter((i) => i.pages.length > 0)
                .map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.title}
                  </option>
                ))}
            </select>
          </label>
        )}
        {(busy || notice) && <p role="status">{busy ? "Lendo documento…" : notice}</p>}
        {error && (
          <p className={s.error} role="alert">
            {error}
          </p>
        )}
        {doc && (
          <details>
            <summary>Conferir documento original em texto</summary>
            <SourceReader key={doc.id} item={doc} />
          </details>
        )}
      </section>

      <form
        className={s.stack}
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.name.trim() || !subjects.length) return;
          onSave(
            {
              ...draft,
              id: draft.id || crypto.randomUUID(),
              name: draft.name.trim(),
              topics: draft.topics.filter((t) => enabled.has(t.subjectId) && t.label.trim()),
            },
            source,
          );
        }}
      >
        <label>
          Nome do concurso
          <input
            required
            maxLength={180}
            value={draft.name}
            onChange={(e) => patch({ name: e.target.value })}
          />
        </label>
        <div className={s.grid}>
          <label>
            Banca
            <input value={draft.board} onChange={(e) => patch({ board: e.target.value })} />
          </label>
          <label>
            Data da prova
            <input type="date" value={draft.date} onChange={(e) => patch({ date: e.target.value })} />
          </label>
          <label>
            Duração em minutos
            <input
              type="number"
              required
              min={1}
              max={720}
              value={draft.minutes || ""}
              onChange={(e) => patch({ minutes: Number(e.target.value) })}
            />
          </label>
          <label>
            Mínimo geral (%)
            <input
              type="number"
              required
              step="any"
              min={0}
              max={100}
              value={draft.minimum}
              onChange={(e) => patch({ minimum: Number(e.target.value) })}
            />
          </label>
        </div>

        <section className={s.line}>
          <h2>Composição da prova</h2>
          <p>
            Os valores iniciais são sugestões. Na ausência de informação, usamos 5 questões, o peso da
            trilha, 60 minutos e mínimo zero. Ajuste os mínimos manualmente.
          </p>
          {track.subjects.map((sub, index) => {
            const rule = draft.subjects.find((r) => r.subjectId === sub.id);
            return (
              <div className={s.rules} key={sub.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={!!rule}
                    onChange={() =>
                      patch({
                        subjects: rule
                          ? draft.subjects.filter((x) => x !== rule)
                          : [...draft.subjects, defaults.subjects[index]],
                      })
                    }
                  />
                  {sub.name}
                  {rule?.page && <small> · p. {rule.page}</small>}
                </label>
                {rule &&
                  (["count", "weight", "minimum"] as const).map((field) => {
                    const title = { count: "Questões", weight: "Peso", minimum: "Mín. (%)" }[field];
                    return (
                      <label key={field}>
                        {title}
                        <input
                          type="number"
                          aria-label={title + " em " + sub.name}
                          min={field === "minimum" ? 0 : field === "weight" ? 0.01 : 1}
                          max={field === "count" ? 500 : 100}
                          required
                          step={field === "count" ? 1 : "any"}
                          value={rule[field] || (field === "minimum" ? 0 : "")}
                          onChange={(e) =>
                            patch({
                              subjects: draft.subjects.map((r) =>
                                r === rule ? { ...r, [field]: Number(e.target.value) } : r,
                              ),
                            })
                          }
                        />
                      </label>
                    );
                  })}
              </div>
            );
          })}
        </section>
        <h2>Tópicos do edital</h2>
        <p>
          Revise os trechos sugeridos por página. Desmarcar uma matéria retira seus tópicos ao salvar.
        </p>
        {draft.topics.map(
          (topic, index) =>
            enabled.has(topic.subjectId) && (
              <div className={s.box + " " + s.stack} key={index}>
                <label>
                  Tópico {index + 1}
                  {topic.page > 0 && " · p. " + topic.page}
                  <textarea
                    rows={2}
                    value={topic.label}
                    required
                    onChange={(e) =>
                      patch({
                        topics: draft.topics.map((t) =>
                          t === topic ? { ...t, label: e.target.value } : t,
                        ),
                      })
                    }
                  />
                </label>
                <div className={s.row}>
                  <select
                    aria-label={"Matéria do tópico " + (index + 1)}
                    value={topic.subjectId}
                    onChange={(e) =>
                      patch({
                        topics: draft.topics.map((t) =>
                          t === topic ? { ...t, subjectId: e.target.value } : t,
                        ),
                      })
                    }
                  >
                    {subjects.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className={s.link}
                    onClick={() => patch({ topics: draft.topics.filter((t) => t !== topic) })}
                  >
                    Remover tópico
                  </button>
                </div>
              </div>
            ),
        )}
        {subjects.length ? (
          <button
            type="button"
            className={s.link}
            onClick={() =>
              patch({
                topics: [
                  ...draft.topics,
                  { label: "", subjectId: subjects[0].id, done: false, page: 0 },
                ],
              })
            }
          >
            + Adicionar tópico
          </button>
        ) : (
          <p role="alert">Selecione ao menos uma matéria.</p>
        )}
        <small>
          Ao confirmar, o edital passa a orientar o plano e o modo prova. O texto do documento é guardado
          na biblioteca.
        </small>
        <button className={s.primary} disabled={busy || !subjects.length || !draft.name.trim()}>
          Confirmar edital e montar plano
        </button>
      </form>
    </>
  );
}
