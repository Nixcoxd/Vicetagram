create table if not exists public.call_signals (
  id uuid primary key default gen_random_uuid(),
  caller_id text not null,
  callee_id text not null,
  call_type text not null check (call_type in ('audio', 'video')),
  status text not null default 'ringing' check (status in ('ringing', 'accepted', 'declined', 'ended')),
  offer_sdp jsonb,
  answer_sdp jsonb,
  caller_candidates jsonb not null default '[]'::jsonb,
  callee_candidates jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint call_signals_distinct_participants check (caller_id <> callee_id)
);

create index if not exists call_signals_callee_status_created_idx
  on public.call_signals (callee_id, status, created_at desc);
create index if not exists call_signals_caller_created_idx
  on public.call_signals (caller_id, created_at desc);

alter table public.call_signals enable row level security;

drop policy if exists call_signals_read_participant on public.call_signals;
create policy call_signals_read_participant
  on public.call_signals for select to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.player_id in (caller_id, callee_id)
    )
  );

drop policy if exists call_signals_insert_caller on public.call_signals;
create policy call_signals_insert_caller
  on public.call_signals for insert to authenticated
  with check (
    status = 'ringing'
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.player_id = caller_id
    )
  );

drop policy if exists call_signals_update_participant on public.call_signals;
create policy call_signals_update_participant
  on public.call_signals for update to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.player_id in (caller_id, callee_id)
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.player_id in (caller_id, callee_id)
    )
  );

grant select, insert, update on public.call_signals to authenticated;