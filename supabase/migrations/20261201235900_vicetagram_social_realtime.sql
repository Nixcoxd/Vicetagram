-- Vicetagram: keep comments protected and publish the social tables needed by Realtime.
-- The policies are recreated idempotently so this migration also documents the
-- policy change that was applied directly during the security audit.

drop policy if exists post_comments_select_visible on public.post_comments;
create policy post_comments_select_visible
on public.post_comments
for select
to authenticated
using (
  exists (
    select 1
    from public.posts p
    where p.id = post_comments.post_id
      and public.can_view_vicetagram_profile(p.player_id)
  )
);

drop policy if exists post_comments_insert_self on public.post_comments;
create policy post_comments_insert_self
on public.post_comments
for insert
to authenticated
with check (
  author_id = public.current_vicetagram_player_id()
  and not private.current_vicetagram_is_restricted()
  and exists (
    select 1
    from public.profiles me
    where me.player_id = public.current_vicetagram_player_id()
      and coalesce(me.is_banned, false) = false
  )
  and exists (
    select 1
    from public.posts p
    where p.id = post_comments.post_id
      and public.can_view_vicetagram_profile(p.player_id)
  )
);

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='posts') then
    alter publication supabase_realtime add table public.posts;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='stories') then
    alter publication supabase_realtime add table public.stories;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='post_comments') then
    alter publication supabase_realtime add table public.post_comments;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='friend_requests') then
    alter publication supabase_realtime add table public.friend_requests;
  end if;
end
$$;
