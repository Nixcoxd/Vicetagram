-- Extend call outcomes without changing existing call rows or participant RLS.
alter table public.call_signals
  drop constraint if exists call_signals_status_check;

alter table public.call_signals
  add constraint call_signals_status_check
  check (status = any (array[
    'ringing'::text,
    'accepted'::text,
    'declined'::text,
    'ended'::text,
    'missed'::text,
    'cancelled'::text,
    'failed'::text
  ]));

create index if not exists call_signals_caller_recent_idx
  on public.call_signals (caller_id, created_at desc);
create index if not exists call_signals_callee_recent_idx
  on public.call_signals (callee_id, created_at desc);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'call_signals'
  ) then
    alter publication supabase_realtime add table public.call_signals;
  end if;
end
$$;
