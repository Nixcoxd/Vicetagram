-- Make Auth signup compatible with the legacy NOT NULL username column.
create or replace function public.handle_new_vicetagram_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_email text := lower(trim(coalesce(new.email, '')));
  v_handle text;
  v_display_name text;
  v_account_type text;
  v_inserted integer;
begin
  if v_email = '' then
    raise exception 'Se requiere un correo para crear el perfil Vicetagram.';
  end if;

  v_handle := nullif(trim(new.raw_user_meta_data ->> 'player_id'), '');
  if v_handle is null then
    v_handle := split_part(v_email, '@', 1);
  end if;

  if v_handle is null or v_handle !~ '^[A-Za-z0-9._-]{3,30}$' then
    raise exception 'El identificador de jugador debe tener entre 3 y 30 caracteres alfanuméricos, punto, guion o guion bajo.';
  end if;

  v_display_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    v_handle
  );
  v_account_type := case
    when new.raw_user_meta_data ->> 'account_type' in ('cuenta básica', 'creador de capturas')
      then new.raw_user_meta_data ->> 'account_type'
    else 'cuenta básica'
  end;

  insert into public.profiles (
    username, player_id, email, display_name, account_type, auth_user_id
  )
  values (
    v_handle, v_handle, v_email, v_display_name, v_account_type, new.id
  )
  on conflict do nothing;

  get diagnostics v_inserted = row_count;
  if v_inserted <> 1 then
    raise exception 'El correo o el identificador ya está asociado a un perfil Vicetagram.';
  end if;

  return new;
end;
$function$;

-- Keep legacy NOT NULL comment columns populated while deriving identity from Auth.
create or replace function public.sync_vicetagram_comment_compat()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  new.player_id := coalesce(
    nullif(trim(new.player_id), ''),
    public.current_vicetagram_player_id()
  );
  new.body := coalesce(new.body, new.content);
  new.username := coalesce(nullif(trim(new.username), ''), new.player_id);
  new.content := coalesce(new.content, new.body);

  if new.player_id is null or new.body is null then
    raise exception 'El comentario requiere autor y contenido.';
  end if;

  return new;
end;
$function$;

revoke all on function public.sync_vicetagram_comment_compat() from public, anon, authenticated;
drop trigger if exists sync_vicetagram_comment_compat on public.comments;
create trigger sync_vicetagram_comment_compat
before insert or update on public.comments
for each row execute function public.sync_vicetagram_comment_compat();
