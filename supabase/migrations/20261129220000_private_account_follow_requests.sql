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

-- A client cannot forge an accepted follow to a private profile.
drop policy if exists friend_requests_insert_sender on public.friend_requests;
create policy friend_requests_insert_sender on public.friend_requests
  for insert to authenticated
  with check (
    exists (
      select 1 from public.profiles sender_profile
      where sender_profile.id = (select auth.uid())
        and sender_profile.player_id = friend_requests.sender_id
    )
    and (
      (
        friend_requests.status = 'pending'
        and exists (
          select 1 from public.profiles recipient_profile
          where recipient_profile.player_id = friend_requests.recipient_id
            and recipient_profile.is_private = true
        )
      )
      or
      (
        friend_requests.status = 'accepted'
        and exists (
          select 1 from public.profiles recipient_profile
          where recipient_profile.player_id = friend_requests.recipient_id
            and recipient_profile.is_private = false
        )
      )
    )
  );

-- Follow requests may only change their status; sender/recipient identity is immutable.
revoke update on public.friend_requests from authenticated;
grant update (status) on public.friend_requests to authenticated;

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
