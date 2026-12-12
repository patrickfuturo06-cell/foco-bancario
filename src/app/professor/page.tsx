"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { formatGoalDuration } from "@/domain/study-engine";
import type { StudyMaterial } from "@/domain/planner";
import { useDeviceState } from "@/storage/use-device-state";
import { Professor } from "./Professor";

function Library() {
  const params = useSearchParams();
  const [materials, , ready] = useDeviceState<StudyMaterial[]>("materials", []);
  return ready ? <Professor key={params.toString()} materials={materials} params={params} /> : null;
}

export default function ProfessorPage() {
  const { dueReviews, settings, ready, scopeKey } = useApp();
  return (
    <AppShell dueCount={dueReviews.length} goalLabel={formatGoalDuration(settings.dailyGoalMinutes)}>
      <Suspense fallback={<p>Carregando materiais…</p>}>
        {ready && <Library key={scopeKey + settings.activeTrackId} />}
      </Suspense>
    </AppShell>
  );
}
