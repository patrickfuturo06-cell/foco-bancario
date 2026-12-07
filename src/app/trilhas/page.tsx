"use client";

import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { TracksView } from "@/components/TracksView";
import type { Module } from "@/domain/types";

export default function TrilhasPage() {
  const router = useRouter();
  const {
    settings,
    catalog,
    attempts,
    reviews,
    dueReviews,
    sessions,
    aiAvailable,
    updateSettings,
    startRecommendedBlock,
    createCustomTrack,
    softDeleteCustomTrack,
    saveCustomModule,
    softDeleteCustomModule,
    getAccessToken,
  } = useApp();

  const handleGenerateModule = async (input: {
    trackId: string;
    subjectId: string;
    subjectName: string;
    topic: string;
    order: number;
  }) => {
    try {
      const token = await getAccessToken();
      const res = await fetch("/api/ai/generate-module", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(input),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.message ?? "Erro ao gerar módulo." };
      }
      await saveCustomModule(data as Module);
      return { ok: true };
    } catch {
      return { ok: false, error: "Erro de rede ao consultar a IA." };
    }
  };

  return (
    <AppShell dueCount={dueReviews.length}>
      <TracksView
        tracks={catalog.tracks}
        activeTrackId={settings.activeTrackId}
        modules={catalog.modules}
        attempts={attempts}
        reviews={reviews}
        sessions={sessions}
        aiAvailable={aiAvailable}
        onSelectTrack={(trackId) => updateSettings({ activeTrackId: trackId })}
        onStartModule={async (moduleId, subjectId) => {
          const sess = await startRecommendedBlock({ moduleId, subjectId });
          router.push(`/bloco?id=${sess.id}`);
        }}
        onCreateTrack={async (input) => {
          const created = await createCustomTrack(input);
          await updateSettings({ activeTrackId: created.id });
        }}
        onDeleteTrack={softDeleteCustomTrack}
        onGenerateModule={handleGenerateModule}
        onDeleteModule={softDeleteCustomModule}
      />
    </AppShell>
  );
}
