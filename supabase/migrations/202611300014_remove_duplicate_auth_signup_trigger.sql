-- Keep a single Auth signup trigger. The newer trigger uses the hardened
-- handle_new_vicetagram_user() implementation and creates exactly one profile.
drop trigger if exists on_auth_user_created_vicetagram on auth.users;
