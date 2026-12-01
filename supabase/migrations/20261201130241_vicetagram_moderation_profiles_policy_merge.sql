drop policy if exists profiles_update_self on public.profiles;
drop policy if exists profiles_update_owner_moderation on public.profiles;
create policy profiles_update_self_or_owner on public.profiles
for update to authenticated
using (
  (player_id = public.current_vicetagram_player_id() and coalesce(is_banned, false) = false)
  or private.current_vicetagram_is_owner()
)
with check (
  (player_id = public.current_vicetagram_player_id() and coalesce(is_banned, false) = false)
  or private.current_vicetagram_is_owner()
);
