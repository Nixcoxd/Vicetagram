-- Vicetagram 2.0: persistent user blocks and abuse reports.
-- Prepared for manual application after migrations 001-008; NOT executed by the assistant.

create table if not exists public.user_blocks (
  blocker_player text not null,
  blocked_player text not null,
  created_at timestamptz not null default now(),
  primary key (blocker_player, blocked_player),
  check (blocker_player <> blocked_player)
);

alter table public.user_blocks enable row level security;
revoke all on table public.user_blocks from public, anon, authenticated;
grant select, delete on table public.user_blocks to authenticated;
grant insert (blocker_player, blocked_player) on table public.user_blocks to authenticated;

drop policy if exists user_blocks_select_self on public.user_blocks;
drop policy if exists user_blocks_insert_self on public.user_blocks;
drop policy if exists user_blocks_delete_self on public.user_blocks;

create policy user_blocks_select_self
on public.user_blocks
for select to authenticated
using (blocker_player = public.current_vicetagram_player_id());

create policy user_blocks_insert_self
on public.user_blocks
for insert to authenticated
with check (
  blocker_player = public.current_vicetagram_player_id()
  and blocker_player <> blocked_player
  and length(trim(blocked_player)) > 0
  and exists (
    select 1 from public.profiles p
    where p.player_id = public.current_vicetagram_player_id()
      and coalesce(p.is_banned, false) = false
  )
);

create policy user_blocks_delete_self
on public.user_blocks
for delete to authenticated
using (blocker_player = public.current_vicetagram_player_id());

create index if not exists user_blocks_blocked_player_idx
  on public.user_blocks (blocked_player, blocker_player);

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.is_vicetagram_blocked(p_other_player_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_blocks b
    where (b.blocker_player = public.current_vicetagram_player_id() and b.blocked_player = p_other_player_id)
       or (b.blocker_player = p_other_player_id and b.blocked_player = public.current_vicetagram_player_id())
  )
$$;

revoke all on function private.is_vicetagram_blocked(text) from public, anon;
grant execute on function private.is_vicetagram_blocked(text) to authenticated;

create table if not exists public.user_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_player text not null,
  reported_player text not null,
  reason text not null check (reason in ('spam', 'harassment', 'impersonation', 'inappropriate_content', 'cheating', 'other')),
  details text,
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  check (reporter_player <> reported_player),
  check (details is null or char_length(details) <= 1000)
);

alter table public.user_reports enable row level security;
revoke all on table public.user_reports from public, anon, authenticated;
grant select, insert (reporter_player, reported_player, reason, details)
  on table public.user_reports to authenticated;

drop policy if exists user_reports_select_own on public.user_reports;
drop policy if exists user_reports_insert_own on public.user_reports;

create policy user_reports_select_own
on public.user_reports
for select to authenticated
using (reporter_player = public.current_vicetagram_player_id());

create policy user_reports_insert_own
on public.user_reports
for insert to authenticated
with check (
  reporter_player = public.current_vicetagram_player_id()
  and reporter_player <> reported_player
  and exists (
    select 1 from public.profiles p
    where p.player_id = reporter_player
      and coalesce(p.is_banned, false) = false
  )
  and length(trim(reported_player)) > 0
);

create index if not exists user_reports_created_idx
  on public.user_reports (created_at desc);
create index if not exists user_reports_target_idx
  on public.user_reports (reported_player, created_at desc);

-- Block relationships in both directions for profile, post, story and media access.
create or replace function public.can_view_vicetagram_profile(p_target_player_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$$
  select exists (
    select 1
    from public.profiles p
    where p.player_id = p_target_player_id
      and coalesce(p.is_banned, false) = false
      and not private.is_vicetagram_blocked(p.player_id)
      and (
        coalesce(p.is_private, false) = false
        or p.player_id = public.current_vicetagram_player_id()
        or exists (
          select 1
          from public.friend_requests fr
          where fr.from_player = public.current_vicetagram_player_id()
            and fr.to_player = p.player_id
            and fr.status = 'accepted'
        )
      )
  )
$$;

revoke all on function public.can_view_vicetagram_profile(text) from public, anon;
grant execute on function public.can_view_vicetagram_profile(text) to authenticated;

drop policy if exists profiles_select_visible on public.profiles;
create policy profiles_select_visible
on public.profiles
for select to authenticated
using (
  (coalesce(is_banned, false) = false or player_id = public.current_vicetagram_player_id())
  and not private.is_vicetagram_blocked(profiles.player_id)
);

-- A block prevents follow requests and messaging in either direction.
drop policy if exists friend_requests_select_participant on public.friend_requests;
create policy friend_requests_select_participant
on public.friend_requests
for select to authenticated
using (
  (
    from_player = public.current_vicetagram_player_id()
    or to_player = public.current_vicetagram_player_id()
  )
  and not private.is_vicetagram_blocked(
    case
      when friend_requests.from_player = public.current_vicetagram_player_id() then friend_requests.to_player
      else friend_requests.from_player
    end
  )
);

drop policy if exists friend_requests_insert_requester on public.friend_requests;
create policy friend_requests_insert_requester
on public.friend_requests
for insert to authenticated
with check (
  from_player = public.current_vicetagram_player_id()
  and from_player <> to_player
  and status in ('pending', 'accepted')
  and not private.is_vicetagram_blocked(to_player)
  and exists (
    select 1 from public.profiles target
    where target.player_id = to_player
      and coalesce(target.is_banned, false) = false
  )
  and exists (
    select 1 from public.profiles requester
    where requester.player_id = public.current_vicetagram_player_id()
      and coalesce(requester.is_banned, false) = false
  )
);

drop policy if exists friend_requests_update_recipient on public.friend_requests;
create policy friend_requests_update_recipient
on public.friend_requests
for update to authenticated
using (
  to_player = public.current_vicetagram_player_id()
  and status = 'pending'
  and not private.is_vicetagram_blocked(
    case
      when friend_requests.from_player = public.current_vicetagram_player_id() then friend_requests.to_player
      else friend_requests.from_player
    end
  )
)
with check (
  to_player = public.current_vicetagram_player_id()
  and status in ('accepted', 'declined')
);

drop policy if exists call_signals_read_participant on public.call_signals;
create policy call_signals_read_participant
on public.call_signals
for select to authenticated
using (
  (caller_id = public.current_vicetagram_player_id() or callee_id = public.current_vicetagram_player_id())
  and not private.is_vicetagram_blocked(
    case
      when caller_id = public.current_vicetagram_player_id() then callee_id
      else caller_id
    end
  )
);

drop policy if exists call_signals_insert_caller on public.call_signals;
create policy call_signals_insert_caller
on public.call_signals
for insert to authenticated
with check (
  status = 'ringing'
  and caller_id = public.current_vicetagram_player_id()
  and caller_id <> callee_id
  and not private.is_vicetagram_blocked(callee_id)
  and offer_sdp is null
  and answer_sdp is null
  and coalesce(ice_candidates, '[]'::jsonb) = '[]'::jsonb
  and exists (
    select 1 from public.profiles p
    where p.player_id = caller_id
      and coalesce(p.is_banned, false) = false
  )
  and exists (
    select 1 from public.profiles p
    where p.player_id = callee_id
      and coalesce(p.is_banned, false) = false
  )
);

drop policy if exists call_signals_update_participant on public.call_signals;
create policy call_signals_update_participant
on public.call_signals
for update to authenticated
using (
  (caller_id = public.current_vicetagram_player_id() or callee_id = public.current_vicetagram_player_id())
  and not private.is_vicetagram_blocked(
    case
      when caller_id = public.current_vicetagram_player_id() then callee_id
      else caller_id
    end
  )
)
with check (
  (caller_id = public.current_vicetagram_player_id() or callee_id = public.current_vicetagram_player_id())
  and not private.is_vicetagram_blocked(
    case
      when caller_id = public.current_vicetagram_player_id() then callee_id
      else caller_id
    end
  )
);

drop policy if exists dm_participants_select on public.direct_messages;
create policy dm_participants_select
on public.direct_messages
for select to authenticated
using (
  (sender_id = public.current_vicetagram_player_id() or recipient_id = public.current_vicetagram_player_id())
  and not private.is_vicetagram_blocked(
    case
      when direct_messages.sender_id = public.current_vicetagram_player_id() then direct_messages.recipient_id
      else direct_messages.sender_id
    end
  )
);

drop policy if exists dm_sender_insert on public.direct_messages;
create policy dm_sender_insert
on public.direct_messages
for insert to authenticated
with check (
  sender_id = public.current_vicetagram_player_id()
  and not private.is_vicetagram_blocked(recipient_id)
  and exists (
    select 1 from public.profiles sender
    where sender.player_id = sender_id
      and coalesce(sender.is_banned, false) = false
  )
  and exists (
    select 1 from public.profiles recipient
    where recipient.player_id = recipient_id
      and coalesce(recipient.is_banned, false) = false
  )
);

drop policy if exists dm_participant_update on public.direct_messages;
create policy dm_participant_update
on public.direct_messages
for update to authenticated
using (
  (sender_id = public.current_vicetagram_player_id() or recipient_id = public.current_vicetagram_player_id())
  and not private.is_vicetagram_blocked(
    case
      when direct_messages.sender_id = public.current_vicetagram_player_id() then direct_messages.recipient_id
      else direct_messages.sender_id
    end
  )
)
with check (
  (sender_id = public.current_vicetagram_player_id() or recipient_id = public.current_vicetagram_player_id())
  and not private.is_vicetagram_blocked(
    case
      when direct_messages.sender_id = public.current_vicetagram_player_id() then direct_messages.recipient_id
      else direct_messages.sender_id
    end
  )
);

drop policy if exists dm_presence_select_participants on public.direct_message_presence;
create policy dm_presence_select_participants
on public.direct_message_presence
for select to authenticated
using (
  (sender_id = public.current_vicetagram_player_id() or recipient_id = public.current_vicetagram_player_id())
  and not private.is_vicetagram_blocked(
    case
      when direct_message_presence.sender_id = public.current_vicetagram_player_id() then direct_message_presence.recipient_id
      else direct_message_presence.sender_id
    end
  )
);

drop policy if exists dm_presence_insert_sender on public.direct_message_presence;
create policy dm_presence_insert_sender
on public.direct_message_presence
for insert to authenticated
with check (
  sender_id = public.current_vicetagram_player_id()
  and not private.is_vicetagram_blocked(recipient_id)
  and exists (
    select 1 from public.profiles sender
    where sender.player_id = sender_id
      and coalesce(sender.is_banned, false) = false
  )
  and exists (
    select 1 from public.profiles recipient
    where recipient.player_id = recipient_id
  )
);

drop policy if exists dm_presence_update_sender on public.direct_message_presence;
create policy dm_presence_update_sender
on public.direct_message_presence
for update to authenticated
using (
  sender_id = public.current_vicetagram_player_id()
  and not private.is_vicetagram_blocked(recipient_id)
)
with check (
  sender_id = public.current_vicetagram_player_id()
  and not private.is_vicetagram_blocked(recipient_id)
);

drop policy if exists dm_media_read_participant on storage.objects;
create policy dm_media_read_participant
on storage.objects
for select to authenticated
using (
  bucket_id = 'dm-media'
  and (
    (storage.foldername(name))[1] = public.current_vicetagram_player_id()
    or (storage.foldername(name))[2] = public.current_vicetagram_player_id()
  )
  and not private.is_vicetagram_blocked(
    case
      when (storage.foldername(name))[1] = public.current_vicetagram_player_id()
        then (storage.foldername(name))[2]
      else (storage.foldername(name))[1]
    end
  )
);

drop policy if exists dm_media_upload_participant on storage.objects;
create policy dm_media_upload_participant
on storage.objects
for insert to authenticated
with check (
  bucket_id = 'dm-media'
  and (storage.foldername(name))[1] = public.current_vicetagram_player_id()
  and not private.is_vicetagram_blocked(
    case
      when (storage.foldername(name))[1] = public.current_vicetagram_player_id()
        then (storage.foldername(name))[2]
      else (storage.foldername(name))[1]
    end
  )
  and exists (
    select 1 from public.profiles sender
    where sender.player_id = public.current_vicetagram_player_id()
      and coalesce(sender.is_banned, false) = false
  )
  and exists (
    select 1 from public.profiles recipient
    where recipient.player_id = (storage.foldername(name))[2]
  )
);

-- Private avatar access also respects a block in either direction.
drop policy if exists captures_private_select_visible on storage.objects;
create policy captures_private_select_visible
on storage.objects
for select to authenticated
using (
  bucket_id = 'captures-private'
  and (
    (
      (storage.foldername(name))[2] = 'avatars'
      and not private.is_vicetagram_blocked((storage.foldername(name))[1])
    )
    or public.can_view_vicetagram_profile((storage.foldername(name))[1])
  )
);

create or replace function public.admin_list_user_reports(p_limit integer default 100)
returns table (
  id uuid,
  reporter_player text,
  reported_player text,
  reason text,
  details text,
  status text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$$
begin
  if not exists (
    select 1 from public.profiles p
    where p.auth_user_id = auth.uid()
      and (coalesce(p.is_owner, false) or p.role = 'owner')
  ) then
    raise exception 'Solo el propietario puede revisar reportes.';
  end if;

  return query
  select r.id, r.reporter_player, r.reported_player, r.reason, r.details, r.status, r.created_at
  from public.user_reports r
  order by r.created_at desc
  limit greatest(1, least(coalesce(p_limit, 100), 200));
end;
$$;

revoke all on function public.admin_list_user_reports(integer) from public, anon;
grant execute on function public.admin_list_user_reports(integer) to authenticated;

do $$$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'user_blocks'
  ) then
    alter publication supabase_realtime add table public.user_blocks;
  end if;
end
$$;
