-- Vicetagram 2.0: core RLS and storage ownership policies.
-- Prepared for manual review/application; NOT executed by the assistant.
-- Assumes the table/column names reported by the project owner on 2026-11-30.

create or replace function public.current_vicetagram_player_id()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.player_id
  from public.profiles p
  where p.auth_user_id = (select auth.uid())
  limit 1
$$;

create or replace function public.can_view_vicetagram_profile(p_target_player_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.player_id = p_target_player_id
      and coalesce(p.is_banned, false) = false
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

revoke all on function public.current_vicetagram_player_id() from public, anon;
revoke all on function public.can_view_vicetagram_profile(text) from public, anon;
grant execute on function public.current_vicetagram_player_id() to authenticated;
grant execute on function public.can_view_vicetagram_profile(text) to authenticated;

-- Banned accounts may read their own state but cannot send messages or typing presence.
drop policy if exists direct_messages_insert_participant on public.direct_messages;
create policy direct_messages_insert_participant
on public.direct_messages
for insert to authenticated
with check (
  sender_id = public.current_vicetagram_player_id()
  and exists (
    select 1 from public.profiles sender
    where sender.auth_user_id = (select auth.uid())
      and sender.player_id = sender_id
      and coalesce(sender.is_banned, false) = false
  )
  and exists (
    select 1 from public.profiles recipient
    where recipient.player_id = recipient_id
      and coalesce(recipient.is_banned, false) = false
  )
);

drop policy if exists direct_message_presence_insert_sender on public.direct_message_presence;
create policy direct_message_presence_insert_sender
on public.direct_message_presence
for insert to authenticated
with check (
  sender_id = public.current_vicetagram_player_id()
  and exists (
    select 1 from public.profiles sender
    where sender.auth_user_id = (select auth.uid())
      and coalesce(sender.is_banned, false) = false
  )
  and exists (
    select 1 from public.profiles recipient
    where recipient.player_id = recipient_id
  )
);

drop policy if exists direct_message_presence_update_sender on public.direct_message_presence;
create policy direct_message_presence_update_sender
on public.direct_message_presence
for update to authenticated
using (
  sender_id = public.current_vicetagram_player_id()
  and exists (
    select 1 from public.profiles sender
    where sender.auth_user_id = (select auth.uid())
      and coalesce(sender.is_banned, false) = false
  )
)
with check (
  sender_id = public.current_vicetagram_player_id()
  and exists (
    select 1 from public.profiles sender
    where sender.auth_user_id = (select auth.uid())
      and coalesce(sender.is_banned, false) = false
  )
);

drop policy if exists dm_media_upload_participant on storage.objects;
create policy dm_media_upload_participant
on storage.objects
for insert to authenticated
with check (
  bucket_id = 'dm-media'
  and (storage.foldername(name))[1] = public.current_vicetagram_player_id()
  and exists (
    select 1 from public.profiles sender
    where sender.auth_user_id = (select auth.uid())
      and coalesce(sender.is_banned, false) = false
  )
  and exists (
    select 1 from public.profiles recipient
    where recipient.player_id = (storage.foldername(name))[2]
  )
);

-- Profiles: expose only public profile fields; never expose email or auth_user_id.
alter table public.profiles enable row level security;
drop policy if exists allow_all_profiles on public.profiles;
drop policy if exists profiles_select_visible on public.profiles;
drop policy if exists profiles_update_self on public.profiles;

revoke all on table public.profiles from public, anon, authenticated;
grant select (
  id,
  player_id,
  account_type,
  warning_stars,
  is_banned,
  display_name,
  bio,
  note_bubble,
  music_track,
  avatar_url,
  is_private,
  is_owner,
  role
) on table public.profiles to authenticated;
grant update (
  display_name,
  bio,
  note_bubble,
  music_track,
  avatar_url,
  is_private
) on table public.profiles to authenticated;

create policy profiles_select_visible
on public.profiles
for select to authenticated
using (
  coalesce(is_banned, false) = false
  or player_id = public.current_vicetagram_player_id()
);

create policy profiles_update_self
on public.profiles
for update to authenticated
using (
  auth_user_id = (select auth.uid())
  and coalesce(is_banned, false) = false
)
with check (
  auth_user_id = (select auth.uid())
  and coalesce(is_banned, false) = false
);

-- Posts: only public profiles, the author, or accepted followers can read.
alter table public.posts enable row level security;
drop policy if exists allow_all_posts on public.posts;
drop policy if exists posts_select_visible on public.posts;
drop policy if exists posts_insert_self on public.posts;
drop policy if exists posts_update_self on public.posts;
drop policy if exists posts_delete_self on public.posts;

revoke all on table public.posts from public, anon, authenticated;
grant select, delete on table public.posts to authenticated;
grant insert (player_id, caption, image_url, ai_filter_applied)
  on table public.posts to authenticated;
grant update (caption, image_url, ai_filter_applied)
  on table public.posts to authenticated;

create policy posts_select_visible
on public.posts
for select to authenticated
using (public.can_view_vicetagram_profile(player_id));

create policy posts_insert_self
on public.posts
for insert to authenticated
with check (
  player_id = public.current_vicetagram_player_id()
  and exists (
    select 1 from public.profiles p
    where p.auth_user_id = (select auth.uid())
      and coalesce(p.is_banned, false) = false
  )
);

create policy posts_update_self
on public.posts
for update to authenticated
using (player_id = public.current_vicetagram_player_id())
with check (player_id = public.current_vicetagram_player_id());

create policy posts_delete_self
on public.posts
for delete to authenticated
using (player_id = public.current_vicetagram_player_id());

-- Comments inherit visibility from their parent post.
alter table public.comments enable row level security;
drop policy if exists allow_all_comments on public.comments;
drop policy if exists comments_select_visible on public.comments;
drop policy if exists comments_insert_self on public.comments;
drop policy if exists comments_update_self on public.comments;
drop policy if exists comments_delete_self on public.comments;

revoke all on table public.comments from public, anon, authenticated;
grant select, delete on table public.comments to authenticated;
grant insert (post_id, player_id, body) on table public.comments to authenticated;
grant update (body) on table public.comments to authenticated;

create policy comments_select_visible
on public.comments
for select to authenticated
using (
  exists (
    select 1 from public.posts p
    where p.id = comments.post_id
  )
  and exists (
    select 1 from public.profiles author
    where author.player_id = comments.player_id
      and coalesce(author.is_banned, false) = false
  )
);

create policy comments_insert_self
on public.comments
for insert to authenticated
with check (
  player_id = public.current_vicetagram_player_id()
  and exists (
    select 1 from public.profiles p
    where p.auth_user_id = (select auth.uid())
      and coalesce(p.is_banned, false) = false
  )
  and exists (
    select 1 from public.posts post_row
    where post_row.id = comments.post_id
  )
);

create policy comments_update_self
on public.comments
for update to authenticated
using (player_id = public.current_vicetagram_player_id())
with check (player_id = public.current_vicetagram_player_id());

create policy comments_delete_self
on public.comments
for delete to authenticated
using (player_id = public.current_vicetagram_player_id());

-- Stories: only active stories from profiles the viewer may access.
alter table public.stories enable row level security;
drop policy if exists allow_all_stories on public.stories;
drop policy if exists stories_select_active on public.stories;
drop policy if exists stories_select_visible on public.stories;
drop policy if exists stories_insert_self on public.stories;
drop policy if exists stories_delete_self on public.stories;

revoke all on table public.stories from public, anon, authenticated;
grant select, delete on table public.stories to authenticated;
grant insert (player_id, image_url, expires_at) on table public.stories to authenticated;

create policy stories_select_visible
on public.stories
for select to authenticated
using (
  expires_at > now()
  and public.can_view_vicetagram_profile(player_id)
);

create policy stories_insert_self
on public.stories
for insert to authenticated
with check (
  player_id = public.current_vicetagram_player_id()
  and expires_at > now()
  and expires_at <= now() + interval '24 hours'
  and exists (
    select 1 from public.profiles p
    where p.auth_user_id = (select auth.uid())
      and coalesce(p.is_banned, false) = false
  )
);

create policy stories_delete_self
on public.stories
for delete to authenticated
using (player_id = public.current_vicetagram_player_id());

-- Follow requests: public follows are accepted immediately; private follows are pending.
alter table public.friend_requests enable row level security;
drop policy if exists allow_all_friend_requests on public.friend_requests;
drop policy if exists friend_requests_select_participant on public.friend_requests;
drop policy if exists friend_requests_insert_requester on public.friend_requests;
drop policy if exists friend_requests_update_recipient on public.friend_requests;
drop policy if exists friend_requests_delete_participant on public.friend_requests;

revoke all on table public.friend_requests from public, anon, authenticated;
grant select, delete on table public.friend_requests to authenticated;
grant insert (from_player, to_player, status) on table public.friend_requests to authenticated;
grant update (status) on table public.friend_requests to authenticated;

create policy friend_requests_select_participant
on public.friend_requests
for select to authenticated
using (
  from_player = public.current_vicetagram_player_id()
  or to_player = public.current_vicetagram_player_id()
);

create policy friend_requests_insert_requester
on public.friend_requests
for insert to authenticated
with check (
  from_player = public.current_vicetagram_player_id()
  and from_player <> to_player
  and status in ('pending', 'accepted')
  and exists (
    select 1
    from public.profiles target
    where target.player_id = to_player
      and coalesce(target.is_banned, false) = false
      and (
        (coalesce(target.is_private, false) = true and status = 'pending')
        or (coalesce(target.is_private, false) = false and status = 'accepted')
      )
  )
  and exists (
    select 1 from public.profiles requester
    where requester.auth_user_id = (select auth.uid())
      and coalesce(requester.is_banned, false) = false
  )
);

create policy friend_requests_update_recipient
on public.friend_requests
for update to authenticated
using (
  to_player = public.current_vicetagram_player_id()
  and status = 'pending'
)
with check (
  to_player = public.current_vicetagram_player_id()
  and status in ('accepted', 'declined')
);

create policy friend_requests_delete_participant
on public.friend_requests
for delete to authenticated
using (
  from_player = public.current_vicetagram_player_id()
  or to_player = public.current_vicetagram_player_id()
);

create or replace function public.guard_friend_request_update()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor text;
begin
  v_actor := public.current_vicetagram_player_id();

  if new.from_player is distinct from old.from_player
     or new.to_player is distinct from old.to_player
     or new.created_at is distinct from old.created_at then
    raise exception 'No puedes cambiar el origen, destino ni fecha de una solicitud.';
  end if;

  if new.status is distinct from old.status then
    if v_actor <> old.to_player
       or old.status <> 'pending'
       or new.status not in ('accepted', 'declined') then
      raise exception 'Solo el destinatario puede aceptar o rechazar una solicitud pendiente.';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.guard_friend_request_update() from public, anon, authenticated;
drop trigger if exists guard_friend_request_update on public.friend_requests;
create trigger guard_friend_request_update
before update on public.friend_requests
for each row execute function public.guard_friend_request_update();

-- Moderation is server-side and owner-only. No owner account is assigned by this migration.
create or replace function public.admin_set_profile_moderation(
  p_target_player_id text,
  p_warning_stars integer,
  p_is_banned boolean
)
returns table (
  player_id text,
  warning_stars integer,
  is_banned boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_is_owner boolean;
  v_profile public.profiles%rowtype;
begin
  select (coalesce(p.is_owner, false) or p.role = 'owner')
    into v_actor_is_owner
  from public.profiles p
  where p.auth_user_id = (select auth.uid());

  if coalesce(v_actor_is_owner, false) = false then
    raise exception 'Solo el propietario de Vicetagram puede moderar cuentas.';
  end if;

  if p_warning_stars is null or p_warning_stars < 0 or p_warning_stars > 6 then
    raise exception 'El contador de estrellas debe estar entre 0 y 6.';
  end if;

  update public.profiles p
  set warning_stars = p_warning_stars,
      is_banned = (coalesce(p_is_banned, false) or p_warning_stars >= 6)
  where p.player_id = p_target_player_id
  returning p.* into v_profile;

  if not found then
    raise exception 'No existe el perfil indicado.';
  end if;

  return query
  select v_profile.player_id, v_profile.warning_stars, v_profile.is_banned;
end;
$$;

revoke all on function public.admin_set_profile_moderation(text, integer, boolean) from public, anon;
grant execute on function public.admin_set_profile_moderation(text, integer, boolean) to authenticated;

-- Captures remain publicly readable, but every upload/update/delete must be in the owner's folder.
drop policy if exists captures_public_insert on storage.objects;
drop policy if exists captures_public_update on storage.objects;
drop policy if exists captures_public_delete on storage.objects;
drop policy if exists captures_authenticated_insert on storage.objects;
drop policy if exists captures_authenticated_update on storage.objects;
drop policy if exists captures_authenticated_delete on storage.objects;

create policy captures_authenticated_insert
on storage.objects
for insert to authenticated
with check (
  bucket_id = 'captures'
  and (storage.foldername(name))[1] = public.current_vicetagram_player_id()
  and exists (
    select 1 from public.profiles owner
    where owner.auth_user_id = (select auth.uid())
      and coalesce(owner.is_banned, false) = false
  )
);

create policy captures_authenticated_update
on storage.objects
for update to authenticated
using (
  bucket_id = 'captures'
  and (storage.foldername(name))[1] = public.current_vicetagram_player_id()
  and exists (
    select 1 from public.profiles owner
    where owner.auth_user_id = (select auth.uid())
      and coalesce(owner.is_banned, false) = false
  )
)
with check (
  bucket_id = 'captures'
  and (storage.foldername(name))[1] = public.current_vicetagram_player_id()
);

create policy captures_authenticated_delete
on storage.objects
for delete to authenticated
using (
  bucket_id = 'captures'
  and (storage.foldername(name))[1] = public.current_vicetagram_player_id()
);

update storage.buckets
set public = true,
    file_size_limit = 20971520,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'captures';

-- Keep serial/identity sequences usable only by authenticated writers.
do $$
declare
  v_table text;
  v_sequence text;
begin
  foreach v_table in array array['posts', 'comments', 'stories', 'friend_requests'] loop
    v_sequence := pg_get_serial_sequence(format('public.%I', v_table), 'id');
    if v_sequence is not null then
      execute format('revoke all on sequence %s from public, anon, authenticated', v_sequence);
      execute format('grant usage, select on sequence %s to authenticated', v_sequence);
    end if;
  end loop;
end
$$;

create index if not exists posts_player_created_idx
  on public.posts (player_id, created_at desc);
create index if not exists comments_post_created_idx
  on public.comments (post_id, created_at asc);
create index if not exists stories_player_expires_idx
  on public.stories (player_id, expires_at desc);
create index if not exists friend_requests_from_to_status_idx
  on public.friend_requests (from_player, to_player, status);
create index if not exists friend_requests_to_status_idx
  on public.friend_requests (to_player, status, created_at desc);
