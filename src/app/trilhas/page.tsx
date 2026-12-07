"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { TracksView } from "@/components/TracksView";
import { formatGoalDuration } from "@/domain/study-engine";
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
    supabaseConfigured,
    aiAvailable,
    remoteAiAllowed,
    updateSettings,
    startRecommendedBlock,
    createCustomTrack,
    softDeleteCustomTrack,
    saveCustomModule,
    softDeleteCustomModule,
    getAccessToken,
    scopeEpoch,
    scopeKey,
    scopeSignal,
    isScopeActive,
  } = useApp();

  const mountedRef = useRef(true);
  const generateControllerRef = useRef<AbortController | null>(null);
  const [unavailableModule, setUnavailableModule] = useState<string | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      generateControllerRef.current?.abort();
    };
  }, []);

  const handleGenerateModule = useCallback(
    async (input: {
      trackId: string;
      subjectId: string;
      subjectName: string;
      topic: string;
      order: number;
    }) => {
      const originEpoch = scopeEpoch;
      const originSignal = scopeSignal;
      const isStillActive = () =>
        mountedRef.current && !originSignal.aborted && isScopeActive(originEpoch);
      const reqController = new AbortController();
      generateControllerRef.current?.abort();
      generateControllerRef.current = reqController;
      const onScopeAbort = () => reqController.abort();
      if (originSignal.aborted) {
        reqController.abort();
      } else {
        originSignal.addEventListener("abort", onScopeAbort, { once: true });
      }
      try {
      if (
        reqController.signal.aborted ||
        !isStillActive()
      ) {
        return {
          ok: false,
          error: "Operação cancelada após troca de conta ou encerramento da sessão.",
        };
      }
      if (!remoteAiAllowed) {
        return {
          ok: false,
          error: "Modo offline ou sessão somente local: confirme sua conta online para gerar módulos com IA.",
        };
      }
      const token = await getAccessToken();
      if (reqController.signal.aborted || !isStillActive()) {
        return {
          ok: false,
          error: "Operação cancelada após troca de conta ou encerramento da sessão.",
        };
      }
      if (supabaseConfigured && !token) {
        return {
          ok: false,
          error: "Sessão ausente ou expirada. Entre novamente para usar a IA.",
        };
      }
      const res = await fetch("/api/ai/generate-module", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(input),
        signal: reqController.signal,
      });
      if (reqController.signal.aborted || !isStillActive()) {
        return {
          ok: false,
          error: "Operação cancelada após troca de conta ou encerramento da sessão.",
        };
      }
      const data = await res.json();
      if (reqController.signal.aborted || !isStillActive()) {
        return {
          ok: false,
          error: "Operação cancelada após troca de conta ou encerramento da sessão.",
        };
      }
      if (!res.ok) {
        return { ok: false, error: data.message ?? "Erro ao gerar módulo." };
      }
      await saveCustomModule(data as Module);
      if (reqController.signal.aborted || !isStillActive()) {
        return {
          ok: false,
          error: "Operação cancelada após troca de conta ou encerramento da sessão.",
        };
      }
      return { ok: true };
    } catch (err) {
      if (
        reqController.signal.aborted ||
        !isStillActive() ||
        (err instanceof Error && err.name === "AbortError")
      ) {
        return {
          ok: false,
          error: "Operação cancelada após troca de conta ou encerramento da sessão.",
        };
      }
      return { ok: false, error: "Erro de rede ao consultar a IA." };
    } finally {
      originSignal.removeEventListener("abort", onScopeAbort);
      if (generateControllerRef.current === reqController) {
        generateControllerRef.current = null;
      }
    }
  },
  [
    getAccessToken,
    isScopeActive,
    remoteAiAllowed,
    saveCustomModule,
    scopeEpoch,
    scopeSignal,
    supabaseConfigured,
  ]);

  return (
    <AppShell
      dueCount={dueReviews.length}
      goalLabel={formatGoalDuration(settings.dailyGoalMinutes)}
    >
      <TracksView
        key={scopeKey}
        tracks={catalog.tracks}
        activeTrackId={settings.activeTrackId}
        modules={catalog.modules}
        attempts={attempts}
        reviews={reviews}
        sessions={sessions}
        aiAvailable={aiAvailable}
        remoteAiAllowed={remoteAiAllowed}
        supabaseConfigured={supabaseConfigured}
        scopeEpoch={scopeEpoch}
        scopeKey={scopeKey}
        scopeSignal={scopeSignal}
        isScopeActive={isScopeActive}
        onSelectTrack={(trackId) => updateSettings({ activeTrackId: trackId })}
        onStartModule={async (moduleId, subjectId) => {
          const sess = await startRecommendedBlock({ moduleId, subjectId });
          if (sess) {
            router.push(`/bloco?id=${sess.id}`);
          } else {
            setUnavailableModule(moduleId);
          }
        }}
        onCreateTrack={async (input) => {
          const created = await createCustomTrack(input);
          await updateSettings({ activeTrackId: created.id });
        }}
        onDeleteTrack={softDeleteCustomTrack}
        onGenerateModule={handleGenerateModule}
        onDeleteModule={softDeleteCustomModule}
        unavailableModuleId={unavailableModule}
      />
    </AppShell>
  );
}
