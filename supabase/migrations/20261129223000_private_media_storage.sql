-- Dedicated private media bucket. Keep the existing "captures" bucket untouched:
-- it also stores avatars and legacy public URLs, so changing its visibility would
-- unexpectedly break profile images and existing content.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'private-media',
  'private-media',
  false,
  52428800,
  array['image/jpeg','image/png','image/webp','video/mp4','video/webm']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists private_media_insert_owner on storage.objects;
create policy private_media_insert_owner on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'private-media'
    and exists (
      select 1
      from public.profiles uploader
      where uploader.id = (select auth.uid())
        and uploader.player_id = (storage.foldername(name))[1]
    )
  );

drop policy if exists private_media_select_owner_or_follower on storage.objects;
create policy private_media_select_owner_or_follower on storage.objects
  for select to authenticated
  using (
    bucket_id = 'private-media'
    and exists (
      select 1
      from public.profiles owner_profile
      where owner_profile.player_id = (storage.foldername(name))[1]
        and (
          owner_profile.id = (select auth.uid())
          or owner_profile.is_private = false
          or exists (
            select 1
            from public.friend_requests follow_edge
            join public.profiles viewer
              on viewer.player_id = follow_edge.sender_id
            where viewer.id = (select auth.uid())
              and follow_edge.recipient_id = owner_profile.player_id
              and follow_edge.status = 'accepted'
          )
        )
    )
  );

drop policy if exists private_media_update_owner on storage.objects;
create policy private_media_update_owner on storage.objects
  for update to authenticated
  using (
    bucket_id = 'private-media'
    and exists (
      select 1 from public.profiles uploader
      where uploader.id = (select auth.uid())
        and uploader.player_id = (storage.foldername(name))[1]
    )
  )
  with check (
    bucket_id = 'private-media'
    and exists (
      select 1 from public.profiles uploader
      where uploader.id = (select auth.uid())
        and uploader.player_id = (storage.foldername(name))[1]
    )
  );

drop policy if exists private_media_delete_owner on storage.objects;
create policy private_media_delete_owner on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'private-media'
    and exists (
      select 1 from public.profiles uploader
      where uploader.id = (select auth.uid())
        and uploader.player_id = (storage.foldername(name))[1]
    )
  );

alter table public.posts add column if not exists image_path text;
alter table public.stories add column if not exists image_path text;
