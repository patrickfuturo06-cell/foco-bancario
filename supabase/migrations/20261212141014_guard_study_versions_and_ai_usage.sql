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

-- A reserva é consumida antes da chamada externa, inclusive se o provedor falhar.
-- A identidade vem da sessão e as políticas da tabela permanecem em vigor.
create or replace function public.reserve_ai_call(p_limit integer, p_endpoint text)
returns integer
language plpgsql volatile security invoker
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  day_start timestamptz;
  consumed integer;
begin
  if actor is null or p_limit is null or p_limit < 1 then
    raise exception 'Invalid reservation';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(actor::text, 0));
  day_start := date_trunc('day',clock_timestamp(),'UTC');
  select count(*) into consumed from public.ai_usage_logs
    where user_id = actor and created_at >= day_start;
  if consumed >= p_limit then return -1; end if;
  insert into public.ai_usage_logs (user_id,endpoint,created_at)
    values (actor,p_endpoint,clock_timestamp());
  return p_limit-consumed-1;
end;
$$;

revoke all on function public.reserve_ai_call(integer,text) from public, anon;
grant execute on function public.reserve_ai_call(integer,text) to authenticated;
revoke update, delete, truncate on public.ai_usage_logs from public, anon, authenticated;
grant select, insert on public.ai_usage_logs to authenticated;
