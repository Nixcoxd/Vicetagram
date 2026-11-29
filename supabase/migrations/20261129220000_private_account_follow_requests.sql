-- Private-account follow requests and owner/follower-only media visibility.
-- Existing relationships remain accepted; new private-account requests use pending.
alter table public.friend_requests
  add column if not exists status text not null default 'accepted';

update public.friend_requests
set status = 'accepted'
where status is null or btrim(status) = '';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'friend_requests_status_allowed'
      and conrelid = 'public.friend_requests'::regclass
  ) then
    alter table public.friend_requests
      add constraint friend_requests_status_allowed
      check (status in ('pending', 'accepted', 'rejected')) not valid;
  end if;
end $$;

alter table public.friend_requests
  validate constraint friend_requests_status_allowed;

create index if not exists friend_requests_follow_lookup_idx
  on public.friend_requests (sender_id, recipient_id, status);

-- Replace the previous blanket authenticated-read policies.
drop policy if exists posts_read_authenticated on public.posts;
create policy posts_read_visible_account on public.posts
  for select to authenticated
  using (
    exists (
      select 1
      from public.profiles owner_profile
      where owner_profile.player_id = posts.player_id
        and (
          owner_profile.id = (select auth.uid())
          or owner_profile.is_private = false
          or exists (
            select 1
            from public.friend_requests follow_edge
            where follow_edge.sender_id = (
              select viewer.player_id
              from public.profiles viewer
              where viewer.id = (select auth.uid())
            )
              and follow_edge.recipient_id = posts.player_id
              and follow_edge.status = 'accepted'
          )
        )
    )
  );

drop policy if exists stories_read_authenticated on public.stories;
create policy stories_read_visible_account on public.stories
  for select to authenticated
  using (
    exists (
      select 1
      from public.profiles owner_profile
      where owner_profile.player_id = stories.player_id
        and (
          owner_profile.id = (select auth.uid())
          or owner_profile.is_private = false
          or exists (
            select 1
            from public.friend_requests follow_edge
            where follow_edge.sender_id = (
              select viewer.player_id
              from public.profiles viewer
              where viewer.id = (select auth.uid())
            )
              and follow_edge.recipient_id = stories.player_id
              and follow_edge.status = 'accepted'
          )
        )
    )
  );
