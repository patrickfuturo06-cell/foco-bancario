"use client";

import { useParams, useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { FocusBlockRunner } from "@/components/FocusBlockRunner";
import { useApp } from "@/components/AppProvider";
import { Button, Card } from "@/components/ui/primitives";

export default function FocusBlockPage() {
  const params = useParams<{ sessionId: string }>();
  const router = useRouter();
  const {
    ready,
    sessions,
    catalog,
    reviews,
    aiAvailable,
    saveSession,
    recordAttempt,
    rateReview,
    flushActiveSeconds,
    getAccessToken,
  } = useApp();

  const session = sessions.find((s) => s.id === params.sessionId);

  if (!ready) {
    return (
      <AppShell focusMode={true}>
        <Card className="py-12 text-center text-sm text-[var(--ink-muted)]">
          Carregando seu bloco...
        </Card>
      </AppShell>
    );
  }

  if (!session) {
    return (
      <AppShell focusMode={true}>
        <Card className="flex flex-col items-center gap-4 py-10 text-center">
          <h1 className="text-xl font-bold text-[var(--ink)]">Bloco não encontrado</h1>
          <p className="text-sm text-[var(--ink-muted)]">
            Este bloco pode ter sido encerrado ou pertence a outro aparelho ainda não sincronizado.
          </p>
          <Button onClick={() => router.push("/")}>Voltar para Agora</Button>
        </Card>
      </AppShell>
    );
  }

  const track = catalog.tracks.find((t) => t.id === session.trackId) ?? catalog.tracks[0];
  const subjectName =
    track.subjects.find((s) => s.id === session.subjectId)?.name ?? session.subjectId;

  return (
    <AppShell focusMode={true}>
      <FocusBlockRunner
        session={session}
        modules={catalog.modules}
        reviews={reviews}
        subjectName={subjectName}
        aiAvailable={aiAvailable}
        getAccessToken={getAccessToken}
        onSaveSession={saveSession}
        onRecordAttempt={recordAttempt}
        onRateReview={rateReview}
        onFlushSeconds={(startIso, endIso, seconds) =>
          flushActiveSeconds("block", session.id, startIso, endIso, seconds)
        }
        onExit={() => router.push("/")}
        onStartQuickReview={() => router.push("/revisao")}
      />
    </AppShell>
  );
}
