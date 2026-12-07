import type { ReviewItem, ReviewItemType, ReviewRating } from "./types";

export interface ReviewSeed {
  itemType: ReviewItemType;
  itemId: string;
  subjectId: string;
  moduleId: string | null;
  frontOverride?: string | null;
  backOverride?: string | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const HARD_STEPS = [1, 3, 6];
const EASY_STEPS = [3, 7, 15, 30];

export function makeReviewItemKey(itemType: ReviewItemType, itemId: string): string {
  return `${itemType}:${itemId}`;
}

export function rateReviewItem(
  current: ReviewItem | null,
  seed: ReviewSeed,
  rating: ReviewRating,
  nowIso: string
): ReviewItem {
  const prevReps = current?.repetitions ?? 0;
  const prevInterval = current?.intervalDays ?? 0;
  const prevEase = current?.easeFactor ?? 2.5;

  let repetitions = prevReps;
  let intervalDays = 1;
  let easeFactor = prevEase;

  if (rating === "again") {
    repetitions = 0;
    intervalDays = 1;
    easeFactor = Math.max(1.3, Number((prevEase - 0.2).toFixed(2)));
  } else if (rating === "hard") {
    repetitions = prevReps + 1;
    if (prevReps < HARD_STEPS.length) {
      intervalDays = HARD_STEPS[prevReps];
    } else {
      intervalDays = Math.max(prevInterval + 2, Math.round(prevInterval * 1.35));
    }
    easeFactor = Math.max(1.3, Number((prevEase - 0.08).toFixed(2)));
  } else {
    repetitions = prevReps + 1;
    if (prevReps < EASY_STEPS.length) {
      intervalDays = EASY_STEPS[prevReps];
    } else {
      intervalDays = Math.min(90, Math.max(30, Math.round(prevInterval * 1.8)));
    }
    easeFactor = Math.min(3.0, Number((prevEase + 0.1).toFixed(2)));
  }

  const nowMs = Date.parse(nowIso);
  const dueAt = new Date(nowMs + intervalDays * DAY_MS).toISOString();

  return {
    id: current?.id ?? makeReviewItemKey(seed.itemType, seed.itemId),
    itemType: seed.itemType,
    itemId: seed.itemId,
    subjectId: seed.subjectId,
    moduleId: seed.moduleId,
    frontOverride: seed.frontOverride ?? current?.frontOverride ?? null,
    backOverride: seed.backOverride ?? current?.backOverride ?? null,
    repetitions,
    intervalDays,
    easeFactor,
    dueAt,
    lastRating: rating,
    updatedAt: nowIso,
    deletedAt: null,
  };
}

export function isItemDue(item: ReviewItem, nowIso: string): boolean {
  if (item.deletedAt) return false;
  return Date.parse(item.dueAt) <= Date.parse(nowIso);
}

export function getDueReviewItems(items: ReviewItem[], nowIso: string): ReviewItem[] {
  return items
    .filter((item) => isItemDue(item, nowIso))
    .sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt));
}
