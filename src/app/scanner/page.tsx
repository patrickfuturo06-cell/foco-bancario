"use client";

import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { QuestionScannerView } from "@/components/QuestionScannerView";

export default function ScannerPage() {
  const {
    settings,
    catalog,
    dueReviews,
    solvedQuestions,
    aiAvailable,
    saveSolvedQuestion,
    saveSolvedAsFlashcard,
    softDeleteSolvedQuestion,
    getAccessToken,
  } = useApp();

  const activeTrack =
    catalog.tracks.find((t) => t.id === settings.activeTrackId) ?? catalog.tracks[0];

  return (
    <AppShell dueCount={dueReviews.length}>
      <QuestionScannerView
        subjects={activeTrack.subjects}
        aiAvailable={aiAvailable}
        history={solvedQuestions}
        getAccessToken={getAccessToken}
        onSaveSolved={saveSolvedQuestion}
        onSaveAsFlashcard={saveSolvedAsFlashcard}
        onDeleteSolved={softDeleteSolvedQuestion}
      />
    </AppShell>
  );
}
