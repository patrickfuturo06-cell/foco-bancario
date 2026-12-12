import { useDeviceState, type DeviceSetter } from "@/storage/use-device-state";
import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, BookOpen } from "lucide-react";
import { readPages } from "@/storage/read-pages";
import type { StudyMaterial } from "@/domain/planner";
import s from "./Study.module.css";

export function SourceReader({ item }: { item: StudyMaterial }) {
  const [page, setPage] = useState(0);
  return (
    <div>
      <div className={s.row}>
        <label>
          Página do documento
          <select value={page} onChange={(e) => setPage(Number(e.target.value))}>
            {item.pages.map((_, i) => (
              <option value={i} key={i}>
                {i + 1} de {item.pages.length}
              </option>
            ))}
          </select>
        </label>
        <small>{item.title}</small>
      </div>
      <div className={s.reader} key={page} tabIndex={0}>
        {item.pages[page] || "Página sem texto selecionável."}
      </div>
    </div>
  );
}

function Entry({
  item,
  update,
}: {
  item: StudyMaterial;
  update: (value: StudyMaterial | null) => Promise<boolean>;
}) {
  const [note, setNote] = useState(item.note);
  const [saved, setSaved] = useState(false);
  return (
    <details className={s.line}>
      <summary>
        {item.title} <small> · {item.url ? "Link" : item.pages.length + " pág."}</small>
      </summary>
      <div className={s.stack}>
        {item.url && /^https?:\/\//i.test(item.url) && (
          <a className={s.link} href={item.url} target="_blank" rel="noopener noreferrer">
            Abrir aula <ArrowUpRight size={16} />
          </a>
        )}
        {item.pages.length > 0 && <SourceReader item={item} />}
        <label>
          Minhas anotações
          <textarea
            rows={3}
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              setSaved(false);
            }}
          />
        </label>
        <div className={s.row}>
          <button className={s.link} onClick={async () => setSaved(await update({ ...item, note }))}>
            {saved ? "Anotações salvas" : "Salvar anotações"}
          </button>
          <button
            className={s.link}
            onClick={() => {
              if (window.confirm("Excluir o material e as anotações deste navegador?")) update(null);
            }}
          >
            Excluir material
          </button>
        </div>
        {!!item.pages.length && (
          <Link className={s.link} href={"/professor?material=" + encodeURIComponent(item.id)}>
            Estudar com o Professor →
          </Link>
        )}
      </div>
    </details>
  );
}

export function Library({
  items,
  setItems,
}: {
  items: StudyMaterial[];
  setItems: DeviceSetter<StudyMaterial[]>;
}) {
  const [, setThreads, ready] = useDeviceState<Record<string, unknown>>("threads", {});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [term, setTerm] = useState("");
  const results = items.filter((x) =>
    (x.title + " " + x.note).toLowerCase().includes(term.toLowerCase()),
  );
  return (
    <>
      <header className={s.stack}>
        <h1>Minha biblioteca</h1>
        <p>
          Guarde o texto de um PDF, uma anotação ou o link de uma videoaula. O arquivo original fica com
          você.
        </p>
      </header>
      <form
        className={s.box + " " + s.stack}
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const data = new FormData(form);
          const file = data.get("source") as File;
          const url = String(data.get("url")).trim();
          const note = String(data.get("note")).trim();
          const title = String(data.get("title")).trim() || file.name || note.slice(0, 55) || url;
          setMessage("");
          setBusy(true);
          try {
            if (!file.name && !url && !note) throw Error("Adicione um documento, texto ou link.");
            if (url && !/^https?:\/\//i.test(url))
              throw Error("Use um endereço com https:// ou http://.");
            const pages = file.name ? await readPages(file) : note ? [note] : [];
            const record = {
              id: crypto.randomUUID(),
              title,
              pages,
              note: file.name ? note : "",
              url,
              createdAt: new Date().toISOString(),
            };
            const saved = await setItems((old) => [record, ...old], true);
            if (!saved) throw Error("Não foi possível guardar o material. Confira o espaço disponível.");
            form.reset();
            setTerm("");
            setMessage("Material adicionado à biblioteca.");
          } catch (err) {
            setMessage(err instanceof Error ? err.message : "Não foi possível ler o arquivo.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          Título opcional
          <input name="title" placeholder="Ex. Juros compostos" maxLength={150} />
        </label>
        <label>
          PDF ou TXT de até 20 MB
          <input type="file" name="source" accept=".pdf,.txt" />
        </label>
        <label>
          Link da aula
          <input name="url" type="url" placeholder="https://" />
        </label>
        <label>
          Texto ou transcrição
          <textarea name="note" rows={3} maxLength={100000} />
        </label>
        <button className={s.primary} disabled={busy}>
          <BookOpen size={18} />
          {busy ? "Lendo arquivo…" : "Guardar material"}
        </button>
        {message && <p role="status">{message}</p>}
      </form>
      <section>
        <h2>Acervo · {items.length}</h2>
        {items.length > 0 && (
          <input
            type="search"
            aria-label="Buscar materiais"
            placeholder="Buscar por título ou anotação"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
          />
        )}
        {results.map((item) => (
          <Entry
            key={item.id}
            item={item}
            update={async (value) => {
              if (!value && ready)
                await setThreads(
                  (old) =>
                    Object.fromEntries(
                      Object.entries(old).filter(([k]) => !k.includes("doc-" + item.id + "/")),
                    ),
                  true,
                );
              return setItems(
                (old) =>
                  value
                    ? old.map((x) => (x.id === item.id ? value : x))
                    : old.filter((x) => x.id !== item.id),
                true,
              );
            }}
          />
        ))}
        {!results.length && (
          <p>{items.length ? "Nenhum material encontrado." : "Os materiais salvos aparecerão aqui."}</p>
        )}
      </section>
    </>
  );
}
