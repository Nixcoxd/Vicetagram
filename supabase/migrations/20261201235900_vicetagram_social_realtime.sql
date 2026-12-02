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


-- Persist notifications without allowing users to write notifications for arbitrary recipients.
grant insert on table public.notifications to authenticated;

drop policy if exists notifications_insert_actor on public.notifications;
create policy notifications_insert_actor
on public.notifications
for insert
to authenticated
with check (
  actor_player = public.current_vicetagram_player_id()
  and recipient_player <> public.current_vicetagram_player_id()
  and not private.current_vicetagram_is_restricted()
  and exists (
    select 1 from public.profiles actor
    where actor.player_id = public.current_vicetagram_player_id()
      and coalesce(actor.is_banned, false) = false
  )
  and exists (
    select 1 from public.profiles recipient
    where recipient.player_id = notifications.recipient_player
      and coalesce(recipient.is_banned, false) = false
  )
  and not private.is_vicetagram_blocked(notifications.recipient_player)
);

drop policy if exists notifications_insert_recipient_self on public.notifications;
create policy notifications_insert_recipient_self
on public.notifications
for insert
to authenticated
with check (
  recipient_player = public.current_vicetagram_player_id()
  and (
    actor_player is null
    or (
      exists (
        select 1 from public.profiles actor
        where actor.player_id = notifications.actor_player
          and coalesce(actor.is_banned, false) = false
      )
      and not private.is_vicetagram_blocked(notifications.actor_player)
    )
  )
);


-- Only permit cross-account notifications when the corresponding social action exists.
drop policy if exists notifications_insert_actor on public.notifications;
create policy notifications_insert_actor
on public.notifications
for insert
to authenticated
with check (
  actor_player = public.current_vicetagram_player_id()
  and recipient_player <> public.current_vicetagram_player_id()
  and action_type = 'post'
  and category in ('likes', 'comments')
  and not private.current_vicetagram_is_restricted()
  and exists (
    select 1 from public.profiles actor
    where actor.player_id = public.current_vicetagram_player_id()
      and coalesce(actor.is_banned, false) = false
  )
  and exists (
    select 1
    from public.posts p
    where p.id::text = notifications.target_id
      and p.player_id = notifications.recipient_player
      and (
        (
          notifications.category = 'likes'
          and exists (
            select 1 from public.post_likes pl
            where pl.post_id = notifications.target_id
              and pl.player_id = notifications.actor_player
          )
        )
        or
        (
          notifications.category = 'comments'
          and exists (
            select 1 from public.post_comments pc
            where pc.post_id::text = notifications.target_id
              and pc.author_id = notifications.actor_player
          )
        )
      )
  )
  and not private.is_vicetagram_blocked(notifications.recipient_player)
);


-- Keep likes scoped to posts the signed-in player is actually allowed to view.
drop policy if exists post_likes_select_visible on public.post_likes;
create policy post_likes_select_visible
on public.post_likes
for select
to authenticated
using (
  exists (
    select 1 from public.posts p
    where p.id::text = post_likes.post_id
      and public.can_view_vicetagram_profile(p.player_id)
  )
);

drop policy if exists post_likes_insert_self on public.post_likes;
create policy post_likes_insert_self
on public.post_likes
for insert
to authenticated
with check (
  player_id = public.current_vicetagram_player_id()
  and not private.current_vicetagram_is_restricted()
  and exists (
    select 1 from public.profiles me
    where me.player_id = public.current_vicetagram_player_id()
      and coalesce(me.is_banned, false) = false
  )
  and exists (
    select 1 from public.posts p
    where p.id::text = post_likes.post_id
      and public.can_view_vicetagram_profile(p.player_id)
  )
);


-- The comments table uses a BY DEFAULT identity id; expose only the columns
-- required for reading and creating comments.
grant usage on sequence public.posts_id_seq, public.post_comments_id_seq to authenticated;
grant select (id, post_id, author_id, body, created_at) on table public.post_comments to authenticated;
grant insert (post_id, author_id, body) on table public.post_comments to authenticated;
