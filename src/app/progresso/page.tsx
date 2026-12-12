"use client";

import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { WeeklyReport } from "@/components/WeeklyReport";
import { ProgressView } from "@/components/ProgressView";
import { formatGoalDuration } from "@/domain/study-engine";

export default function ProgressoPage() {
  const {
    dailyStats,
    scopeKey,
    settings,
    catalog,
    attempts,
    reviews,
    dueReviews,
    sessions,
    supabaseConfigured,
    user,
    accountConfirmed,
    authNotice,
    syncStatus,
    hasGuestData,
    updateSettings,
    signIn,
    signOut,
    syncNow,
    mergeGuestData,
  } = useApp();

  const activeTrack =
    catalog.tracks.find((t) => t.id === settings.activeTrackId) ?? catalog.tracks[0];

  return (
    <AppShell
      dueCount={dueReviews.length}
      goalLabel={formatGoalDuration(dailyStats.goalMinutes)}
    >
      <ProgressView
        stats={dailyStats}
        report={<WeeklyReport key={scopeKey} />}
        settings={settings}
        subjects={activeTrack.subjects}
        modules={catalog.modules.filter((m) => m.trackId === activeTrack.id)}
        attempts={attempts}
        reviews={reviews}
        sessions={sessions}
        supabaseConfigured={supabaseConfigured}
        user={user}
        accountConfirmed={accountConfirmed}
        authNotice={authNotice}
        syncStatus={syncStatus}
        hasGuestData={hasGuestData}
        onUpdateSettings={updateSettings}
        onSignIn={signIn}
        onSignOut={signOut}
        onSyncNow={syncNow}
        onMergeGuest={mergeGuestData}
      />
    </AppShell>
  );
}
