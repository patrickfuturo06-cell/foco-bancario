-- A linha existente já está bloqueada pelo ON CONFLICT DO UPDATE.
-- Conservar o conteúdo vencedor e renovar o cursor para o aparelho atrasado.
create or replace function public.set_synced_at()
returns trigger
language plpgsql security invoker
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and tg_table_name in (
    'user_settings','custom_tracks','custom_modules','study_sessions','review_items','solved_questions'
  ) then
    if new.updated_at < old.updated_at or
       (new.updated_at = old.updated_at and to_jsonb(old)->>'deleted_at' is not null) then
      new := old;
    elsif tg_table_name = 'study_sessions' then
      if old.status = 'completed' and new.status <> 'completed' then
        new := old;
      end if;
    end if;
  end if;
  new.synced_at := clock_timestamp();
  return new;
end;
$$;

-- Compartilhar a cota original com o Professor sem zerar o histórico.
create or replace function public.reserve_ai_quota(p_endpoint text, p_limit integer)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  requesting_user uuid := auth.uid();
  reserved_at timestamptz;
  utc_start timestamptz;
  used_count bigint;
begin
  if requesting_user is null then
    raise exception using errcode = '42501', message = 'Authentication required';
  end if;
  if p_endpoint is null or p_endpoint not in ('solve-question', 'explain-error', 'generate-module', 'tutor')
     or p_limit is null or p_limit < 1 or p_limit > 50 then
    raise exception using errcode = '22023', message = 'Invalid quota reservation parameters';
  end if;
  if pg_catalog.current_setting('transaction_isolation') <> 'read committed' then
    raise exception using errcode = '25000', message = 'Quota reservations require read committed isolation';
  end if;

  -- The lock spans every AI route for this user and remains held until commit.
  -- Read the clock and count only after acquiring it, including at UTC midnight.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('foco-bancario:ai-quota:' || requesting_user::text, 0)
  );
  reserved_at := pg_catalog.clock_timestamp();
  utc_start := pg_catalog.date_trunc('day', reserved_at, 'UTC');

  select count(*) into used_count
  from public.ai_usage_logs
  where user_id = requesting_user
    and created_at >= utc_start
    and created_at < utc_start + interval '24 hours';

  if used_count >= p_limit then
    return pg_catalog.jsonb_build_object('ok', false, 'remaining', 0);
  end if;

  insert into public.ai_usage_logs (user_id, endpoint, created_at)
  values (requesting_user, p_endpoint, reserved_at);

  return pg_catalog.jsonb_build_object('ok', true, 'remaining', p_limit - used_count - 1);
end;
$$;

revoke all on function public.reserve_ai_quota(text, integer) from public, anon, authenticated;
grant execute on function public.reserve_ai_quota(text, integer) to authenticated;
