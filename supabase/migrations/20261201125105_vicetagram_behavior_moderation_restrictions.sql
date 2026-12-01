alter table public.profiles
  add column if not exists moderation_restricted_until timestamptz,
  add column if not exists moderation_reason text,
  add column if not exists moderation_updated_at timestamptz;

update public.profiles
set warning_stars = least(greatest(coalesce(warning_stars, 0), 0), 5),
    is_banned = false,
    moderation_restricted_until = case
      when coalesce(warning_stars, 0) >= 5 then now() + interval '7 days'
      when coalesce(warning_stars, 0) >= 4 then now() + interval '72 hours'
      when coalesce(warning_stars, 0) >= 3 then now() + interval '24 hours'
      else null
    end,
    moderation_reason = case when coalesce(warning_stars, 0) >= 3 then 'Restricción heredada por nivel de estrellas' else null end,
    moderation_updated_at = now()
where coalesce(warning_stars, 0) > 0 or coalesce(is_banned, false) = true;

create or replace function private.current_vicetagram_is_restricted()
returns boolean language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select not coalesce(p.is_banned, false)
      and coalesce(p.warning_stars, 0) >= 3
      and (p.moderation_restricted_until is null or p.moderation_restricted_until > now())
    from public.profiles p
    where p.auth_user_id = (select auth.uid()) limit 1
  ), false);
$$;
revoke all on function private.current_vicetagram_is_restricted() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.current_vicetagram_is_restricted() to authenticated;

create or replace function public.admin_set_profile_moderation_v2(
  p_target_player_id text, p_warning_stars integer,
  p_restriction_hours integer default null, p_reason text default null
)
returns table(player_id text, warning_stars integer, is_banned boolean, moderation_restricted_until timestamptz, moderation_reason text)
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor_is_owner boolean;
  v_profile public.profiles%rowtype;
  v_hours integer;
begin
  select (coalesce(p.is_owner, false) or p.role = 'owner') into v_actor_is_owner
  from public.profiles p where p.auth_user_id = (select auth.uid());
  if coalesce(v_actor_is_owner, false) = false then
    raise exception 'Solo el propietario de Vicetagram puede moderar cuentas.';
  end if;
  if p_warning_stars is null or p_warning_stars < 0 or p_warning_stars > 5 then
    raise exception 'El contador de estrellas debe estar entre 0 y 5.';
  end if;
  if p_restriction_hours is not null and (p_restriction_hours < 1 or p_restriction_hours > 720) then
    raise exception 'La duración debe estar entre 1 y 720 horas.';
  end if;
  v_hours := coalesce(p_restriction_hours, case p_warning_stars when 3 then 24 when 4 then 72 when 5 then 168 else null end);
  update public.profiles p
  set warning_stars = p_warning_stars, is_banned = false,
      moderation_restricted_until = case when p_warning_stars >= 3 then now() + make_interval(hours => v_hours) else null end,
      moderation_reason = case when p_warning_stars >= 3 then coalesce(nullif(left(trim(coalesce(p_reason, '')), 500), ''), 'Restricción por infracciones comunitarias') else null end,
      moderation_updated_at = now()
  where p.player_id = p_target_player_id returning p.* into v_profile;
  if not found then raise exception 'No existe el perfil indicado.'; end if;
  return query select v_profile.player_id, v_profile.warning_stars, false, v_profile.moderation_restricted_until, v_profile.moderation_reason;
end;
$$;
revoke all on function public.admin_set_profile_moderation_v2(text, integer, integer, text) from public, anon;
grant execute on function public.admin_set_profile_moderation_v2(text, integer, integer, text) to authenticated;

create or replace function public.admin_set_profile_moderation(p_target_player_id text, p_warning_stars integer, p_is_banned boolean)
returns table(player_id text, warning_stars integer, is_banned boolean)
language plpgsql security definer set search_path = ''
as $$
declare v_result record;
begin
  select * into v_result from public.admin_set_profile_moderation_v2(p_target_player_id, p_warning_stars, null, null);
  return query select v_result.player_id, v_result.warning_stars, false;
end;
$$;
revoke all on function public.admin_set_profile_moderation(text, integer, boolean) from public, anon;
grant execute on function public.admin_set_profile_moderation(text, integer, boolean) to authenticated;

drop policy if exists posts_insert_self on public.posts;
create policy posts_insert_self on public.posts for insert to authenticated
with check (player_id = public.current_vicetagram_player_id() and not private.current_vicetagram_is_restricted()
  and exists (select 1 from public.profiles p where p.player_id = public.current_vicetagram_player_id() and coalesce(p.is_banned, false) = false));
drop policy if exists posts_update_self on public.posts;
create policy posts_update_self on public.posts for update to authenticated
using (player_id = public.current_vicetagram_player_id() and not private.current_vicetagram_is_restricted() and public.can_view_vicetagram_profile(player_id))
with check (player_id = public.current_vicetagram_player_id() and not private.current_vicetagram_is_restricted() and public.can_view_vicetagram_profile(player_id));

drop policy if exists comments_insert_self on public.comments;
create policy comments_insert_self on public.comments for insert to authenticated
with check (player_id = public.current_vicetagram_player_id() and not private.current_vicetagram_is_restricted()
  and exists (select 1 from public.profiles p where p.player_id = public.current_vicetagram_player_id() and coalesce(p.is_banned, false) = false)
  and exists (select 1 from public.posts post_row where post_row.id = comments.post_id));

drop policy if exists dm_sender_insert on public.direct_messages;
create policy dm_sender_insert on public.direct_messages for insert to authenticated
with check (sender_id = public.current_vicetagram_player_id() and not private.current_vicetagram_is_restricted()
  and not private.is_vicetagram_blocked(recipient_id)
  and exists (select 1 from public.profiles sender where sender.player_id = direct_messages.sender_id and coalesce(sender.is_banned, false) = false)
  and exists (select 1 from public.profiles recipient where recipient.player_id = direct_messages.recipient_id and coalesce(recipient.is_banned, false) = false));

drop policy if exists stories_insert_self on public.stories;
create policy stories_insert_self on public.stories for insert to authenticated
with check (player_id = public.current_vicetagram_player_id() and not private.current_vicetagram_is_restricted()
  and expires_at > now() and expires_at <= now() + interval '24 hours'
  and exists (select 1 from public.profiles p where p.player_id = public.current_vicetagram_player_id() and coalesce(p.is_banned, false) = false));

drop policy if exists post_media_insert_owner on public.post_media;
create policy post_media_insert_owner on public.post_media for insert to authenticated
with check (player_id = public.current_vicetagram_player_id() and not private.current_vicetagram_is_restricted()
  and exists (select 1 from public.profiles p where p.player_id = public.current_vicetagram_player_id() and coalesce(p.is_banned, false) = false)
  and exists (select 1 from public.posts p where p.id::text = post_media.post_id and p.player_id = public.current_vicetagram_player_id()));

drop policy if exists dm_presence_insert_sender on public.direct_message_presence;
create policy dm_presence_insert_sender on public.direct_message_presence for insert to authenticated
with check (sender_id = public.current_vicetagram_player_id() and not private.current_vicetagram_is_restricted()
  and not private.is_vicetagram_blocked(recipient_id)
  and exists (select 1 from public.profiles sender where sender.player_id = direct_message_presence.sender_id and coalesce(sender.is_banned, false) = false)
  and exists (select 1 from public.profiles recipient where recipient.player_id = direct_message_presence.recipient_id));

drop policy if exists captures_private_insert_owner on storage.objects;
create policy captures_private_insert_owner on storage.objects for insert to authenticated
with check (bucket_id = 'captures-private' and (storage.foldername(name))[1] = public.current_vicetagram_player_id()
  and not private.current_vicetagram_is_restricted()
  and exists (select 1 from public.profiles p where p.player_id = public.current_vicetagram_player_id() and coalesce(p.is_banned, false) = false));
drop policy if exists captures_private_update_owner on storage.objects;
create policy captures_private_update_owner on storage.objects for update to authenticated
using (bucket_id = 'captures-private' and (storage.foldername(name))[1] = public.current_vicetagram_player_id()
  and not private.current_vicetagram_is_restricted()
  and exists (select 1 from public.profiles p where p.player_id = public.current_vicetagram_player_id() and coalesce(p.is_banned, false) = false))
with check (bucket_id = 'captures-private' and (storage.foldername(name))[1] = public.current_vicetagram_player_id()
  and not private.current_vicetagram_is_restricted()
  and exists (select 1 from public.profiles p where p.player_id = public.current_vicetagram_player_id() and coalesce(p.is_banned, false) = false));

drop policy if exists reels_private_insert_owner on storage.objects;
create policy reels_private_insert_owner on storage.objects for insert to authenticated
with check (bucket_id = 'reels-private' and (storage.foldername(name))[1] = public.current_vicetagram_player_id()
  and not private.current_vicetagram_is_restricted()
  and exists (select 1 from public.profiles p where p.player_id = public.current_vicetagram_player_id() and coalesce(p.is_banned, false) = false));
drop policy if exists reels_private_update_owner on storage.objects;
create policy reels_private_update_owner on storage.objects for update to authenticated
using (bucket_id = 'reels-private' and (storage.foldername(name))[1] = public.current_vicetagram_player_id()
  and not private.current_vicetagram_is_restricted()
  and exists (select 1 from public.profiles p where p.player_id = public.current_vicetagram_player_id() and coalesce(p.is_banned, false) = false))
with check (bucket_id = 'reels-private' and (storage.foldername(name))[1] = public.current_vicetagram_player_id()
  and not private.current_vicetagram_is_restricted()
  and exists (select 1 from public.profiles p where p.player_id = public.current_vicetagram_player_id() and coalesce(p.is_banned, false) = false));

drop policy if exists dm_media_upload_participant on storage.objects;
create policy dm_media_upload_participant on storage.objects for insert to authenticated
with check (bucket_id = 'dm-media' and (storage.foldername(name))[1] = public.current_vicetagram_player_id()
  and not private.current_vicetagram_is_restricted()
  and not private.is_vicetagram_blocked((storage.foldername(name))[2])
  and exists (select 1 from public.profiles sender where sender.player_id = public.current_vicetagram_player_id() and coalesce(sender.is_banned, false) = false)
  and exists (select 1 from public.profiles recipient where recipient.player_id = (storage.foldername(name))[2]));
