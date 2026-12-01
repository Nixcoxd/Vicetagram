create table if not exists public.comment_likes (
  id uuid primary key default gen_random_uuid(),
  comment_id uuid not null references public.comments(id) on delete cascade,
  player_id text not null,
  created_at timestamptz not null default now(),
  constraint comment_likes_comment_player_unique unique (comment_id, player_id)
);
create index if not exists comment_likes_player_created_idx on public.comment_likes(player_id, created_at desc);
alter table public.comment_likes enable row level security;
revoke all on public.comment_likes from anon, authenticated;
grant select, insert, delete on public.comment_likes to authenticated;
create policy comment_likes_select_visible on public.comment_likes
for select to authenticated
using (exists (select 1 from public.comments c where c.id = comment_likes.comment_id));
create policy comment_likes_insert_self on public.comment_likes
for insert to authenticated
with check (player_id = public.current_vicetagram_player_id()
  and exists (select 1 from public.comments c where c.id = comment_likes.comment_id));
create policy comment_likes_delete_self on public.comment_likes
for delete to authenticated
using (player_id = public.current_vicetagram_player_id());

drop policy if exists post_likes_insert_self on public.post_likes;
create policy post_likes_insert_self on public.post_likes
for insert to authenticated
with check (player_id = public.current_vicetagram_player_id()
  and not private.current_vicetagram_is_restricted()
  and exists (select 1 from public.profiles p where p.player_id = public.current_vicetagram_player_id() and coalesce(p.is_banned, false) = false)
  and exists (select 1 from public.posts p where p.id::text = post_likes.post_id));
