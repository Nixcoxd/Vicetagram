-- Legacy public buckets are empty; disable public access and retire their broad policies.
-- New uploads already use captures-private and reels-private.
update storage.buckets
set public = false
where id in ('captures', 'reels');

drop policy if exists "Acceso total bucket captures" on storage.objects;
drop policy if exists "Lectura publica captures" on storage.objects;
drop policy if exists "Subida publica captures" on storage.objects;
drop policy if exists captures_authenticated_delete on storage.objects;
drop policy if exists captures_authenticated_insert on storage.objects;
drop policy if exists captures_authenticated_update on storage.objects;

drop policy if exists reels_public_select on storage.objects;
drop policy if exists reels_authenticated_delete on storage.objects;
drop policy if exists reels_authenticated_insert on storage.objects;
drop policy if exists reels_authenticated_update on storage.objects;
