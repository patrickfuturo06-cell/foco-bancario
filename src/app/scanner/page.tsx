"use client";

import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { QuestionScannerView } from "@/components/QuestionScannerView";
import { formatGoalDuration } from "@/domain/study-engine";

export default function ScannerPage() {
  const {
    settings,
    catalog,
    dueReviews,
    solvedQuestions,
    supabaseConfigured,
    aiAvailable,
    remoteAiAllowed,
    saveSolvedQuestion,
    saveSolvedAsFlashcard,
    softDeleteSolvedQuestion,
    getAccessToken,
    scopeEpoch,
    scopeKey,
    scopeSignal,
    isScopeActive,
  } = useApp();

  const activeTrack =
    catalog.tracks.find((t) => t.id === settings.activeTrackId) ?? catalog.tracks[0];

  return (
    <AppShell
      dueCount={dueReviews.length}
      goalLabel={formatGoalDuration(settings.dailyGoalMinutes)}
    >
      <QuestionScannerView
        key={scopeKey}
        subjects={activeTrack.subjects}
        aiAvailable={aiAvailable}
        remoteAiAllowed={remoteAiAllowed}
        supabaseConfigured={supabaseConfigured}
        scopeEpoch={scopeEpoch}
        scopeKey={scopeKey}
        scopeSignal={scopeSignal}
        isScopeActive={isScopeActive}
        history={solvedQuestions}
        getAccessToken={getAccessToken}
        onSaveSolved={saveSolvedQuestion}
        onSaveAsFlashcard={saveSolvedAsFlashcard}
        onDeleteSolved={softDeleteSolvedQuestion}
      />
    </AppShell>
  );
}
