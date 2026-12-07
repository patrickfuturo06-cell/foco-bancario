import { describe, expect, it } from "vitest";
import { getDueReviewItems, rateReviewItem } from "@/domain/sm2";
import type { ReviewItem } from "@/domain/types";

describe("SM-2 simplificado", () => {
  const seed = {
    itemType: "flashcard" as const,
    itemId: "fc-cb-1",
    subjectId: "conhecimentos-bancarios",
    moduleId: "cb-mod-1",
  };

  it("zera repetições e agenda para 1 dia quando avaliado como again", () => {
    const first = rateReviewItem(null, seed, "easy", "2026-12-04T10:00:00.000Z");
    expect(first.intervalDays).toBe(3);
    expect(first.repetitions).toBe(1);

    const reset = rateReviewItem(first, seed, "again", "2026-12-07T10:00:00.000Z");
    expect(reset.repetitions).toBe(0);
    expect(reset.intervalDays).toBe(1);
    expect(reset.dueAt).toBe("2026-12-08T10:00:00.000Z");
    expect(reset.easeFactor).toBeLessThan(first.easeFactor);
  });

  it("progride intervalos curtos (1d -> 3d -> 6d) em hard", () => {
    const r1 = rateReviewItem(null, seed, "hard", "2026-12-01T10:00:00.000Z");
    expect(r1.intervalDays).toBe(1);
    const r2 = rateReviewItem(r1, seed, "hard", "2026-12-02T10:00:00.000Z");
    expect(r2.intervalDays).toBe(3);
    const r3 = rateReviewItem(r2, seed, "hard", "2026-12-05T10:00:00.000Z");
    expect(r3.intervalDays).toBe(6);
  });

  it("progride intervalos longos (3d -> 7d -> 15d -> 30d) em easy", () => {
    const r1 = rateReviewItem(null, seed, "easy", "2026-12-01T10:00:00.000Z");
    expect(r1.intervalDays).toBe(3);
    const r2 = rateReviewItem(r1, seed, "easy", "2026-12-04T10:00:00.000Z");
    expect(r2.intervalDays).toBe(7);
    const r3 = rateReviewItem(r2, seed, "easy", "2026-12-11T10:00:00.000Z");
    expect(r3.intervalDays).toBe(15);
    const r4 = rateReviewItem(r3, seed, "easy", "2026-12-26T10:00:00.000Z");
    expect(r4.intervalDays).toBe(30);
  });

  it("ignora itens com deletedAt preenchido em getDueReviewItems", () => {
    const activeDue: ReviewItem = {
      ...rateReviewItem(null, seed, "again", "2026-12-01T10:00:00.000Z"),
      deletedAt: null,
    };
    const deletedDue: ReviewItem = {
      ...rateReviewItem(
        null,
        { ...seed, itemId: "fc-cb-deleted" },
        "again",
        "2026-12-01T10:00:00.000Z"
      ),
      deletedAt: "2026-12-02T12:00:00.000Z",
    };
    const future: ReviewItem = {
      ...rateReviewItem(
        null,
        { ...seed, itemId: "fc-cb-future" },
        "easy",
        "2026-12-04T10:00:00.000Z"
      ),
      deletedAt: null,
    };

    const due = getDueReviewItems([activeDue, deletedDue, future], "2026-12-04T12:00:00.000Z");
    expect(due.map((i) => i.itemId)).toEqual(["fc-cb-1"]);
  });
});
