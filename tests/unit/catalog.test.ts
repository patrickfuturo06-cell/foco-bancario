import { describe, expect, it } from "vitest";
import {
  CURATED_MODULES,
  CURATED_TRACKS,
  getEffectiveCatalog,
  validateCatalogIntegrity,
} from "@/content/catalog";
import { ModuleSchema } from "@/domain/types";
import type { CustomModuleRecord, CustomTrackRecord } from "@/domain/types";

describe("Catálogo curado Cesgranrio Comercial", () => {
  it("contém a trilha bancario-comercial com 6 matérias e pesos exatos 3,3,2,2,1,1", () => {
    expect(CURATED_TRACKS).toHaveLength(1);
    const track = CURATED_TRACKS[0];
    expect(track.id).toBe("bancario-comercial");
    expect(track.subjects).toHaveLength(6);

    const weights = track.subjects.map((s) => s.weight).sort((a, b) => b - a);
    expect(weights).toEqual([3, 3, 2, 2, 1, 1]);
  });

  it("contém exatamente 30 módulos, 150 questões A-E válidas e 120 flashcards com IDs únicos", () => {
    expect(CURATED_MODULES).toHaveLength(30);

    const questionIds = new Set<string>();
    const flashcardIds = new Set<string>();
    const moduleIds = new Set<string>();
    const bySubject = new Map<string, number>();

    for (const mod of CURATED_MODULES) {
      expect(() => ModuleSchema.parse(mod)).not.toThrow();
      expect(moduleIds.has(mod.id)).toBe(false);
      moduleIds.add(mod.id);

      bySubject.set(mod.subjectId, (bySubject.get(mod.subjectId) ?? 0) + 1);
      expect(mod.theoryCards.length).toBeGreaterThanOrEqual(3);
      expect(mod.theoryCards.length).toBeLessThanOrEqual(4);
      for (const card of mod.theoryCards) {
        expect(card.body.length).toBeLessThanOrEqual(450);
        expect(card.examTrap.trim().length).toBeGreaterThan(5);
      }

      expect(mod.questions).toHaveLength(5);
      for (const q of mod.questions) {
        expect(questionIds.has(q.id)).toBe(false);
        questionIds.add(q.id);
        expect(q.options).toHaveLength(5);
        expect(q.correctIndex).toBeGreaterThanOrEqual(0);
        expect(q.correctIndex).toBeLessThanOrEqual(4);
        expect(q.explanation.trim().length).toBeGreaterThan(10);
      }

      expect(mod.flashcards).toHaveLength(4);
      for (const fc of mod.flashcards) {
        expect(flashcardIds.has(fc.id)).toBe(false);
        flashcardIds.add(fc.id);
        expect(fc.front.trim().length).toBeGreaterThan(3);
        expect(fc.back.trim().length).toBeGreaterThan(3);
      }
    }

    expect(questionIds.size).toBe(150);
    expect(flashcardIds.size).toBe(120);
    for (const count of bySubject.values()) {
      expect(count).toBe(5);
    }
    expect(validateCatalogIntegrity()).toEqual({ ok: true, modules: 30, questions: 150, flashcards: 120 });
  });

  it("preserva as 47 videoaulas distintas da versão publicada", () => {
    const videos = CURATED_MODULES.flatMap(m => m.videoLessons ?? []);
    expect(videos).toHaveLength(47);
    expect(new Set(videos.map(v => v.youtubeId)).size).toBe(47);
    expect(videos.every(v => /^[a-zA-Z0-9_-]{11}$/.test(v.youtubeId))).toBe(true);
  });

  it("filtra trilhas e módulos customizados marcados com deletedAt", () => {
    const customTracks: CustomTrackRecord[] = [
      {
        id: "track-active",
        name: "BASA Extra",
        description: "Complemento",
        subjects: [{ id: "sub-1", name: "Região Amazônica", weight: 2, colorToken: "emerald" }],
        createdAt: "2026-12-04T10:00:00.000Z",
        updatedAt: "2026-12-04T10:00:00.000Z",
        deletedAt: null,
      },
      {
        id: "track-deleted",
        name: "Removida",
        description: "Apagada",
        subjects: [{ id: "sub-2", name: "X", weight: 1, colorToken: "stone" }],
        createdAt: "2026-12-04T10:00:00.000Z",
        updatedAt: "2026-12-04T11:00:00.000Z",
        deletedAt: "2026-12-04T11:00:00.000Z",
      },
    ];
    const customModules: CustomModuleRecord[] = [
      {
        id: "mod-deleted",
        trackId: "bancario-comercial",
        subjectId: "conhecimentos-bancarios",
        title: "Módulo removido",
        source: "ai_generated",
        content: CURATED_MODULES[0],
        createdAt: "2026-12-04T10:00:00.000Z",
        updatedAt: "2026-12-04T11:00:00.000Z",
        deletedAt: "2026-12-04T11:00:00.000Z",
      },
    ];

    const effective = getEffectiveCatalog(customTracks, customModules);
    expect(effective.tracks.map((t) => t.id)).toEqual(["bancario-comercial", "track-active"]);
    expect(effective.modules.some((m) => m.id === "mod-deleted")).toBe(false);
  });
});
