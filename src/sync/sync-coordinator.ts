import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  BlockDuration,
  CustomModuleRecord,
  CustomTrackRecord,
  Module,
  QuestionAttempt,
  ReviewItem,
  ReviewItemType,
  ReviewRating,
  SessionItemSnapshot,
  SessionStage,
  SessionStatus,
  SessionType,
  SolvedQuestion,
  StudySession,
  StudyTimeSlice,
  Subject,
  SyncableTable,
  UserSettings,
} from "@/domain/types";
import { parseTimestampNs, type LocalStore } from "@/storage/local-store";

export interface CloudSyncTransport {
  upsertRows(table: SyncableTable, rows: Record<string, unknown>[]): Promise<void>;
  pullSince(table: SyncableTable, userId: string, cursorIso: string | null): Promise<Record<string, unknown>[]>;
}

export interface SupabaseSyncTransportOptions {
  pageSize?: number;
}

export interface SyncResult {
  ok: boolean;
  pushed: number;
  pulled: number;
  syncedAt: string | null;
  error?: string;
}

const PUSH_ORDER: SyncableTable[] = [
  "user_settings",
  "custom_tracks",
  "custom_modules",
  "study_sessions",
  "study_time_slices",
  "question_attempts",
  "review_items",
  "solved_questions",
];

const CURSOR_COLUMN: Record<SyncableTable, string> = {
  user_settings: "updated_at",
  custom_tracks: "updated_at",
  custom_modules: "updated_at",
  study_sessions: "updated_at",
  study_time_slices: "created_at",
  question_attempts: "answered_at",
  review_items: "updated_at",
  solved_questions: "updated_at",
};

const CONFLICT_KEY: Record<SyncableTable, string> = {
  user_settings: "user_id",
  custom_tracks: "id",
  custom_modules: "id",
  study_sessions: "id",
  study_time_slices: "id",
  question_attempts: "id",
  review_items: "user_id,id",
  solved_questions: "id",
};

const TIE_BREAKER_COLUMN: Record<SyncableTable, string> = {
  user_settings: "user_id",
  custom_tracks: "id",
  custom_modules: "id",
  study_sessions: "id",
  study_time_slices: "id",
  question_attempts: "id",
  review_items: "id",
  solved_questions: "id",
};

const DEFAULT_PULL_PAGE_SIZE = 500;

function toCloudRow(table: SyncableTable, payload: Record<string, unknown>, userId: string): Record<string, unknown> {
  switch (table) {
    case "user_settings": {
      const s = payload as unknown as UserSettings;
      return {
        user_id: userId,
        daily_goal_minutes: s.dailyGoalMinutes,
        block_duration_minutes: s.blockDurationMinutes,
        active_track_id: s.activeTrackId,
        theme: s.theme,
        updated_at: s.updatedAt,
      };
    }
    case "custom_tracks": {
      const t = payload as unknown as CustomTrackRecord;
      return {
        id: t.id,
        user_id: userId,
        name: t.name,
        description: t.description,
        subjects_json: t.subjects,
        created_at: t.createdAt,
        updated_at: t.updatedAt,
        deleted_at: t.deletedAt,
      };
    }
    case "custom_modules": {
      const m = payload as unknown as CustomModuleRecord;
      return {
        id: m.id,
        user_id: userId,
        track_id: m.trackId,
        subject_id: m.subjectId,
        title: m.title,
        source: m.source,
        content_json: m.content,
        created_at: m.createdAt,
        updated_at: m.updatedAt,
        deleted_at: m.deletedAt,
      };
    }
    case "study_sessions": {
      const sess = payload as unknown as StudySession;
      return {
        id: sess.id,
        user_id: userId,
        session_type: sess.sessionType,
        track_id: sess.trackId,
        subject_id: sess.subjectId,
        module_id: sess.moduleId,
        status: sess.status,
        target_minutes: sess.targetMinutes,
        active_seconds: sess.activeSeconds,
        current_stage: sess.currentStage,
        stage_index: sess.stageIndex,
        item_snapshot_json: sess.itemSnapshot,
        started_at: sess.startedAt,
        completed_at: sess.completedAt,
        updated_at: sess.updatedAt,
      };
    }
    case "study_time_slices": {
      const sl = payload as unknown as StudyTimeSlice;
      return {
        id: sl.id,
        user_id: userId,
        source_type: sl.sourceType,
        session_id: sl.sessionId,
        study_date: sl.studyDate,
        active_seconds: sl.activeSeconds,
        created_at: sl.createdAt,
      };
    }
    case "question_attempts": {
      const a = payload as unknown as QuestionAttempt;
      return {
        id: a.id,
        user_id: userId,
        session_id: a.sessionId,
        module_id: a.moduleId,
        question_id: a.questionId,
        selected_option: a.selectedOption,
        is_correct: a.isCorrect,
        answered_at: a.answeredAt,
      };
    }
    case "review_items": {
      const r = payload as unknown as ReviewItem;
      return {
        id: r.id,
        user_id: userId,
        item_type: r.itemType,
        item_id: r.itemId,
        subject_id: r.subjectId,
        module_id: r.moduleId,
        front_override: r.frontOverride,
        back_override: r.backOverride,
        repetitions: r.repetitions,
        interval_days: r.intervalDays,
        ease_factor: r.easeFactor,
        due_at: r.dueAt,
        last_rating: r.lastRating,
        updated_at: r.updatedAt,
        deleted_at: r.deletedAt,
      };
    }
    case "solved_questions": {
      const sq = payload as unknown as SolvedQuestion;
      return {
        id: sq.id,
        user_id: userId,
        subject_id: sq.subjectId,
        user_prompt: sq.userPrompt,
        user_notes: sq.userNotes,
        extracted_question: sq.extractedQuestion,
        direct_answer: sq.directAnswer,
        confidence: sq.confidence,
        steps_json: sq.steps,
        trap_or_rule: sq.trapOrRule,
        saved_as_flashcard: sq.savedAsFlashcard,
        created_at: sq.createdAt,
        updated_at: sq.updatedAt,
        deleted_at: sq.deletedAt,
      };
    }
  }
}

async function applyPulledRow(
  store: LocalStore,
  table: SyncableTable,
  row: Record<string, unknown>
): Promise<void> {
  switch (table) {
    case "user_settings":
      await store.saveSettings(
        {
          dailyGoalMinutes: Number(row.daily_goal_minutes ?? 120),
          blockDurationMinutes: Number(row.block_duration_minutes ?? 20) as BlockDuration,
          activeTrackId: String(row.active_track_id ?? "bancario-comercial"),
          theme: row.theme === "dark" ? "dark" : "light",
          updatedAt: String(row.updated_at),
        },
        { fromSync: true }
      );
      return;
    case "custom_tracks":
      await store.upsertCustomTrack(
        {
          id: String(row.id),
          name: String(row.name),
          description: String(row.description ?? ""),
          subjects: (row.subjects_json as Subject[]) ?? [],
          createdAt: String(row.created_at),
          updatedAt: String(row.updated_at),
          deletedAt: row.deleted_at ? String(row.deleted_at) : null,
        },
        { fromSync: true }
      );
      return;
    case "custom_modules":
      await store.upsertCustomModule(
        {
          id: String(row.id),
          trackId: String(row.track_id),
          subjectId: String(row.subject_id),
          title: String(row.title),
          source: row.source === "manual" ? "manual" : "ai_generated",
          content: row.content_json as Module,
          createdAt: String(row.created_at),
          updatedAt: String(row.updated_at),
          deletedAt: row.deleted_at ? String(row.deleted_at) : null,
        },
        { fromSync: true }
      );
      return;
    case "study_sessions":
      await store.upsertSession(
        {
          id: String(row.id),
          sessionType: row.session_type as SessionType,
          trackId: String(row.track_id),
          subjectId: String(row.subject_id),
          moduleId: row.module_id ? String(row.module_id) : null,
          status: row.status as SessionStatus,
          targetMinutes: Number(row.target_minutes) as BlockDuration,
          activeSeconds: Number(row.active_seconds ?? 0),
          currentStage: row.current_stage as SessionStage,
          stageIndex: Number(row.stage_index ?? 0),
          itemSnapshot: row.item_snapshot_json as SessionItemSnapshot,
          startedAt: String(row.started_at),
          completedAt: row.completed_at ? String(row.completed_at) : null,
          updatedAt: String(row.updated_at),
        },
        { fromSync: true }
      );
      return;
    case "study_time_slices":
      await store.appendTimeSlice(
        {
          id: String(row.id),
          sourceType: row.source_type === "review" ? "review" : "block",
          sessionId: row.session_id ? String(row.session_id) : null,
          studyDate: String(row.study_date),
          activeSeconds: Number(row.active_seconds),
          createdAt: String(row.created_at),
        },
        { fromSync: true }
      );
      return;
    case "question_attempts":
      await store.appendQuestionAttempt(
        {
          id: String(row.id),
          sessionId: String(row.session_id),
          moduleId: String(row.module_id),
          questionId: String(row.question_id),
          selectedOption: Number(row.selected_option),
          isCorrect: Boolean(row.is_correct),
          answeredAt: String(row.answered_at),
        },
        { fromSync: true }
      );
      return;
    case "review_items":
      await store.upsertReviewItem(
        {
          id: String(row.id),
          itemType: row.item_type as ReviewItemType,
          itemId: String(row.item_id),
          subjectId: String(row.subject_id),
          moduleId: row.module_id ? String(row.module_id) : null,
          frontOverride: row.front_override ? String(row.front_override) : null,
          backOverride: row.back_override ? String(row.back_override) : null,
          repetitions: Number(row.repetitions ?? 0),
          intervalDays: Number(row.interval_days ?? 1),
          easeFactor: Number(row.ease_factor ?? 2.5),
          dueAt: String(row.due_at),
          lastRating: row.last_rating as ReviewRating,
          updatedAt: String(row.updated_at),
          deletedAt: row.deleted_at ? String(row.deleted_at) : null,
        },
        { fromSync: true }
      );
      return;
    case "solved_questions":
      await store.upsertSolvedQuestion(
        {
          id: String(row.id),
          subjectId: String(row.subject_id),
          userPrompt: String(row.user_prompt ?? ""),
          userNotes: String(row.user_notes ?? ""),
          extractedQuestion: String(row.extracted_question),
          directAnswer: String(row.direct_answer),
          confidence: (row.confidence as "alta" | "media" | "baixa") ?? "media",
          steps: (row.steps_json as string[]) ?? [],
          trapOrRule: String(row.trap_or_rule ?? ""),
          savedAsFlashcard: Boolean(row.saved_as_flashcard),
          createdAt: String(row.created_at),
          updatedAt: String(row.updated_at),
          deletedAt: row.deleted_at ? String(row.deleted_at) : null,
        },
        { fromSync: true }
      );
      return;
  }
}

export function createSupabaseSyncTransport(
  client: SupabaseClient,
  options?: SupabaseSyncTransportOptions
): CloudSyncTransport {
  const pageSize = Math.max(
    1,
    Math.min(1000, Math.floor(options?.pageSize ?? DEFAULT_PULL_PAGE_SIZE))
  );

  return {
    async upsertRows(table, rows) {
      if (rows.length === 0) return;
      const { error } = await client.from(table).upsert(rows, {
        onConflict: CONFLICT_KEY[table],
      });
      if (error) {
        throw new Error(`Sync push failed (${table}): ${error.message}`);
      }
    },
    async pullSince(table, userId, cursorIso) {
      const tieBreaker = TIE_BREAKER_COLUMN[table];
      const collected: Record<string, unknown>[] = [];
      const indexByKey = new Map<string, number>();

      const baseFilter = () => client.from(table).select("*").eq("user_id", userId);
      type FilterQuery = ReturnType<typeof baseFilter>;

      const executeOrderedPage = async (query: FilterQuery): Promise<Record<string, unknown>[]> => {
        const { data, error } = await query
          .order("synced_at", { ascending: true })
          .order(tieBreaker, { ascending: true })
          .limit(pageSize);
        if (error) {
          throw new Error(`Sync pull failed (${table}): ${error.message}`);
        }
        return (data as Record<string, unknown>[]) ?? [];
      };

      const appendPage = (page: Record<string, unknown>[]) => {
        for (const row of page) {
          const rawKey = row[tieBreaker];
          const rowKey =
            rawKey !== undefined && rawKey !== null ? String(rawKey) : `idx:${collected.length}`;
          const existingIdx = indexByKey.get(rowKey);
          if (existingIdx !== undefined) {
            collected[existingIdx] = row;
          } else {
            indexByKey.set(rowKey, collected.length);
            collected.push(row);
          }
        }
      };

      // Releitura inclusiva (.gte) da marca persistida no início do pull para capturar empates no limite.
      let page = await executeOrderedPage(
        cursorIso ? baseFilter().gte("synced_at", cursorIso) : baseFilter()
      );
      if (page.length === 0) {
        return collected;
      }
      appendPage(page);

      // Avança por posição ordenada (synced_at, tieBreaker) até esgotar os resultados,
      // sem depender de offset nem encerrar cedo se o servidor impuser teto abaixo de pageSize.
      while (page.length > 0) {
        const tail = page[page.length - 1];
        const lastTsRaw = tail.synced_at ?? tail[CURSOR_COLUMN[table]];
        const lastKeyRaw = tail[tieBreaker];
        if (!lastTsRaw || lastKeyRaw === undefined || lastKeyRaw === null) {
          break;
        }
        const lastTs = String(lastTsRaw);
        let lastKey = String(lastKeyRaw);

        // Primeiro drena o restante do mesmo instante usando filtros parametrizados (.eq/.gt),
        // evitando interpolar IDs textuais livres em filtro .or() textual.
        while (true) {
          const sameTsPage = await executeOrderedPage(
            baseFilter().eq("synced_at", lastTs).gt(tieBreaker, lastKey)
          );
          if (sameTsPage.length === 0) {
            break;
          }
          appendPage(sameTsPage);
          const nextKeyRaw = sameTsPage[sameTsPage.length - 1][tieBreaker];
          if (nextKeyRaw === undefined || nextKeyRaw === null || String(nextKeyRaw) === lastKey) {
            break;
          }
          lastKey = String(nextKeyRaw);
        }

        // Em seguida busca linhas com synced_at estritamente posterior ao último instante lido.
        const nextPage = await executeOrderedPage(baseFilter().gt("synced_at", lastTs));
        if (nextPage.length === 0) {
          break;
        }
        appendPage(nextPage);
        page = nextPage;
      }

      return collected;
    },
  };
}

/**
 * Sincroniza mutações locais (outbox) e alterações remotas com cursor isolado por tabela
 * e paginação por posição ordenada `(synced_at, chave)` no Supabase.
 *
 * Limite remanescente documentado:
 * como o trigger `set_synced_at()` do PostgreSQL usa `now()` (início da transação),
 * commits que venham a se tornar visíveis com `synced_at` estritamente abaixo da marca
 * já avançada/persistida para a própria tabela (ex.: transação longa iniciada antes que
 * comita após outro registro mais novo) não são alcançados sem uma sequência monotônica
 * de commit no servidor.
 */
export async function syncWithCloud(
  store: LocalStore,
  transport: CloudSyncTransport,
  userId: string
): Promise<SyncResult> {
  try {
    const outbox = await store.readOutbox();
    let pushed = 0;

    for (const table of PUSH_ORDER) {
      const matching = outbox.filter((entry) => entry.table === table);
      if (matching.length === 0) continue;
      const rows = matching.map((entry) => toCloudRow(table, entry.payload, userId));
      await transport.upsertRows(table, rows);
      await store.ackOutbox(matching.map((e) => e.id));
      pushed += matching.length;
    }

    const legacyCursor = await store.getSyncCursor();
    const tableCursors = await store.getSyncCursors();
    let pulled = 0;

    for (const table of PUSH_ORDER) {
      const hasTableCursor = Object.prototype.hasOwnProperty.call(tableCursors, table);
      // Contas com apenas o cursor global legado ainda não possuem entrada em `tableCursors`;
      // cada tabela reconcilia a partir de `null` preservando histórico local e outbox.
      const tableCursor = hasTableCursor ? (tableCursors[table] ?? null) : null;
      const rows = await transport.pullSince(table, userId, tableCursor);
      const fallbackCol = CURSOR_COLUMN[table];

      let maxTimestamp: string | null = tableCursor;
      let maxTimeNs: bigint | null = tableCursor ? parseTimestampNs(tableCursor) : null;

      for (const row of rows) {
        await applyPulledRow(store, table, row);
        pulled += 1;
        const tsRaw = row.synced_at ?? row[fallbackCol];
        if (tsRaw) {
          const ts = String(tsRaw);
          const tsNs = parseTimestampNs(ts);
          if (tsNs !== null && (maxTimeNs === null || tsNs > maxTimeNs)) {
            maxTimeNs = tsNs;
            maxTimestamp = ts;
          }
        }
      }

      if (!hasTableCursor || maxTimestamp !== tableCursor) {
        await store.setTableSyncCursor(table, maxTimestamp);
      }
    }

    if (legacyCursor !== null) {
      await store.clearLegacySyncCursor();
    }

    const syncedAt = new Date().toISOString();
    return { ok: true, pushed, pulled, syncedAt };
  } catch (err) {
    return {
      ok: false,
      pushed: 0,
      pulled: 0,
      syncedAt: null,
      error: err instanceof Error ? err.message : "Erro ao sincronizar.",
    };
  }
}
