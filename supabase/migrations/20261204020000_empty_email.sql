-- Anonymous (per-device) accounts carry an empty email in their token. Store it as null.
create or replace function public.profiles_set_email()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_email text;
begin
  select u.email into v_email from auth.users u where u.id = new.id;
  new.email := lower(nullif(btrim(coalesce(v_email, new.email, '')), ''));
  if tg_op = 'UPDATE' then new.created_at := old.created_at; end if;
  new.full_name := btrim(new.full_name);
  new.school := btrim(new.school);
  return new;
end $$;
