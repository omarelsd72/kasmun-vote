# kas mun revived: committee comeback vote

Delegates, chairs and everyone else tap **start**, give their name, school and role, and vote for
the **one** committee they most want back. One device = one vote, changeable until the deadline.
No accounts or passwords for voters. The organiser opens `/admin` with a single password.

**Live:** https://kasmun-vote.vercel.app

- **Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Supabase (Postgres, anonymous per-device sign-in, Row Level Security) · Vercel
- **Pages:** `/` landing · `/sign-in` · `/profile` · `/vote` (grid → confirm → success + story share) · `/results` live board · `/privacy` · `/admin`

---

## What's where

| path | what |
|---|---|
| `supabase/migrations/…_init.sql` | tables, indexes, triggers, vote rules, Row Level Security policies, grants |
| `supabase/seed.sql` | the 18 committees (names and descriptions are placeholders) + voting window |
| `src/app/` | pages and API routes (`api/vote`, `api/results`, `api/profile`, `api/me`, admin export) |
| `src/app/admin/` | admin panel and its server actions |
| `src/components/brand/` | logo, the cut, status chips, boot bar, tags, pixel icons, rings, data rain |
| `src/lib/` | Supabase clients, auth, validation, rate limits, caching, story image |
| `scripts/test-db.mjs` | runs the real migration in an embedded Postgres and checks the security rules |
| `scripts/loadtest/` | k6 load test + test-voter scripts ([its own guide](scripts/loadtest/README.md)) |
| `public/brand/` | the supplied logo SVGs, boot band and signal rings (used as-is) |

---

## Setup and deployment, step by step

You need: a computer with **Node.js 20.9 or newer** ([nodejs.org](https://nodejs.org), pick "LTS"),
a **Supabase** account and a **Vercel** account (GitHub optional).
Everything here fits in the free tiers.

### 1. Run it on your computer (optional, but a good check)

Open a terminal in this folder:

```bash
npm install
```

```bash
npm run test:db
```

The second command should end with `all database checks passed`. It needs no accounts.

### 2. Create the Supabase project

1. Go to [supabase.com/dashboard](https://supabase.com/dashboard) → **New project**.
   Name it `kasmun-vote`, choose a strong database password (save it somewhere), pick the region
   closest to your school (e.g. *Frankfurt* or *Bahrain* for the Gulf), and create it.
2. Wait about a minute until it's ready.

### 3. Create the database

1. In the project, open **SQL Editor** → **New query**.
2. Open `supabase/migrations/20261204000000_init.sql` from this folder in any text editor,
   copy **all** of it, paste it in, press **Run**. You should see "Success. No rows returned".
3. New query again. Copy all of `supabase/seed.sql`, paste, **Run**.
4. Check **Table Editor**: you should see `committees` (20 rows), `settings` (1 row), and empty
   `profiles`, `votes`, `admin_log`.

<details><summary>Prefer the command line?</summary>

```bash
npx supabase login
```
```bash
npx supabase link --project-ref YOUR-PROJECT-REF
```
```bash
npx supabase db push --include-seed
```
</details>

### 4. Turn on sign-in

In Supabase:

1. **Authentication → Sign In / Providers**:
   - turn on **Allow anonymous sign-ins** (this is how voters get one account per device),
   - turn **Email**, Google and every other provider **off**.
2. **Authentication → Rate Limits**: raise *anonymous users* to about **1000 per hour**, because a whole
   school can share one Wi-Fi address.
3. **Authentication → URL Configuration**:
   - **Site URL**: your final address, e.g. `https://kasmun-vote.vercel.app`.
   - **Redirect URLs**: add `https://kasmun-vote.vercel.app/auth/callback` and `http://localhost:3000/auth/callback`.
With the CLI, steps 1–3 are in `supabase/config.jsonc`: run `npx supabase config push`.

> **About per-device voting:** it stops honest double taps and repeat votes from the same phone, but a
> determined person could vote again from another phone or a private tab. Watch the **Votes** page in
> admin and flag anything odd (for example many votes from the same name or school in a burst).

### 5. Copy your keys

In Supabase: **Project Settings → API Keys**. You need:

| name in this app | where | secret? |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project Settings → Data API → Project URL | no |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | API Keys → **Publishable key** (`sb_publishable_…`). Older projects: the `anon` key | no |
| `SUPABASE_SECRET_KEY` | API Keys → **Secret key** (`sb_secret_…`). Older projects: the `service_role` key | **yes: server only** |

Plus two you make up:

- `ADMIN_PASSWORD_HASH`: the admin password, scrambled. Make it with
  `npm run admin:hash -- "your password"` and paste the whole `scrypt:…` line it prints.
  The password itself is never stored anywhere.
- `RESULTS_GATE_SECRET`: any long random text. Make one with:

```bash
openssl rand -base64 32
```

To run locally: copy `.env.example` to `.env.local`, fill in the values, then:

```bash
npm run dev
```

and open http://localhost:3000.

> The secret key bypasses all security rules. Never put it in a variable starting with `NEXT_PUBLIC_`,
> never paste it in chat or commit it. This app only reads it on the server.

### 6. Deploy on Vercel

1. Put this folder in a **GitHub** repository (GitHub Desktop is easiest: *Add existing repository* → *Publish*).
   `.env.local` is ignored automatically, so your keys don't go to GitHub.
2. [vercel.com/new](https://vercel.com/new) → **Import** that repository. Framework: Next.js (auto-detected).
3. Before pressing Deploy, open **Environment Variables** and add all of them from `.env.example`:
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`,
   `ADMIN_PASSWORD_HASH`, `RESULTS_GATE_SECRET`, `NEXT_PUBLIC_SITE_URL` (your Vercel address).
4. **Deploy.** When it's live, copy the address and make sure it matches the Site URL and
   Redirect URL you set in Supabase (step 4.3). If you change the address later, update both places.
5. **Settings → Functions → Function Region**: pick the region closest to your Supabase region
   (e.g. Frankfurt `fra1` for a Frankfurt database). This matters a lot for speed.

### 7. Before you open voting

Go to `https://your-site/admin` and enter the admin password. You stay signed in for 12 hours.

1. **Committees:** all 18 are visible, but their full names and descriptions are `[ADD …]` placeholders.
   Voters only see the acronym until you fill them in (placeholder text is never shown publicly).
   Edit each one under **committees**; the overview page lists any still missing.
2. **Settings:** set the opening and closing time (the seed sets "now" → 14 Jan 2027, 21:00 Gulf time),
   or use the manual **open now / close now** switches.
3. Do a test vote yourself from your phone, check `/results`, then remove your test vote in **Votes** if you like.

Changes in admin show on the public site within seconds.

### 8. During and after the vote

- **Overview:** live totals, breakdown by role and school (refreshes every 10 s).
- **Votes:** search, **flag** suspicious votes (flagged votes stop counting but are kept) or **remove** them.
- **Export CSV:** every vote with name, email, school, role and timestamps. Treat it as private.
- **Log:** every admin action, who did it and when.
- After closing time (or **close now**), the board at `/results` becomes public for everyone.

---

## How it holds up under load

The target is 1000 people on the site and 200 votes in 10 seconds.

- **Static pages.** The landing page and the committee list are built once and served from Vercel's CDN.
  When an admin edits committees, they are rebuilt right away.
- **Cheap voting.** Each vote is one database call: an atomic `insert … on conflict (user_id) do update`.
  The `user_id` is `unique`, so a second row can't exist even under double taps or retries.
- **One query for the board.** Live results come from a single aggregate query, cached for 5 seconds
  per server. Phones poll every 7 seconds and pause when the tab is hidden.
- **Pooled connections.** The app never opens its own Postgres connections. Every call goes through
  Supabase's HTTP API, whose connection pool sits in front of the database. `votes.committee_id`
  is indexed.
- **Failures are safe.** If a vote fails, the phone keeps your pick and retries with backoff,
  showing "retrying safely". Retrying is safe because the vote is an upsert.
- **Rate limits are per account, not per Wi-Fi.** Each account gets 12 vote requests a minute on the
  server, plus a 3-second cooldown in the database between changes. The per-IP limit is set high
  (3000 a minute) because a whole school can share one IP.

Run the load test against a staging copy before the event: see [scripts/loadtest/README.md](scripts/loadtest/README.md).

## Security, in short

- Row Level Security is on for every table. Voters can read and write only their own profile and
  vote; they can't see anyone else's. Raw votes, profiles and the admin log are never public.
- Votes go through the `cast_vote` database function. Your identity comes from your sign-in token,
  never from the request. The database itself refuses votes outside the voting window, votes for
  hidden committees, and votes without a profile, even from the admin key.
- Admin checks happen on the server on every page and action: a signed, httpOnly cookie that is
  only issued for the right password. Wrong guesses are slowed down and limited to 8 per 15 minutes.
- The public board shows only committee totals, never voter names.

## Fonts

The brand fonts (Blanka, TT Rqnd Pro Ultrawide, Neo Tech Pro) weren't among the files I received,
so the site uses close free substitutes from Google Fonts:

| brand font | stand-in | used for |
|---|---|---|
| Blanka | **Oxanium** ExtraBold | display headlines, acronyms (caps, ≥ 48 px) |
| TT Rqnd Pro Ultrawide | **Michroma** | labels, chips, buttons (caps, +0.3em) |
| Neo Tech Pro | **Exo 2** | system lines and body (lowercase, +0.15em) |

To switch to the licensed files, put the `.woff2` files in `src/app/fonts/` and replace the three
`next/font/google` calls in `src/app/layout.tsx` with `next/font/local`, keeping the same
`variable` names (`--font-blanka`, `--font-rqnd`, `--font-neotech`). Nothing else needs changing.
After the swap, check the cut's position: it is tuned with `--display-cap-top` / `--display-cap-h` in `globals.css`.

## Useful commands

```bash
npm run dev          # local site on http://localhost:3000
npm run build        # production build
npm run lint         # code checks
npm run typecheck    # TypeScript checks
npm run test:db      # database rules test (no accounts needed)
```
