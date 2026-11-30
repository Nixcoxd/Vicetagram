-- Vicetagram 2.0: video posts / Reels.
-- Prepared for manual application after migrations 001-007; NOT executed by the assistant.

alter table public.posts
  add column if not exists media_type text not null default 'image',
  add column if not exists video_url text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'posts_media_type_check'
      and conrelid = 'public.posts'::regclass
  ) then
    alter table public.posts
      add constraint posts_media_type_check
      check (
        media_type in ('image', 'video')
        and (media_type <> 'video' or video_url is not null)
      );
  end if;
end
$$;

grant insert (media_type, video_url) on table public.posts to authenticated;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'reels',
  'reels',
  true,
  104857600,
  array['video/mp4', 'video/webm']
)
on conflict (id) do update
set name = excluded.name,
    public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists reels_public_select on storage.objects;
drop policy if exists reels_authenticated_insert on storage.objects;
drop policy if exists reels_authenticated_update on storage.objects;
drop policy if exists reels_authenticated_delete on storage.objects;

create policy reels_public_select
on storage.objects
for select to public
using (bucket_id = 'reels');

create policy reels_authenticated_insert
on storage.objects
for insert to authenticated
with check (
  bucket_id = 'reels'
  and (storage.foldername(name))[1] = public.current_vicetagram_player_id()
  and exists (
    select 1 from public.profiles p
    where p.player_id = public.current_vicetagram_player_id()
      and coalesce(p.is_banned, false) = false
  )
);

create policy reels_authenticated_update
on storage.objects
for update to authenticated
using (
  bucket_id = 'reels'
  and (storage.foldername(name))[1] = public.current_vicetagram_player_id()
  and exists (
    select 1 from public.profiles p
    where p.player_id = public.current_vicetagram_player_id()
      and coalesce(p.is_banned, false) = false
  )
)
with check (
  bucket_id = 'reels'
  and (storage.foldername(name))[1] = public.current_vicetagram_player_id()
  and exists (
    select 1 from public.profiles p
    where p.player_id = public.current_vicetagram_player_id()
      and coalesce(p.is_banned, false) = false
  )
);

create policy reels_authenticated_delete
on storage.objects
for delete to authenticated
using (
  bucket_id = 'reels'
  and (storage.foldername(name))[1] = public.current_vicetagram_player_id()
);
