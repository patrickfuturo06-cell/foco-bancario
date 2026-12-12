import { z } from "zod";

export const SubjectColorTokenSchema = z.enum([
  "orange",
  "amber",
  "stone",
  "emerald",
  "sky",
  "violet",
]);
export type SubjectColorToken = z.infer<typeof SubjectColorTokenSchema>;

export const SubjectSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(2),
  weight: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  colorToken: SubjectColorTokenSchema,
});
export type Subject = z.infer<typeof SubjectSchema>;

export const TrackSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(2),
  description: z.string(),
  source: z.enum(["curated", "custom"]),
  subjects: z.array(SubjectSchema).min(1),
});
export type Track = z.infer<typeof TrackSchema>;

export const TheoryCardSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(2),
  body: z.string().min(10).max(520),
  examTrap: z.string().min(5),
});
export type TheoryCard = z.infer<typeof TheoryCardSchema>;

export const QuestionSchema = z.object({
  id: z.string().min(1),
  statement: z.string().min(10),
  options: z.tuple([z.string().min(1), z.string().min(1), z.string().min(1), z.string().min(1), z.string().min(1)]),
  correctIndex: z.number().int().min(0).max(4),
  explanation: z.string().min(10),
});
export type Question = z.infer<typeof QuestionSchema>;

export const FlashcardSchema = z.object({
  id: z.string().min(1),
  front: z.string().min(3),
  back: z.string().min(3),
});
export type Flashcard = z.infer<typeof FlashcardSchema>;

const VideoLessonSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  channel: z.string().min(1),
  youtubeId: z.string().regex(/^[a-zA-Z0-9_-]{11}$/),
  durationMinutes: z.number().positive(),
  focusNote: z.string().min(1),
});
export type VideoLesson = z.infer<typeof VideoLessonSchema>;

export const ModuleSchema = z.object({
  id: z.string().min(1),
  trackId: z.string().min(1),
  subjectId: z.string().min(1),
  title: z.string().min(3),
  order: z.number().int().min(1),
  source: z.enum(["curated", "ai_generated", "manual"]),
  videoLessons: z.array(VideoLessonSchema).optional(),
  theoryCards: z.array(TheoryCardSchema).min(2).max(5),
  questions: z.array(QuestionSchema).min(3).max(10),
  flashcards: z.array(FlashcardSchema).min(3).max(8),
});
export type Module = z.infer<typeof ModuleSchema>;

export const BlockDurationSchema = z.union([
  z.literal(15),
  z.literal(20),
  z.literal(25),
  z.literal(30),
]);
export type BlockDuration = z.infer<typeof BlockDurationSchema>;

export interface UserSettings {
  dailyGoalMinutes: number;
  blockDurationMinutes: BlockDuration;
  activeTrackId: string;
  theme: "light" | "dark";
  updatedAt: string;
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  dailyGoalMinutes: 120,
  blockDurationMinutes: 20,
  activeTrackId: "bancario-comercial",
  theme: "dark",
  updatedAt: "2026-12-04T00:00:00.000Z",
};

export type SessionStage = "theory" | "questions" | "flashcards";
export type SessionStatus = "in_progress" | "completed" | "abandoned";
export type SessionType = "module" | "review_mix";

export interface SessionItemSnapshot {
  theoryCardIds: string[];
  questionIds: string[];
  flashcardIds: string[];
}

export interface StudySession {
  id: string;
  sessionType: SessionType;
  trackId: string;
  subjectId: string;
  moduleId: string | null;
  status: SessionStatus;
  targetMinutes: BlockDuration;
  activeSeconds: number;
  currentStage: SessionStage;
  stageIndex: number;
  itemSnapshot: SessionItemSnapshot;
  startedAt: string;
  completedAt: string | null;
  updatedAt: string;
}

export interface StudyTimeSlice {
  id: string;
  sourceType: "block" | "review";
  sessionId: string | null;
  studyDate: string; // YYYY-MM-DD local
  activeSeconds: number;
  createdAt: string;
}

export interface QuestionAttempt {
  id: string;
  sessionId: string;
  moduleId: string;
  questionId: string;
  selectedOption: number;
  isCorrect: boolean;
  answeredAt: string;
}

export type ReviewRating = "again" | "hard" | "easy";
export type ReviewItemType = "flashcard" | "question" | "solved_question";

export interface ReviewItem {
  id: string; // `${itemType}:${itemId}`
  itemType: ReviewItemType;
  itemId: string;
  subjectId: string;
  moduleId: string | null;
  frontOverride: string | null;
  backOverride: string | null;
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  dueAt: string;
  lastRating: ReviewRating;
  updatedAt: string;
  deletedAt: string | null;
}

export interface SolvedQuestion {
  id: string;
  subjectId: string;
  userPrompt: string;
  userNotes: string;
  extractedQuestion: string;
  directAnswer: string;
  confidence: "alta" | "media" | "baixa";
  steps: string[];
  trapOrRule: string;
  savedAsFlashcard: boolean;
  localThumbnailDataUrl?: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface CustomTrackRecord {
  id: string;
  name: string;
  description: string;
  subjects: Subject[];
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface CustomModuleRecord {
  id: string;
  trackId: string;
  subjectId: string;
  title: string;
  source: "ai_generated" | "manual";
  content: Module;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export type SyncableTable =
  | "user_settings"
  | "custom_tracks"
  | "custom_modules"
  | "study_sessions"
  | "study_time_slices"
  | "question_attempts"
  | "review_items"
  | "solved_questions";

export interface OutboxEntry {
  id: string;
  table: SyncableTable;
  entityId: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

export type SyncStateKind = "local" | "offline" | "syncing" | "synced" | "pending" | "error";

export interface SyncStatus {
  state: SyncStateKind;
  pendingCount: number;
  lastSyncedAt: string | null;
  lastError: string | null;
}

export const SolvedQuestionResponseSchema = z.object({
  extractedQuestion: z.string().min(3),
  directAnswer: z.string().min(1),
  confidence: z.enum(["alta", "media", "baixa"]),
  steps: z.array(z.string().min(2)).min(1).max(8),
  trapOrRule: z.string().min(5),
  suggestedFlashcard: z.object({
    front: z.string().min(3),
    back: z.string().min(3),
  }),
});
export type SolvedQuestionResponse = z.infer<typeof SolvedQuestionResponseSchema>;

export const ExplainErrorResponseSchema = z.object({
  trap: z.string().min(5),
  rule: z.string().min(5),
  quickExample: z.string().min(5),
});
export type ExplainErrorResponse = z.infer<typeof ExplainErrorResponseSchema>;

export const ExplainErrorRequestSchema = z.object({
  statement: z.string().min(3),
  selectedOption: z.string().min(1),
  correctOption: z.string().min(1),
  explanation: z.string().min(2),
  subjectName: z.string().optional(),
});

export const GenerateModuleRequestSchema = z.object({
  trackId: z.string().min(1),
  subjectId: z.string().min(1),
  subjectName: z.string().min(2),
  topic: z.string().min(3).max(160),
  order: z.number().int().min(1).optional(),
});
