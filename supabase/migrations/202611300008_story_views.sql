-- Vicetagram 2.0: persistent story view receipts.
-- Prepared for manual application after migrations 001-007; NOT executed by the assistant.

create table if not exists public.story_views (
  story_id text not null,
  viewer_player text not null,
  created_at timestamptz not null default now(),
  primary key (story_id, viewer_player)
);

alter table public.story_views enable row level security;
revoke all on table public.story_views from public, anon, authenticated;
grant select, delete on table public.story_views to authenticated;
grant insert (story_id, viewer_player) on table public.story_views to authenticated;

drop policy if exists story_views_select_owner_or_viewer on public.story_views;
drop policy if exists story_views_insert_self on public.story_views;
drop policy if exists story_views_delete_owner_or_viewer on public.story_views;

create policy story_views_select_owner_or_viewer
on public.story_views
for select to authenticated
using (
  viewer_player = public.current_vicetagram_player_id()
  or exists (
    select 1 from public.stories s
    where s.id::text = story_views.story_id
      and s.player_id = public.current_vicetagram_player_id()
  )
);

create policy story_views_insert_self
on public.story_views
for insert to authenticated
with check (
  viewer_player = public.current_vicetagram_player_id()
  and exists (
    select 1 from public.profiles p
    where p.player_id = public.current_vicetagram_player_id()
      and coalesce(p.is_banned, false) = false
  )
  and exists (
    select 1 from public.stories s
    where s.id::text = story_views.story_id
      and s.player_id <> public.current_vicetagram_player_id()
      and s.expires_at > now()
  )
);

create policy story_views_delete_owner_or_viewer
on public.story_views
for delete to authenticated
using (
  viewer_player = public.current_vicetagram_player_id()
  or exists (
    select 1 from public.stories s
    where s.id::text = story_views.story_id
      and s.player_id = public.current_vicetagram_player_id()
  )
);

create index if not exists story_views_story_created_idx
  on public.story_views (story_id, created_at desc);

create or replace function public.cleanup_vicetagram_story_views()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.story_views where story_id = old.id::text;
  return old;
end;
$$;

revoke all on function public.cleanup_vicetagram_story_views() from public, anon, authenticated;
drop trigger if exists cleanup_vicetagram_story_views on public.stories;
create trigger cleanup_vicetagram_story_views
after delete on public.stories
for each row execute function public.cleanup_vicetagram_story_views();

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'story_views'
  ) then
    alter publication supabase_realtime add table public.story_views;
  end if;
end
$$;
