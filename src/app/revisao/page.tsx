"use client";

import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { ReviewQueueView } from "@/components/ReviewQueueView";
import { formatGoalDuration } from "@/domain/study-engine";

export default function RevisaoPage() {
  const {
    settings,
    catalog,
    dueReviews,
    rateReview,
    softDeleteReviewItem,
    flushActiveSeconds,
  } = useApp();

  const activeTrack =
    catalog.tracks.find((t) => t.id === settings.activeTrackId) ?? catalog.tracks[0];

  return (
    <AppShell
      dueCount={dueReviews.length}
      goalLabel={formatGoalDuration(settings.dailyGoalMinutes)}
    >
      <ReviewQueueView
        dueItems={dueReviews}
        modules={catalog.modules}
        subjects={activeTrack.subjects}
        onRate={(item, rating) => rateReview(item, rating)}
        onDelete={softDeleteReviewItem}
        onFlushSeconds={(startIso, endIso, seconds) =>
          flushActiveSeconds("review", null, startIso, endIso, seconds)
        }
      />
    </AppShell>
  );
}
