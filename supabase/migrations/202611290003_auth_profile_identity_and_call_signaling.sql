-- Keep Auth identity and application profile identity in sync for all new signups.
create or replace function public.handle_new_vicetagram_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  chosen_handle text;
begin
  chosen_handle := coalesce(
    nullif(new.raw_user_meta_data ->> 'player_id', ''),
    split_part(new.email, '@', 1)
  );
  insert into public.profiles (
    id, user_id, username, player_id, display_name, account_type,
    email, auth_user_id, created_at
  )
  values (
    new.id, new.id::text, chosen_handle, chosen_handle,
    coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), chosen_handle),
    coalesce(new.raw_user_meta_data ->> 'account_type', 'cuenta básica'),
    lower(trim(new.email)), new.id, now()
  )
  on conflict (id) do update
    set email = excluded.email,
        auth_user_id = excluded.auth_user_id,
        player_id = coalesce(public.profiles.player_id, excluded.player_id),
        username = coalesce(public.profiles.username, excluded.username),
        display_name = coalesce(public.profiles.display_name, excluded.display_name),
        account_type = coalesce(public.profiles.account_type, excluded.account_type);
  return new;
end;
$$;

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
create index if not exists call_signals_callee_status_created_idx on public.call_signals (callee_id, status, created_at desc);
create index if not exists call_signals_caller_created_idx on public.call_signals (caller_id, created_at desc);
alter table public.call_signals enable row level security;
drop policy if exists call_signals_read_participant on public.call_signals;
create policy call_signals_read_participant on public.call_signals for select to authenticated using (
  exists (select 1 from public.profiles p where p.auth_user_id = (select auth.uid()) and p.player_id in (caller_id, callee_id))
);
drop policy if exists call_signals_insert_caller on public.call_signals;
create policy call_signals_insert_caller on public.call_signals for insert to authenticated with check (
  status = 'ringing' and exists (select 1 from public.profiles p where p.auth_user_id = (select auth.uid()) and p.player_id = caller_id)
);
drop policy if exists call_signals_update_participant on public.call_signals;
create policy call_signals_update_participant on public.call_signals for update to authenticated
using (exists (select 1 from public.profiles p where p.auth_user_id = (select auth.uid()) and p.player_id in (caller_id, callee_id)))
with check (exists (select 1 from public.profiles p where p.auth_user_id = (select auth.uid()) and p.player_id in (caller_id, callee_id)));
grant select, insert, update on public.call_signals to authenticated;
