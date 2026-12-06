-- Voters now sign in per device (Supabase anonymous sign-in), so they have no email.
-- Organisers still sign in by email link, and admin access still checks their email.
alter table public.profiles alter column email drop not null;
