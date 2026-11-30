-- Vicetagram 2.0: unique view receipts for video posts / Reels.
-- Prepared for manual application after migrations 001-010; NOT executed by the assistant.

create table if not exists public.post_views (
  post_id text not null,
  viewer_player text not null,
  created_at timestamptz not null default now(),
  primary key (post_id, viewer_player)
);

alter table public.post_views enable row level security;
revoke all on table public.post_views from public, anon, authenticated;
grant select, delete on table public.post_views to authenticated;
grant insert (post_id, viewer_player) on table public.post_views to authenticated;

drop policy if exists post_views_select_owner_or_viewer on public.post_views;
drop policy if exists post_views_insert_self on public.post_views;
drop policy if exists post_views_delete_owner_or_viewer on public.post_views;

create policy post_views_select_owner_or_viewer
on public.post_views
for select to authenticated
using (
  viewer_player = public.current_vicetagram_player_id()
  or exists (
    select 1 from public.posts p
    where p.id::text = post_views.post_id
      and p.player_id = public.current_vicetagram_player_id()
  )
);

create policy post_views_insert_self
on public.post_views
for insert to authenticated
with check (
  viewer_player = public.current_vicetagram_player_id()
  and exists (
    select 1 from public.profiles p
    where p.player_id = public.current_vicetagram_player_id()
      and coalesce(p.is_banned, false) = false
  )
  and exists (
    select 1 from public.posts p
    where p.id::text = post_views.post_id
      and p.media_type = 'video'
      and p.player_id <> public.current_vicetagram_player_id()
  )
);

create policy post_views_delete_owner_or_viewer
on public.post_views
for delete to authenticated
using (
  viewer_player = public.current_vicetagram_player_id()
  or exists (
    select 1 from public.posts p
    where p.id::text = post_views.post_id
      and p.player_id = public.current_vicetagram_player_id()
  )
);

create index if not exists post_views_post_created_idx
  on public.post_views (post_id, created_at desc);

create or replace function public.cleanup_vicetagram_post_views()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.post_views where post_id = old.id::text;
  return old;
end;
$$;

revoke all on function public.cleanup_vicetagram_post_views() from public, anon, authenticated;
drop trigger if exists cleanup_vicetagram_post_views on public.posts;
create trigger cleanup_vicetagram_post_views
after delete on public.posts
for each row execute function public.cleanup_vicetagram_post_views();

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'post_views'
  ) then
    alter publication supabase_realtime add table public.post_views;
  end if;
end
$$;
