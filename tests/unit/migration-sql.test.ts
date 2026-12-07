import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const MIGRATION_PATH = path.resolve(
  process.cwd(),
  "supabase/migrations/20261204120000_foco_bancario_init.sql"
);

describe("Migration Supabase (RLS e tombstones)", () => {
  it("cria as 9 tabelas, habilita RLS com (select auth.uid()) = user_id e inclui deleted_at nas tabelas deletáveis", () => {
    const sql = fs.readFileSync(MIGRATION_PATH, "utf8");
    const tables = [
      "user_settings",
      "study_sessions",
      "study_time_slices",
      "question_attempts",
      "review_items",
      "solved_questions",
      "custom_tracks",
      "custom_modules",
      "ai_usage_logs",
    ];

    for (const table of tables) {
      expect(sql).toMatch(new RegExp(`create\\s+table\\s+if\\s+not\\s+exists\\s+public\\.${table}`, "i"));
      expect(sql).toMatch(
        new RegExp(`alter\\s+table\\s+public\\.${table}\\s+enable\\s+row\\s+level\\s+security`, "i")
      );
      expect(sql).toMatch(
        new RegExp(`on\\s+public\\.${table}[\\s\\S]*?\\(select\\s+auth\\.uid\\(\\)\\)\\s*=\\s*user_id`, "i")
      );
    }

    const softDeletable = ["review_items", "solved_questions", "custom_tracks", "custom_modules"];
    for (const table of softDeletable) {
      const match = sql.match(
        new RegExp(`create\\s+table\\s+if\\s+not\\s+exists\\s+public\\.${table}\\s*\\(([\\s\\S]*?)\\);`, "i")
      );
      expect(match?.[1]).toMatch(/deleted_at\s+timestamptz/i);
    }

    // Important #2: synced_at server arrival timestamp + trigger on all 8 syncable tables
    expect(sql).toMatch(/create\s+or\s+replace\s+function\s+public\.set_synced_at/i);
    const syncable = tables.filter((t) => t !== "ai_usage_logs");
    for (const table of syncable) {
      const match = sql.match(
        new RegExp(`create\\s+table\\s+if\\s+not\\s+exists\\s+public\\.${table}\\s*\\(([\\s\\S]*?)\\);`, "i")
      );
      expect(match?.[1]).toMatch(/synced_at\s+timestamptz/i);
      expect(sql).toMatch(new RegExp(`create\\s+trigger\\s+trg_${table}_synced_at`, "i"));
    }
  });
});
