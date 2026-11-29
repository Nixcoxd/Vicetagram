-- Gamer identity fields for Vicetagram profiles.
-- This migration is additive: it does not rewrite or delete existing profile data.

alter table public.profiles
  add column if not exists platform text,
  add column if not exists crew_name text,
  add column if not exists play_style text,
  add column if not exists looking_for_players boolean not null default false,
  add column if not exists primary_game text not null default 'GTA 6 Online';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_platform_allowed'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_platform_allowed
      check (platform is null or platform in ('PlayStation', 'Xbox', 'PC', 'Otra'));
  end if;
end $$;

create index if not exists profiles_gamer_discovery_idx
  on public.profiles (primary_game, platform, looking_for_players);

-- The app's profile directory is available to signed-in members.
-- Only the profile owner may change these gamer identity fields.
grant select (platform, crew_name, play_style, looking_for_players, primary_game)
  on public.profiles to authenticated;
grant update (platform, crew_name, play_style, looking_for_players, primary_game)
  on public.profiles to authenticated;
