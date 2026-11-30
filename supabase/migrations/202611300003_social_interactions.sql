-- Vicetagram 2.0: persistent likes and saved posts.
-- Prepared for manual application after migrations 001-005; NOT executed by the assistant.

create table if not exists public.post_likes (
  post_id text not null,
  player_id text not null,
  created_at timestamptz not null default now(),
  primary key (post_id, player_id)
);

create table if not exists public.saved_posts (
  post_id text not null,
  player_id text not null,
  created_at timestamptz not null default now(),
  primary key (post_id, player_id)
);

alter table public.post_likes enable row level security;
alter table public.saved_posts enable row level security;

revoke all on table public.post_likes from public, anon, authenticated;
revoke all on table public.saved_posts from public, anon, authenticated;

grant select, delete on table public.post_likes to authenticated;
grant insert (post_id, player_id) on table public.post_likes to authenticated;

grant select, delete on table public.saved_posts to authenticated;
grant insert (post_id, player_id) on table public.saved_posts to authenticated;

drop policy if exists post_likes_select_visible on public.post_likes;
drop policy if exists post_likes_insert_self on public.post_likes;
drop policy if exists post_likes_delete_self on public.post_likes;

create policy post_likes_select_visible
on public.post_likes
for select to authenticated
using (
  exists (
    select 1
    from public.posts p
    where p.id::text = post_likes.post_id
  )
);

create policy post_likes_insert_self
on public.post_likes
for insert to authenticated
with check (
  player_id = public.current_vicetagram_player_id()
  and exists (
    select 1
    from public.profiles p
    where p.player_id = public.current_vicetagram_player_id()
      and coalesce(p.is_banned, false) = false
  )
  and exists (
    select 1
    from public.posts p
    where p.id::text = post_likes.post_id
  )
);

create policy post_likes_delete_self
on public.post_likes
for delete to authenticated
using (player_id = public.current_vicetagram_player_id());

drop policy if exists saved_posts_select_self on public.saved_posts;
drop policy if exists saved_posts_insert_self on public.saved_posts;
drop policy if exists saved_posts_delete_self on public.saved_posts;

create policy saved_posts_select_self
on public.saved_posts
for select to authenticated
using (player_id = public.current_vicetagram_player_id());

create policy saved_posts_insert_self
on public.saved_posts
for insert to authenticated
with check (
  player_id = public.current_vicetagram_player_id()
  and exists (
    select 1 from public.profiles p
    where p.player_id = public.current_vicetagram_player_id()
      and coalesce(p.is_banned, false) = false
  )
  and exists (
    select 1
    from public.posts p
    where p.id::text = saved_posts.post_id
  )
);

create policy saved_posts_delete_self
on public.saved_posts
for delete to authenticated
using (player_id = public.current_vicetagram_player_id());

create or replace function public.cleanup_vicetagram_post_interactions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.post_likes where post_id = old.id::text;
  delete from public.saved_posts where post_id = old.id::text;
  return old;
end;
$$;

revoke all on function public.cleanup_vicetagram_post_interactions() from public, anon, authenticated;
drop trigger if exists cleanup_vicetagram_post_interactions on public.posts;
create trigger cleanup_vicetagram_post_interactions
after delete on public.posts
for each row execute function public.cleanup_vicetagram_post_interactions();

create index if not exists post_likes_player_created_idx
  on public.post_likes (player_id, created_at desc);
create index if not exists post_likes_post_created_idx
  on public.post_likes (post_id, created_at desc);
create index if not exists saved_posts_player_created_idx
  on public.saved_posts (player_id, created_at desc);

do $$$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'post_likes'
  ) then
    alter publication supabase_realtime add table public.post_likes;
  end if;
end
$$;
