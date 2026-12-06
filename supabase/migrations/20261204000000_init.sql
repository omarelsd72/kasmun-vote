-- KAS MUN Revived: committee comeback vote
-- Tables: profiles, committees, votes, settings, admin_log
-- Every table has Row Level Security on. The service role (server only) bypasses RLS.

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.voter_role as enum ('delegate', 'chair', 'executive_board', 'other');
create type public.voting_mode as enum ('auto', 'force_open', 'force_closed');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text not null check (char_length(email) between 3 and 320),
  full_name   text not null check (char_length(btrim(full_name)) between 2 and 80),
  school      text not null check (char_length(btrim(school)) between 2 and 120),
  role        public.voter_role not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.committees (
  id           uuid primary key default gen_random_uuid(),
  acronym      text not null check (acronym ~ '^[A-Z0-9][A-Z0-9-]{0,7}$'),
  full_name    text not null check (char_length(btrim(full_name)) between 1 and 120),
  description  text not null check (char_length(description) <= 160),
  icon         text not null default 'committees' check (icon ~ '^[a-z0-9-]{1,32}$'),
  position     integer not null default 0,
  hidden       boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create unique index committees_acronym_key on public.committees (upper(acronym));
create index committees_position_idx on public.committees (position);

create table public.votes (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null unique references public.profiles (id) on delete cascade,
  committee_id  uuid not null references public.committees (id) on delete restrict,
  flagged       boolean not null default false,
  flag_reason   text check (flag_reason is null or char_length(flag_reason) <= 200),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index votes_committee_id_idx on public.votes (committee_id);
create index votes_flagged_idx on public.votes (flagged) where flagged;

-- Exactly one settings row (id = 1).
create table public.settings (
  id               smallint primary key default 1 check (id = 1),
  opens_at         timestamptz,
  closes_at        timestamptz,
  mode             public.voting_mode not null default 'auto',
  rebooting_hours  integer not null default 24 check (rebooting_hours between 0 and 720),
  updated_at       timestamptz not null default now(),
  check (opens_at is null or closes_at is null or opens_at < closes_at)
);

create table public.admin_log (
  id           bigint generated always as identity primary key,
  admin_email  text not null,
  action       text not null,
  target       text,
  details      jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);
create index admin_log_created_at_idx on public.admin_log (created_at desc);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();
create trigger committees_touch before update on public.committees
  for each row execute function public.touch_updated_at();
create trigger settings_touch before update on public.settings
  for each row execute function public.touch_updated_at();

-- The stored email always comes from the signed-in account, never from the request.
create or replace function public.profiles_set_email()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_email text;
begin
  select u.email into v_email from auth.users u where u.id = new.id;
  if v_email is not null then new.email := lower(v_email); end if;
  if tg_op = 'UPDATE' then new.created_at := old.created_at; end if;
  new.full_name := btrim(new.full_name);
  new.school := btrim(new.school);
  return new;
end $$;

create trigger profiles_email before insert or update on public.profiles
  for each row execute function public.profiles_set_email();

-- Is voting open right now? Same rules the website uses for its status chip.
create or replace function public.voting_is_open()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((
    select case s.mode
      when 'force_open'   then true
      when 'force_closed' then false
      else (s.opens_at is null or now() >= s.opens_at)
       and (s.closes_at is null or now() < s.closes_at)
    end
    from public.settings s where s.id = 1
  ), false);
$$;

-- The database itself rejects any vote written outside the voting window or for a
-- hidden committee, whoever writes it (users, the API, or the service role).
-- Admin flagging (an update that keeps committee_id) is still allowed after close.
create or replace function public.enforce_vote_rules()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.committee_id is distinct from old.committee_id then
    if not public.voting_is_open() then
      raise exception 'voting is closed' using errcode = 'P0001', hint = 'voting_closed';
    end if;
    if not exists (select 1 from public.committees c where c.id = new.committee_id and not c.hidden) then
      raise exception 'committee not available' using errcode = 'P0001', hint = 'committee_unavailable';
    end if;
    new.updated_at := now();
  end if;
  if tg_op = 'UPDATE' then
    new.user_id := old.user_id;      -- a vote can never move to another account
    new.created_at := old.created_at;
  end if;
  return new;
end $$;

create trigger votes_enforce before insert or update on public.votes
  for each row execute function public.enforce_vote_rules();

-- Stop users from flagging/unflagging their own vote through the API.
create or replace function public.protect_vote_flags()
returns trigger language plpgsql set search_path = '' as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' and current_user not in ('postgres', 'service_role', 'supabase_admin') then
    if tg_op = 'INSERT' then
      new.flagged := false; new.flag_reason := null;
    else
      new.flagged := old.flagged; new.flag_reason := old.flag_reason;
    end if;
  end if;
  return new;
end $$;

create trigger votes_protect_flags before insert or update on public.votes
  for each row execute function public.protect_vote_flags();

-- ---------------------------------------------------------------------------
-- cast_vote: one atomic upsert. The voter is always auth.uid(), never a parameter.
-- Idempotent: repeating the same choice (a double tap, a retry) changes nothing.
-- Per-account cooldown: switching to a different committee within 3 seconds is refused.
-- ---------------------------------------------------------------------------
create or replace function public.cast_vote(p_committee_id uuid)
returns table (committee_id uuid, changed boolean, updated_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_existing public.votes%rowtype;
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = 'P0001', hint = 'unauthenticated';
  end if;
  if not exists (select 1 from public.profiles p where p.id = v_uid) then
    raise exception 'profile missing' using errcode = 'P0001', hint = 'profile_missing';
  end if;

  if not public.voting_is_open() then
    raise exception 'voting is closed' using errcode = 'P0001', hint = 'voting_closed';
  end if;
  if not exists (select 1 from public.committees c where c.id = p_committee_id and not c.hidden) then
    raise exception 'committee not available' using errcode = 'P0001', hint = 'committee_unavailable';
  end if;

  select * into v_existing from public.votes v where v.user_id = v_uid;
  if found then
    if v_existing.committee_id = p_committee_id then
      return query select v_existing.committee_id, false, v_existing.updated_at;
      return;
    end if;
    if v_existing.updated_at > now() - interval '3 seconds' then
      raise exception 'too many changes' using errcode = 'P0001', hint = 'rate_limited';
    end if;
  end if;

  return query
  insert into public.votes as v (user_id, committee_id)
  values (v_uid, p_committee_id)
  on conflict (user_id) do update
    set committee_id = excluded.committee_id
    where v.committee_id is distinct from excluded.committee_id
  returning v.committee_id, true, v.updated_at;

  -- A concurrent identical request won the race: report the stored vote.
  if not found then
    return query select v.committee_id, false, v.updated_at from public.votes v where v.user_id = v_uid;
  end if;
end $$;

-- Leaderboard: one aggregate query. Flagged votes are not counted.
create or replace function public.get_results()
returns table (id uuid, acronym text, full_name text, icon text, pos integer, votes bigint)
language sql stable security definer set search_path = '' as $$
  select c.id, c.acronym, c.full_name, c.icon, c.position, coalesce(t.n, 0)
  from public.committees c
  left join (
    select v.committee_id, count(*) as n
    from public.votes v
    where not v.flagged
    group by v.committee_id
  ) t on t.committee_id = c.id
  where not c.hidden
  order by coalesce(t.n, 0) desc, c.position asc, c.acronym asc;
$$;

-- Admin breakdown by committee, role and school (counted votes only).
create or replace function public.admin_breakdown()
returns table (committee_id uuid, role public.voter_role, school text, votes bigint)
language sql stable security definer set search_path = '' as $$
  select v.committee_id, p.role, btrim(p.school), count(*)
  from public.votes v
  join public.profiles p on p.id = v.user_id
  where not v.flagged
  group by v.committee_id, p.role, btrim(p.school);
$$;

-- Swap the position of two committees in one transaction (admin reorder).
create or replace function public.swap_committee_positions(a uuid, b uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare pa integer; pb integer;
begin
  select position into pa from public.committees where id = a for update;
  select position into pb from public.committees where id = b for update;
  if pa is null or pb is null then raise exception 'committee not found'; end if;
  update public.committees set position = pb where id = a;
  update public.committees set position = pa where id = b;
end $$;

-- ---------------------------------------------------------------------------
-- Grants: functions are private unless granted.
-- ---------------------------------------------------------------------------
revoke all on function public.cast_vote(uuid) from public, anon;
revoke all on function public.get_results() from public, anon, authenticated;
revoke all on function public.admin_breakdown() from public, anon, authenticated;
revoke all on function public.swap_committee_positions(uuid, uuid) from public, anon, authenticated;
revoke all on function public.enforce_vote_rules() from public, anon, authenticated;
revoke all on function public.protect_vote_flags() from public, anon, authenticated;
revoke all on function public.profiles_set_email() from public, anon, authenticated;
grant execute on function public.cast_vote(uuid) to authenticated;
grant execute on function public.voting_is_open() to anon, authenticated;
grant execute on function public.get_results() to service_role;
grant execute on function public.admin_breakdown() to service_role;
grant execute on function public.swap_committee_positions(uuid, uuid) to service_role;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles   enable row level security;
alter table public.committees enable row level security;
alter table public.votes      enable row level security;
alter table public.settings   enable row level security;
alter table public.admin_log  enable row level security;

-- profiles: you can read and write only your own row.
create policy "profiles: read own"   on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "profiles: insert own" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy "profiles: update own" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- committees: everyone may read visible committees. Writes are service role only.
create policy "committees: read visible" on public.committees for select to anon, authenticated using (not hidden);

-- votes: you can read and write only your own vote. The trigger enforces the window.
create policy "votes: read own"   on public.votes for select to authenticated using ((select auth.uid()) = user_id);
create policy "votes: insert own" on public.votes for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "votes: update own" on public.votes for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- settings: public read (the site needs the voting window). Writes are service role only.
create policy "settings: read" on public.settings for select to anon, authenticated using (true);

-- admin_log: no policies, so only the service role can read or write it.

-- Column-level tightening: users never write timestamps or flags directly.
revoke insert, update on public.votes from anon, authenticated;
grant insert (user_id, committee_id), update (committee_id) on public.votes to authenticated;
revoke all on public.admin_log from anon, authenticated;
revoke insert, update, delete on public.committees from anon, authenticated;
revoke insert, update, delete on public.settings from anon, authenticated;
revoke delete on public.profiles from anon, authenticated;
revoke delete on public.votes from anon, authenticated;

-- The settings row always exists.
insert into public.settings (id, mode) values (1, 'auto') on conflict (id) do nothing;
