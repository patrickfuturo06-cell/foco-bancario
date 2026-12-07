"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Layers, Trash2 } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui/primitives";
import type { Module, ReviewItem, ReviewRating, Subject } from "@/domain/types";

interface ReviewQueueViewProps {
  dueItems: ReviewItem[];
  modules: Module[];
  subjects: Subject[];
  onRate: (item: ReviewItem, rating: ReviewRating) => Promise<void>;
  onDelete: (itemId: string) => Promise<void>;
  onFlushSeconds: (startIso: string, endIso: string, seconds: number) => Promise<void>;
}

export function ReviewQueueView({
  dueItems,
  modules,
  subjects,
  onRate,
  onDelete,
  onFlushSeconds,
}: ReviewQueueViewProps) {
  const [flipped, setFlipped] = useState(false);
  const [reviewedCount, setReviewedCount] = useState(0);
  const unflushedRef = useRef(0);
  const sliceStartRef = useRef(new Date().toISOString());

  const flashcardLookup = useMemo(() => {
    const map = new Map<string, { front: string; back: string }>();
    for (const mod of modules) {
      for (const fc of mod.flashcards) {
        map.set(fc.id, { front: fc.front, back: fc.back });
      }
      for (const q of mod.questions) {
        map.set(q.id, {
          front: q.statement,
          back: `${q.options[q.correctIndex]} — ${q.explanation}`,
        });
      }
    }
    return map;
  }, [modules]);

  const flushTime = useCallback(async () => {
    const delta = unflushedRef.current;
    if (delta <= 0) return;
    const startIso = sliceStartRef.current;
    const endIso = new Date().toISOString();
    unflushedRef.current = 0;
    sliceStartRef.current = endIso;
    await onFlushSeconds(startIso, endIso, delta);
  }, [onFlushSeconds]);

  // Active timer counts toward daily 120m goal while there are due items visible
  useEffect(() => {
    if (dueItems.length === 0) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      unflushedRef.current += 1;
      if (unflushedRef.current >= 15) {
        void flushTime();
      }
    }, 1000);
    return () => {
      window.clearInterval(id);
      void flushTime();
    };
  }, [dueItems.length, flushTime]);

  const current = dueItems[0];
  const resolved = current
    ? {
        front:
          current.frontOverride ??
          flashcardLookup.get(current.itemId)?.front ??
          "Cartão de revisão",
        back:
          current.backOverride ??
          flashcardLookup.get(current.itemId)?.back ??
          "Sem conteúdo cadastrado.",
      }
    : null;

  const subjectName = current
    ? subjects.find((s) => s.id === current.subjectId)?.name ?? current.subjectId
    : "";

  const handleRate = async (rating: ReviewRating) => {
    if (!current) return;
    await flushTime();
    await onRate(current, rating);
    setFlipped(false);
    setReviewedCount((c) => c + 1);
  };

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--ink)]">
            Fila de <span className="text-[var(--accent-bright)]">Revisão</span>
          </h1>
          <p className="text-sm text-[var(--ink-muted)]">
            Cartões vencidos, erros recentes e questões salvas do Scanner — o tempo aqui conta na sua meta de 2h.
          </p>
        </div>
        <Badge tone={dueItems.length > 0 ? "accent" : "success"}>
          <Layers className="size-3.5" aria-hidden="true" />
          <span className="font-mono-num">{dueItems.length}</span>{" "}
          {dueItems.length === 1 ? "vencido" : "vencidos"}
        </Badge>
      </header>

      {!current || !resolved ? (
        <Card className="flex flex-col items-center gap-3 py-10 text-center">
          <span className="inline-flex size-14 items-center justify-center rounded-full bg-[var(--success-soft)] text-[var(--success)]">
            <CheckCircle2 className="size-7" aria-hidden="true" />
          </span>
          <h2 className="text-lg font-bold text-[var(--ink)]">
            {reviewedCount > 0 ? "Fila zerada por hoje!" : "Nenhum cartão vencido agora"}
          </h2>
          <p className="text-sm text-[var(--ink-muted)] max-w-sm">
            À medida que você conclui blocos ou salva dúvidas do Scanner, os cartões entram automaticamente aqui no momento ideal de revisão.
          </p>
        </Card>
      ) : (
        <Card className="flex flex-col gap-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="accent">{subjectName}</Badge>
              {current.itemType === "solved_question" ? (
                <Badge tone="neutral">Do Scanner IA</Badge>
              ) : current.itemType === "question" ? (
                <Badge tone="danger">Reforço de erro</Badge>
              ) : null}
            </div>
            {current.itemType === "solved_question" ? (
              <button
                type="button"
                aria-label="Excluir cartão de revisão"
                onClick={() => onDelete(current.id)}
                className="pressable inline-flex size-9 items-center justify-center rounded-full text-[var(--ink-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] cursor-pointer"
              >
                <Trash2 className="size-4" />
              </button>
            ) : null}
          </div>

          <div className="min-h-44 rounded-2xl bg-[var(--surface-muted)] p-5 flex flex-col justify-center gap-4">
            <p className="text-lg font-bold leading-snug text-[var(--ink)]">{resolved.front}</p>
            {flipped ? (
              <div className="border-t border-[var(--border)] pt-4">
                <p className="text-base leading-relaxed text-[var(--ink)]">{resolved.back}</p>
              </div>
            ) : null}
          </div>

          {!flipped ? (
            <Button size="lg" className="w-full" onClick={() => setFlipped(true)}>
              Mostrar resposta
            </Button>
          ) : (
            <div className="grid grid-cols-3 gap-2.5">
              <Button variant="danger" size="md" onClick={() => handleRate("again")}>
                Rever logo
              </Button>
              <Button variant="secondary" size="md" onClick={() => handleRate("hard")}>
                Foi difícil
              </Button>
              <Button variant="primary" size="md" onClick={() => handleRate("easy")}>
                Dominei
              </Button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
