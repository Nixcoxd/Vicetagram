-- Remove legacy permissive policies left by the original Vicetagram schema.
-- The replacement policies enforce authenticated ownership and profile privacy.
drop policy if exists comments_insert_own on public.comments;
drop policy if exists comments_read_authenticated on public.comments;
drop policy if exists comments_update_own on public.comments;

drop policy if exists dm_delete_sender on public.direct_messages;
drop policy if exists dm_insert_sender on public.direct_messages;
drop policy if exists dm_read_participant on public.direct_messages;
drop policy if exists dm_update_participant on public.direct_messages;

drop policy if exists friend_requests_insert_sender on public.friend_requests;
drop policy if exists friend_requests_read_participant on public.friend_requests;

drop policy if exists posts_delete_own on public.posts;
drop policy if exists posts_insert_own on public.posts;
drop policy if exists posts_read_authenticated on public.posts;
drop policy if exists posts_update_own on public.posts;

drop policy if exists profiles_read_authenticated on public.profiles;

drop policy if exists stories_delete_own on public.stories;
drop policy if exists stories_insert_own on public.stories;
drop policy if exists stories_read_authenticated on public.stories;
drop policy if exists stories_update_own on public.stories;

revoke all on function public.claim_my_vicetagram_profile() from public, anon;
grant execute on function public.claim_my_vicetagram_profile() to authenticated;
