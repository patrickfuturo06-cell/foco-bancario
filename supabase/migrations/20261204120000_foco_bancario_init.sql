-- Foco Bancário — Initial Schema (Personal Study App, Local-First + Supabase Sync)
-- Security: RLS enabled on all 9 tables, strict (select auth.uid()) = user_id ownership, anon revoked.
-- Sync cursor: server-stamped synced_at via trigger prevents losing offline edits/tombstones across devices.

create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  daily_goal_minutes integer not null default 120 check (daily_goal_minutes between 15 and 480),
  block_duration_minutes integer not null default 20 check (block_duration_minutes in (15, 20, 25, 30)),
  active_track_id text not null default 'bancario-comercial',
  theme text not null default 'light' check (theme in ('light', 'dark')),
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now()
);

create table if not exists public.custom_tracks (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text not null default '',
  subjects_json jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  synced_at timestamptz not null default now()
);

create table if not exists public.custom_modules (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  track_id text not null,
  subject_id text not null,
  title text not null,
  source text not null check (source in ('ai_generated', 'manual')),
  content_json jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  synced_at timestamptz not null default now()
);

create table if not exists public.study_sessions (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  session_type text not null check (session_type in ('module', 'review_mix')),
  track_id text not null,
  subject_id text not null,
  module_id text,
  status text not null check (status in ('in_progress', 'completed', 'abandoned')),
  target_minutes integer not null check (target_minutes in (15, 20, 25, 30)),
  active_seconds integer not null default 0 check (active_seconds >= 0),
  current_stage text not null check (current_stage in ('theory', 'questions', 'flashcards')),
  stage_index integer not null default 0 check (stage_index >= 0),
  item_snapshot_json jsonb not null,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now()
);

create table if not exists public.study_time_slices (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  source_type text not null check (source_type in ('block', 'review')),
  session_id text,
  study_date date not null,
  active_seconds integer not null check (active_seconds > 0),
  created_at timestamptz not null default now(),
  synced_at timestamptz not null default now()
);

create table if not exists public.question_attempts (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id text not null,
  module_id text not null,
  question_id text not null,
  selected_option integer not null check (selected_option between 0 and 4),
  is_correct boolean not null,
  answered_at timestamptz not null default now(),
  synced_at timestamptz not null default now()
);

create table if not exists public.review_items (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  item_type text not null check (item_type in ('flashcard', 'question', 'solved_question')),
  item_id text not null,
  subject_id text not null,
  module_id text,
  front_override text,
  back_override text,
  repetitions integer not null default 0 check (repetitions >= 0),
  interval_days integer not null default 1 check (interval_days >= 1),
  ease_factor numeric(4,2) not null default 2.50,
  due_at timestamptz not null,
  last_rating text not null check (last_rating in ('again', 'hard', 'easy')),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  synced_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.solved_questions (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id text not null,
  user_prompt text not null default '',
  user_notes text not null default '',
  extracted_question text not null,
  direct_answer text not null,
  confidence text not null check (confidence in ('alta', 'media', 'baixa')),
  steps_json jsonb not null,
  trap_or_rule text not null,
  saved_as_flashcard boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  synced_at timestamptz not null default now()
);

create table if not exists public.ai_usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null,
  created_at timestamptz not null default now()
);

-- Server-side arrival timestamp trigger for reliable multi-device offline sync
create or replace function public.set_synced_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.synced_at := now();
  return new;
end;
$$;

drop trigger if exists trg_user_settings_synced_at on public.user_settings;
create trigger trg_user_settings_synced_at before insert or update on public.user_settings for each row execute function public.set_synced_at();

drop trigger if exists trg_custom_tracks_synced_at on public.custom_tracks;
create trigger trg_custom_tracks_synced_at before insert or update on public.custom_tracks for each row execute function public.set_synced_at();

drop trigger if exists trg_custom_modules_synced_at on public.custom_modules;
create trigger trg_custom_modules_synced_at before insert or update on public.custom_modules for each row execute function public.set_synced_at();

drop trigger if exists trg_study_sessions_synced_at on public.study_sessions;
create trigger trg_study_sessions_synced_at before insert or update on public.study_sessions for each row execute function public.set_synced_at();

drop trigger if exists trg_study_time_slices_synced_at on public.study_time_slices;
create trigger trg_study_time_slices_synced_at before insert or update on public.study_time_slices for each row execute function public.set_synced_at();

drop trigger if exists trg_question_attempts_synced_at on public.question_attempts;
create trigger trg_question_attempts_synced_at before insert or update on public.question_attempts for each row execute function public.set_synced_at();

drop trigger if exists trg_review_items_synced_at on public.review_items;
create trigger trg_review_items_synced_at before insert or update on public.review_items for each row execute function public.set_synced_at();

drop trigger if exists trg_solved_questions_synced_at on public.solved_questions;
create trigger trg_solved_questions_synced_at before insert or update on public.solved_questions for each row execute function public.set_synced_at();

-- Indexes for incremental sync (by synced_at) and daily aggregation
create index if not exists idx_user_settings_synced on public.user_settings (user_id, synced_at);
create index if not exists idx_custom_tracks_user_synced on public.custom_tracks (user_id, synced_at);
create index if not exists idx_custom_modules_user_synced on public.custom_modules (user_id, synced_at);
create index if not exists idx_study_sessions_user_synced on public.study_sessions (user_id, synced_at);
create index if not exists idx_study_time_slices_user_synced on public.study_time_slices (user_id, synced_at);
create index if not exists idx_study_time_slices_user_date on public.study_time_slices (user_id, study_date, created_at);
create index if not exists idx_question_attempts_user_synced on public.question_attempts (user_id, synced_at);
create index if not exists idx_review_items_user_synced on public.review_items (user_id, synced_at);
create index if not exists idx_solved_questions_user_synced on public.solved_questions (user_id, synced_at);
create index if not exists idx_ai_usage_logs_user_created on public.ai_usage_logs (user_id, created_at);

-- Enable Row Level Security on all 9 tables
alter table public.user_settings enable row level security;
alter table public.custom_tracks enable row level security;
alter table public.custom_modules enable row level security;
alter table public.study_sessions enable row level security;
alter table public.study_time_slices enable row level security;
alter table public.question_attempts enable row level security;
alter table public.review_items enable row level security;
alter table public.solved_questions enable row level security;
alter table public.ai_usage_logs enable row level security;

-- Revoke anonymous access explicitly
revoke all on public.user_settings from anon;
revoke all on public.custom_tracks from anon;
revoke all on public.custom_modules from anon;
revoke all on public.study_sessions from anon;
revoke all on public.study_time_slices from anon;
revoke all on public.question_attempts from anon;
revoke all on public.review_items from anon;
revoke all on public.solved_questions from anon;
revoke all on public.ai_usage_logs from anon;

-- Strict per-user ownership policies
drop policy if exists "user_settings_owner" on public.user_settings;
create policy "user_settings_owner" on public.user_settings
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "custom_tracks_owner" on public.custom_tracks;
create policy "custom_tracks_owner" on public.custom_tracks
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "custom_modules_owner" on public.custom_modules;
create policy "custom_modules_owner" on public.custom_modules
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "study_sessions_owner" on public.study_sessions;
create policy "study_sessions_owner" on public.study_sessions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "study_time_slices_owner" on public.study_time_slices;
create policy "study_time_slices_owner" on public.study_time_slices
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "question_attempts_owner" on public.question_attempts;
create policy "question_attempts_owner" on public.question_attempts
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "review_items_owner" on public.review_items;
create policy "review_items_owner" on public.review_items
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "solved_questions_owner" on public.solved_questions;
create policy "solved_questions_owner" on public.solved_questions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "ai_usage_logs_owner" on public.ai_usage_logs;
create policy "ai_usage_logs_owner" on public.ai_usage_logs
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
