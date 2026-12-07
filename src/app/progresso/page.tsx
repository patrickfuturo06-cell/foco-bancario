"use client";

import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { ProgressView } from "@/components/ProgressView";

export default function ProgressoPage() {
  const {
    dailyStats,
    settings,
    catalog,
    attempts,
    reviews,
    dueReviews,
    sessions,
    supabaseConfigured,
    user,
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
    <AppShell dueCount={dueReviews.length}>
      <ProgressView
        stats={dailyStats}
        settings={settings}
        subjects={activeTrack.subjects}
        modules={catalog.modules.filter((m) => m.trackId === activeTrack.id)}
        attempts={attempts}
        reviews={reviews}
        sessions={sessions}
        supabaseConfigured={supabaseConfigured}
        user={user}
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
