import { ModuleSchema, type CustomModuleRecord, type CustomTrackRecord, type Module, type Track } from "@/domain/types";
import { BANCARIO_COMERCIAL_TRACK } from "./tracks/bancario-comercial";
import { CONHECIMENTOS_BANCARIOS_MODULES } from "./modules/conhecimentos-bancarios";
import { VENDAS_NEGOCIACAO_MODULES } from "./modules/vendas-negociacao";
import { LINGUA_PORTUGUESA_MODULES } from "./modules/lingua-portuguesa";
import { MATEMATICA_FINANCEIRA_MODULES } from "./modules/matematica-financeira";
import { INFORMATICA_MODULES } from "./modules/informatica";
import { ATUALIDADES_MERCADO_MODULES } from "./modules/atualidades-mercado";

export const CURATED_TRACKS: Track[] = [BANCARIO_COMERCIAL_TRACK];

export const CURATED_MODULES: Module[] = [
  ...CONHECIMENTOS_BANCARIOS_MODULES,
  ...VENDAS_NEGOCIACAO_MODULES,
  ...LINGUA_PORTUGUESA_MODULES,
  ...MATEMATICA_FINANCEIRA_MODULES,
  ...INFORMATICA_MODULES,
  ...ATUALIDADES_MERCADO_MODULES,
];

export interface EffectiveCatalog {
  tracks: Track[];
  modules: Module[];
}

export function getEffectiveCatalog(
  customTracks: CustomTrackRecord[] = [],
  customModules: CustomModuleRecord[] = []
): EffectiveCatalog {
  const activeCustomTracks: Track[] = customTracks
    .filter((t) => !t.deletedAt)
    .map((t) => ({
      id: t.id,
      name: t.name,
      description: t.description,
      source: "custom",
      subjects: t.subjects,
    }));

  const activeTrackIds = new Set([...CURATED_TRACKS, ...activeCustomTracks].map((t) => t.id));

  const activeCustomModules: Module[] = customModules
    .filter((m) => !m.deletedAt && activeTrackIds.has(m.trackId))
    .map((m) => ({
      ...m.content,
      id: m.id,
      trackId: m.trackId,
      subjectId: m.subjectId,
      title: m.title,
      source: m.source,
    }));

  return {
    tracks: [...CURATED_TRACKS, ...activeCustomTracks],
    modules: [...CURATED_MODULES, ...activeCustomModules],
  };
}

export function validateCatalogIntegrity() {
  const moduleIds = new Set<string>();
  const questionIds = new Set<string>();
  const flashcardIds = new Set<string>();

  for (const mod of CURATED_MODULES) {
    ModuleSchema.parse(mod);
    if (moduleIds.has(mod.id)) {
      throw new Error(`Duplicate module id: ${mod.id}`);
    }
    moduleIds.add(mod.id);

    for (const q of mod.questions) {
      if (questionIds.has(q.id)) {
        throw new Error(`Duplicate question id: ${q.id}`);
      }
      questionIds.add(q.id);
    }

    for (const fc of mod.flashcards) {
      if (flashcardIds.has(fc.id)) {
        throw new Error(`Duplicate flashcard id: ${fc.id}`);
      }
      flashcardIds.add(fc.id);
    }
  }

  return {
    ok: true as const,
    modules: moduleIds.size,
    questions: questionIds.size,
    flashcards: flashcardIds.size,
  };
}
