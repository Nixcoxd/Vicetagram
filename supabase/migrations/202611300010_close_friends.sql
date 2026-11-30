-- Vicetagram 2.0: persistent Close Friends and story audience enforcement.
-- Prepared for manual application after migrations 001-009; NOT executed by the assistant.

create table if not exists public.close_friends (
  owner_player text not null,
  friend_player text not null,
  created_at timestamptz not null default now(),
  primary key (owner_player, friend_player),
  check (owner_player <> friend_player)
);

alter table public.close_friends enable row level security;
revoke all on table public.close_friends from public, anon, authenticated;
grant select, delete on table public.close_friends to authenticated;
grant insert (owner_player, friend_player) on table public.close_friends to authenticated;

drop policy if exists close_friends_select_owner on public.close_friends;
drop policy if exists close_friends_insert_owner on public.close_friends;
drop policy if exists close_friends_delete_owner on public.close_friends;

create policy close_friends_select_owner
on public.close_friends
for select to authenticated
using (owner_player = public.current_vicetagram_player_id());

create policy close_friends_insert_owner
on public.close_friends
for insert to authenticated
with check (
  owner_player = public.current_vicetagram_player_id()
  and owner_player <> friend_player
  and not private.is_vicetagram_blocked(friend_player)
  and exists (
    select 1 from public.profiles p
    where p.player_id = owner_player
      and coalesce(p.is_banned, false) = false
  )
  and exists (
    select 1 from public.profiles p
    where p.player_id = friend_player
  )
);

create policy close_friends_delete_owner
on public.close_friends
for delete to authenticated
using (owner_player = public.current_vicetagram_player_id());

create index if not exists close_friends_friend_idx
  on public.close_friends (friend_player, owner_player);

create or replace function private.is_vicetagram_close_friend(p_owner_player_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$$
  select exists (
    select 1 from public.close_friends cf
    where cf.owner_player = p_owner_player_id
      and cf.friend_player = public.current_vicetagram_player_id()
  )
$$;

revoke all on function private.is_vicetagram_close_friend(text) from public, anon;
grant execute on function private.is_vicetagram_close_friend(text) to authenticated;

alter table public.stories
  add column if not exists close_friends_only boolean not null default false,
  add column if not exists story_text text,
  add column if not exists media_type text not null default 'image',
  add column if not exists video_url text;

grant insert (close_friends_only, story_text, media_type, video_url) on table public.stories to authenticated;
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'stories_media_type_check'
      and conrelid = 'public.stories'::regclass
  ) then
    alter table public.stories
      add constraint stories_media_type_check
      check (media_type in ('image', 'video'));
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'stories_video_url_check'
      and conrelid = 'public.stories'::regclass
  ) then
    alter table public.stories
      add constraint stories_video_url_check
      check (media_type <> 'video' or video_url is not null);
  end if;
end
$$;


do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'stories_story_text_length_check'
      and conrelid = 'public.stories'::regclass
  ) then
    alter table public.stories
      add constraint stories_story_text_length_check
      check (story_text is null or char_length(story_text) <= 1000);
  end if;
end
$$;

drop policy if exists stories_select_visible on public.stories;
create policy stories_select_visible
on public.stories
for select to authenticated
using (
  expires_at > now()
  and public.can_view_vicetagram_profile(player_id)
  and (
    coalesce(close_friends_only, false) = false
    or player_id = public.current_vicetagram_player_id()
    or private.is_vicetagram_close_friend(player_id)
  )
);

-- Storage must enforce the same audience as the story row, not just profile privacy.
drop policy if exists captures_private_select_visible on storage.objects;
drop policy if exists reels_private_select_visible on storage.objects;
create policy reels_private_select_visible
on storage.objects
for select to authenticated
using (
  bucket_id = 'reels-private'
  and public.can_view_vicetagram_profile((storage.foldername(name))[1])
  and (
    (storage.foldername(name))[2] <> 'stories'
    or exists (
      select 1 from public.stories s
      where s.video_url = 'reels-private/' || storage.objects.name
        and (
          coalesce(s.close_friends_only, false) = false
          or s.player_id = public.current_vicetagram_player_id()
          or private.is_vicetagram_close_friend(s.player_id)
        )
    )
  )
);

create policy captures_private_select_visible
on storage.objects
for select to authenticated
using (
  bucket_id = 'captures-private'
  and (
    (
      (storage.foldername(name))[2] = 'avatars'
      and not private.is_vicetagram_blocked((storage.foldername(name))[1])
      and exists (
        select 1 from public.profiles p
        where p.player_id = (storage.foldername(name))[1]
          and coalesce(p.is_banned, false) = false
      )
    )
    or (
      public.can_view_vicetagram_profile((storage.foldername(name))[1])
      and (
        (storage.foldername(name))[2] <> 'stories'
        or exists (
          select 1 from public.stories s
          where s.image_url = 'captures-private/' || storage.objects.name
            and (
              coalesce(s.close_friends_only, false) = false
              or s.player_id = public.current_vicetagram_player_id()
              or private.is_vicetagram_close_friend(s.player_id)
            )
        )
      )
    )
  )
);

do $$$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'close_friends'
  ) then
    alter publication supabase_realtime add table public.close_friends;
  end if;
end
$$;
