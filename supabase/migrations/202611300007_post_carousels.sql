-- Vicetagram 2.0: multi-image carousel posts.
-- Prepared for manual application after migrations 001-006; NOT executed by the assistant.

create table if not exists public.post_media (
  id uuid primary key default gen_random_uuid(),
  post_id text not null,
  player_id text not null,
  media_url text not null,
  media_order smallint not null default 0,
  media_type text not null default 'image' check (media_type = 'image'),
  created_at timestamptz not null default now(),
  unique (post_id, media_order)
);

alter table public.post_media enable row level security;
revoke all on table public.post_media from public, anon, authenticated;
grant select, delete on table public.post_media to authenticated;
grant insert (post_id, player_id, media_url, media_order, media_type)
  on table public.post_media to authenticated;

drop policy if exists post_media_select_visible on public.post_media;
drop policy if exists post_media_insert_owner on public.post_media;
drop policy if exists post_media_delete_owner on public.post_media;

create policy post_media_select_visible
on public.post_media
for select to authenticated
using (
  exists (
    select 1 from public.posts p
    where p.id::text = post_media.post_id
  )
);

create policy post_media_insert_owner
on public.post_media
for insert to authenticated
with check (
  player_id = public.current_vicetagram_player_id()
  and exists (
    select 1 from public.profiles p
    where p.player_id = public.current_vicetagram_player_id()
      and coalesce(p.is_banned, false) = false
  )
  and exists (
    select 1 from public.posts p
    where p.id::text = post_media.post_id
      and p.player_id = public.current_vicetagram_player_id()
  )
);

create policy post_media_delete_owner
on public.post_media
for delete to authenticated
using (player_id = public.current_vicetagram_player_id());

create index if not exists post_media_post_order_idx
  on public.post_media (post_id, media_order);

create or replace function public.cleanup_vicetagram_post_media()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.post_media where post_id = old.id::text;
  return old;
end;
$$;

revoke all on function public.cleanup_vicetagram_post_media() from public, anon, authenticated;
drop trigger if exists cleanup_vicetagram_post_media on public.posts;
create trigger cleanup_vicetagram_post_media
after delete on public.posts
for each row execute function public.cleanup_vicetagram_post_media();
