-- Lock the obsolete post_comments table; the active UI uses public.comments.
drop policy if exists post_comments_delete_own on public.post_comments;
drop policy if exists post_comments_insert_own on public.post_comments;
drop policy if exists post_comments_read_authenticated on public.post_comments;
drop policy if exists post_comments_update_own on public.post_comments;
revoke all on table public.post_comments from anon, authenticated;

-- Remove a redundant unique index over profiles.id; the primary key already covers it.
drop index if exists public.profiles_auth_user_id_key;

-- The old profile-claim RPC is no longer used by the current signup/login flow.
revoke all on function public.claim_my_vicetagram_profile() from public, anon, authenticated;
