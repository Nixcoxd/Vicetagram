-- Vicetagram 2.0: private media buckets with signed URLs.
-- New uploads move to these private buckets. Existing public buckets remain for legacy URLs.
-- Prepared for manual application after migrations 001-008; NOT executed by the assistant.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'captures-private',
  'captures-private',
  false,
  20971520,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set name = excluded.name,
    public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'reels-private',
  'reels-private',
  false,
  104857600,
  array['video/mp4', 'video/webm']
)
on conflict (id) do update
set name = excluded.name,
    public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists captures_private_select_visible on storage.objects;
drop policy if exists captures_private_insert_owner on storage.objects;
drop policy if exists captures_private_update_owner on storage.objects;
drop policy if exists captures_private_delete_owner on storage.objects;

create policy captures_private_select_visible
on storage.objects
for select to authenticated
using (
  bucket_id = 'captures-private'
  and (
    (storage.foldername(name))[2] = 'avatars'
    or public.can_view_vicetagram_profile((storage.foldername(name))[1])
  )
);

create policy captures_private_insert_owner
on storage.objects
for insert to authenticated
with check (
  bucket_id = 'captures-private'
  and (storage.foldername(name))[1] = public.current_vicetagram_player_id()
  and exists (
    select 1 from public.profiles p
    where p.player_id = public.current_vicetagram_player_id()
      and coalesce(p.is_banned, false) = false
  )
);

create policy captures_private_update_owner
on storage.objects
for update to authenticated
using (
  bucket_id = 'captures-private'
  and (storage.foldername(name))[1] = public.current_vicetagram_player_id()
  and exists (
    select 1 from public.profiles p
    where p.player_id = public.current_vicetagram_player_id()
      and coalesce(p.is_banned, false) = false
  )
)
with check (
  bucket_id = 'captures-private'
  and (storage.foldername(name))[1] = public.current_vicetagram_player_id()
  and exists (
    select 1 from public.profiles p
    where p.player_id = public.current_vicetagram_player_id()
      and coalesce(p.is_banned, false) = false
  )
);

create policy captures_private_delete_owner
on storage.objects
for delete to authenticated
using (
  bucket_id = 'captures-private'
  and (storage.foldername(name))[1] = public.current_vicetagram_player_id()
);

drop policy if exists reels_private_select_visible on storage.objects;
drop policy if exists reels_private_insert_owner on storage.objects;
drop policy if exists reels_private_update_owner on storage.objects;
drop policy if exists reels_private_delete_owner on storage.objects;

create policy reels_private_select_visible
on storage.objects
for select to authenticated
using (
  bucket_id = 'reels-private'
  and public.can_view_vicetagram_profile((storage.foldername(name))[1])
);

create policy reels_private_insert_owner
on storage.objects
for insert to authenticated
with check (
  bucket_id = 'reels-private'
  and (storage.foldername(name))[1] = public.current_vicetagram_player_id()
  and exists (
    select 1 from public.profiles p
    where p.player_id = public.current_vicetagram_player_id()
      and coalesce(p.is_banned, false) = false
  )
);

create policy reels_private_update_owner
on storage.objects
for update to authenticated
using (
  bucket_id = 'reels-private'
  and (storage.foldername(name))[1] = public.current_vicetagram_player_id()
  and exists (
    select 1 from public.profiles p
    where p.player_id = public.current_vicetagram_player_id()
      and coalesce(p.is_banned, false) = false
  )
)
with check (
  bucket_id = 'reels-private'
  and (storage.foldername(name))[1] = public.current_vicetagram_player_id()
  and exists (
    select 1 from public.profiles p
    where p.player_id = public.current_vicetagram_player_id()
      and coalesce(p.is_banned, false) = false
  )
);

create policy reels_private_delete_owner
on storage.objects
for delete to authenticated
using (
  bucket_id = 'reels-private'
  and (storage.foldername(name))[1] = public.current_vicetagram_player_id()
);
