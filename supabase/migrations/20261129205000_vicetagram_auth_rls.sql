-- Vicetagram Auth, profile linkage and owner-scoped RLS.
alter table public.profiles
  add column if not exists player_id text,
  add column if not exists display_name text,
  add column if not exists account_type text default 'cuenta básica',
  add column if not exists warning_stars integer not null default 0,
  add column if not exists is_banned boolean not null default false,
  add column if not exists is_private boolean not null default false,
  add column if not exists note_bubble text not null default '',
  add column if not exists music_track text not null default '';

create unique index if not exists profiles_player_id_key
  on public.profiles (player_id) where player_id is not null;

alter table public.profiles enable row level security;
drop policy if exists "Actualizacion publica profiles" on public.profiles;
drop policy if exists "Insercion publica profiles" on public.profiles;
drop policy if exists "Lectura publica profiles" on public.profiles;
drop policy if exists allow_all_profiles on public.profiles;
drop policy if exists profiles_read_authenticated on public.profiles;
drop policy if exists profiles_update_self on public.profiles;

revoke all on public.profiles from anon, authenticated;
grant select (id, username, player_id, display_name, bio, avatar_url, stars, blocked_until, created_at, account_tier, followers_count, following_count, note_bubble, music_track, account_type, warning_stars, is_banned, is_private)
  on public.profiles to authenticated;
grant update (display_name, bio, avatar_url, note_bubble, music_track, is_private)
  on public.profiles to authenticated;

create policy profiles_read_authenticated on public.profiles
  for select to authenticated using (true);
create policy profiles_update_self on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create or replace function public.handle_new_vicetagram_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare chosen_handle text;
begin
  chosen_handle := coalesce(
    nullif(new.raw_user_meta_data ->> 'player_id', ''),
    split_part(new.email, '@', 1)
  );
  insert into public.profiles (id, user_id, username, player_id, display_name, account_type, created_at)
  values (
    new.id, new.id::text, chosen_handle, chosen_handle,
    coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), chosen_handle),
    coalesce(new.raw_user_meta_data ->> 'account_type', 'cuenta básica'),
    now()
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_vicetagram on auth.users;
create trigger on_auth_user_created_vicetagram
  after insert on auth.users
  for each row execute procedure public.handle_new_vicetagram_user();
revoke execute on function public.handle_new_vicetagram_user() from public, anon, authenticated;

create or replace function public.add_warning_star(target_username text)
returns void
language plpgsql
set search_path = ''
as $$
declare next_stars int;
begin
  update public.profiles
  set stars = coalesce(stars, 0) + 1
  where username = target_username
  returning stars into next_stars;
  if next_stars >= 6 then
    update public.profiles
    set blocked_until = coalesce(blocked_until, now()) + interval '30 days'
    where username = target_username;
  end if;
end;
$$;
revoke execute on function public.add_warning_star(text) from public, anon, authenticated;

-- Align current social table fields with the application payloads.
alter table public.posts add column if not exists player_id text;
alter table public.posts add column if not exists ai_filter_applied boolean not null default false;
alter table public.posts alter column author drop not null;

alter table public.direct_messages add column if not exists sender_id text;
alter table public.direct_messages add column if not exists recipient_id text;
alter table public.direct_messages add column if not exists body text;
alter table public.direct_messages add column if not exists liked boolean not null default false;
alter table public.direct_messages alter column sender_username drop not null;
alter table public.direct_messages alter column receiver_username drop not null;
alter table public.direct_messages alter column message drop not null;

alter table public.friend_requests add column if not exists sender_id text;
alter table public.friend_requests add column if not exists recipient_id text;
alter table public.friend_requests alter column sender_username drop not null;
alter table public.friend_requests alter column receiver_username drop not null;

alter table public.stories add column if not exists player_id text;
alter table public.stories add column if not exists display_name text;
alter table public.stories add column if not exists avatar_url text;
alter table public.stories add column if not exists text text;
alter table public.stories add column if not exists image_url text;
alter table public.stories add column if not exists close_friends boolean not null default false;
alter table public.stories add column if not exists expires_at timestamptz;
alter table public.stories add column if not exists viewers jsonb not null default '[]'::jsonb;
alter table public.stories alter column username drop not null;
alter table public.stories alter column media_url drop not null;

create table if not exists public.post_comments (
  id bigint generated by default as identity primary key,
  post_id bigint not null references public.posts(id) on delete cascade,
  author_id text not null,
  body text not null,
  created_at timestamptz not null default now()
);

do $$
declare p record;
begin
  for p in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in ('posts','comments','direct_messages','friend_requests','stories','post_comments')
  loop
    execute format('drop policy if exists %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;

alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.direct_messages enable row level security;
alter table public.friend_requests enable row level security;
alter table public.stories enable row level security;
alter table public.post_comments enable row level security;

revoke all on public.posts, public.comments, public.direct_messages, public.friend_requests, public.stories, public.post_comments from anon;
grant select, insert, update, delete on public.posts, public.comments, public.direct_messages, public.friend_requests, public.stories, public.post_comments to authenticated;

create policy posts_read_authenticated on public.posts
  for select to authenticated using (true);
create policy posts_insert_own on public.posts
  for insert to authenticated with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.player_id = posts.player_id)
  );
create policy posts_update_own on public.posts
  for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.player_id = posts.player_id))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.player_id = posts.player_id));
create policy posts_delete_own on public.posts
  for delete to authenticated using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.player_id = posts.player_id)
  );

create policy dm_read_participant on public.direct_messages
  for select to authenticated using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.player_id in (direct_messages.sender_id, direct_messages.recipient_id))
  );
create policy dm_insert_sender on public.direct_messages
  for insert to authenticated with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.player_id = direct_messages.sender_id)
  );
create policy dm_update_participant on public.direct_messages
  for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.player_id in (direct_messages.sender_id, direct_messages.recipient_id)))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.player_id in (direct_messages.sender_id, direct_messages.recipient_id)));
create policy dm_delete_sender on public.direct_messages
  for delete to authenticated using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.player_id = direct_messages.sender_id)
  );

create policy friend_requests_read_participant on public.friend_requests
  for select to authenticated using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.player_id in (friend_requests.sender_id, friend_requests.recipient_id))
  );
create policy friend_requests_insert_sender on public.friend_requests
  for insert to authenticated with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.player_id = friend_requests.sender_id)
  );
create policy friend_requests_update_recipient on public.friend_requests
  for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.player_id = friend_requests.recipient_id))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.player_id = friend_requests.recipient_id));
create policy friend_requests_delete_participant on public.friend_requests
  for delete to authenticated using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.player_id in (friend_requests.sender_id, friend_requests.recipient_id))
  );

create policy stories_read_authenticated on public.stories
  for select to authenticated using (true);
create policy stories_insert_own on public.stories
  for insert to authenticated with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.player_id = stories.player_id)
  );
create policy stories_update_own on public.stories
  for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.player_id = stories.player_id))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.player_id = stories.player_id));
create policy stories_delete_own on public.stories
  for delete to authenticated using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.player_id = stories.player_id)
  );

create policy post_comments_read_authenticated on public.post_comments
  for select to authenticated using (true);
create policy post_comments_insert_own on public.post_comments
  for insert to authenticated with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.player_id = post_comments.author_id)
  );
create policy post_comments_update_own on public.post_comments
  for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.player_id = post_comments.author_id))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.player_id = post_comments.author_id));
create policy post_comments_delete_own on public.post_comments
  for delete to authenticated using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.player_id = post_comments.author_id)
  );

create policy comments_read_authenticated on public.comments
  for select to authenticated using (true);
create policy comments_insert_own on public.comments
  for insert to authenticated with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.player_id = comments.username)
  );
