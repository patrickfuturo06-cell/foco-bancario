"use client";

import { useRef, useState } from "react";
import { ExternalLink, PlayCircle, X } from "lucide-react";
import type { Track, VideoLesson } from "@/domain/types";
import { CURATED_MODULES } from "@/content/catalog";
import { Button } from "./ui/primitives";

function Player({ video }: { video: VideoLesson }) {
  return <>
    <iframe className="aspect-video w-full rounded-xl bg-black" title={video.title}
      src={"https://www.youtube-nocookie.com/embed/" + video.youtubeId + "?rel=0"}
      referrerPolicy="strict-origin-when-cross-origin" allow="encrypted-media; picture-in-picture" allowFullScreen />
    <p className="text-sm leading-relaxed">{video.focusNote}</p>
    <a className="inline-flex items-center gap-2 font-semibold underline underline-offset-4"
      href={"https://www.youtube.com/watch?v=" + video.youtubeId} target="_blank" rel="noopener noreferrer">
      Abrir no YouTube <ExternalLink size={15} aria-hidden="true" />
    </a>
  </>;
}

function VideoList({ videos }: { videos: VideoLesson[] }) {
  const [active, setActive] = useState<VideoLesson>();
  const modal = useRef<HTMLDialogElement>(null);
  return <>
    <ul className="divide-y divide-[var(--border)]">
      {videos.map(video => <li key={video.id}>
        <button type="button" className="flex w-full items-center gap-3 py-4 text-left hover:text-[var(--accent-ink)]"
          onClick={() => { setActive(video); modal.current?.showModal(); }}>
          <PlayCircle className="shrink-0 text-[var(--accent-bright)]" aria-hidden="true"/>
          <span className="min-w-0 break-words text-sm font-semibold">{video.title}
            <span className="mt-1 block text-xs font-normal text-[var(--ink-muted)]">{video.channel} · {video.durationMinutes} min</span>
          </span>
        </button>
      </li>)}
    </ul>
    <dialog ref={modal} onClose={() => setActive(undefined)} aria-label="Videoaula"
      className="m-auto max-h-[92dvh] w-[min(92vw,44rem)] rounded-3xl bg-[var(--surface)] p-5 text-[var(--ink)] backdrop:bg-black/65">
      <div className="grid gap-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-bold">{active?.title}</h3>
          <button type="button" aria-label="Fechar aula" className="shrink-0 p-2" onClick={() => modal.current?.close()}><X /></button>
        </div>
        {active && <Player video={active} />}
      </div>
    </dialog>
  </>;
}

export function VideoLibrary({ track }: { track: Track }) {
  const [subject, setSubject] = useState("");
  const [expanded, setExpanded] = useState(false);
  const modules = CURATED_MODULES.filter(m => m.trackId === track.id);
  const videos = (id: string) => modules.filter(m => !id || m.subjectId === id).flatMap(m => m.videoLessons ?? []);
  const total = videos("").length;
  if (!total) return null;
  return <section>
    <Button variant="secondary" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      <PlayCircle size={18} /> Videoaulas ({total})
    </Button>
    {expanded && <div className="mt-4">
      <select aria-label="Filtrar videoaulas por matéria" value={subject} onChange={e => setSubject(e.target.value)}
        className="min-h-11 max-w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm">
        <option value="">Todas as matérias ({total})</option>
        {track.subjects.map(s => <option key={s.id} value={s.id}>{s.name} ({videos(s.id).length})</option>)}
      </select>
      <VideoList videos={videos(subject)} />
    </div>}
  </section>;
}

export function Supplement({ moduleId }: { moduleId: string }) {
  const [expanded, setExpanded] = useState(false);
  const videos = CURATED_MODULES.find(m => m.id === moduleId)?.videoLessons;
  if (!videos?.length) return null;
  return <section>
    <Button variant="secondary" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      <PlayCircle size={18} /> Videoaula complementar
    </Button>
    {expanded && <VideoList videos={videos}/>}
  </section>;
}
