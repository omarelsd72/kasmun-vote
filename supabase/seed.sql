-- KAS MUN Revived: seed data
-- Run once after the migrations. Committees stay editable in /admin/committees.
--
-- The acronyms below are the organisers' list. Full names and descriptions were not
-- supplied, so they are placeholders on purpose: fill in every "[ADD ...]" in the
-- admin panel. Voters never see placeholder text (the site hides it), only the acronym.

insert into public.committees (acronym, full_name, description, icon, position, hidden) values
  ('WHO',   '[ADD FULL NAME]', '[ADD ONE-LINE DESCRIPTION]', 'medic',       1, false),
  ('IEIC',  '[ADD FULL NAME]', '[ADD ONE-LINE DESCRIPTION]', 'chip',        2, false),
  ('ES',    '[ADD FULL NAME]', '[ADD ONE-LINE DESCRIPTION]', 'leaf',        3, false),
  ('CJ',    '[ADD FULL NAME]', '[ADD ONE-LINE DESCRIPTION]', 'scales',      4, false),
  ('IMF',   '[ADD FULL NAME]', '[ADD ONE-LINE DESCRIPTION]', 'coin',        5, false),
  ('RA',    '[ADD FULL NAME]', '[ADD ONE-LINE DESCRIPTION]', 'book',        6, false),
  ('UNSC',  '[ADD FULL NAME]', '[ADD ONE-LINE DESCRIPTION]', 'shield',      7, false),
  ('ISF',   '[ADD FULL NAME]', '[ADD ONE-LINE DESCRIPTION]', 'flag',        8, false),
  ('UNODC', '[ADD FULL NAME]', '[ADD ONE-LINE DESCRIPTION]', 'power',       9, false),
  ('META',  '[ADD FULL NAME]', '[ADD ONE-LINE DESCRIPTION]', 'media',      10, false),
  ('ARA',   '[ADD FULL NAME]', '[ADD ONE-LINE DESCRIPTION]', 'chat',       11, false),
  ('GA',    '[ADD FULL NAME]', '[ADD ONE-LINE DESCRIPTION]', 'mic',        12, false),
  ('NTS',   '[ADD FULL NAME]', '[ADD ONE-LINE DESCRIPTION]', 'rocket',     13, false),
  ('FAC',   '[ADD FULL NAME]', '[ADD ONE-LINE DESCRIPTION]', 'crown',      14, false),
  ('UNF',   '[ADD FULL NAME]', '[ADD ONE-LINE DESCRIPTION]', 'building',   15, false),
  ('SYEC',  '[ADD FULL NAME]', '[ADD ONE-LINE DESCRIPTION]', 'committees', 16, false),
  ('ERC',   '[ADD FULL NAME]', '[ADD ONE-LINE DESCRIPTION]', 'flame',      17, false),
  ('CC',    '[ADD FULL NAME]', '[ADD ONE-LINE DESCRIPTION]', 'podium',     18, false)
on conflict do nothing;

-- Voting window: placeholder dates. Set the real ones in /admin/settings.
update public.settings
   set opens_at = now(),
       closes_at = '2027-01-14 21:00:00+03',
       mode = 'auto',
       rebooting_hours = 24
 where id = 1;
