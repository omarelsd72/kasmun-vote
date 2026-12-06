# load test

Target: **1000 people on the site, 200 votes in 10 seconds**, with no failed or doubled votes.

Run it against a **staging** copy, never the live event:
a second Supabase project + a Vercel preview deployment that points at it.

## 1. one-time staging setup

1. Create a second Supabase project (e.g. `kasmun-vote-staging`). Run the migration and the seed on it,
   exactly as in the main guide.
2. In that staging project only: **Authentication → Sign In / Providers → Email → enable**.
   (Google sign-in can't be scripted, so the test voters use email + password.
   Leave Email **off** in the live project.)
3. Make some committees visible in staging (Admin → committees → show), or vote targets will be empty.
4. Deploy a Vercel preview with the staging keys (Vercel → Settings → Environment Variables → "Preview").

## 2. create test voters

Create `.env.loadtest` in the project folder (it is git-ignored):

```
SUPABASE_URL=https://YOUR-STAGING-REF.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
SUPABASE_SECRET_KEY=sb_secret_...
I_AM_ON_STAGING=yes
```

```bash
npm run loadtest:users -- 250
```

This makes 250 voters with profiles and saves their sign-in tokens to `scripts/loadtest/tokens.json`.
Tokens last about an hour, so run k6 straight after.

## 3. run k6

Install k6: https://grafana.com/docs/k6/latest/set-up/install-k6/ (macOS: `brew install k6`).

```bash
k6 run -e BASE_URL=https://YOUR-PREVIEW.vercel.app -e SUPABASE_URL=https://YOUR-STAGING-REF.supabase.co -e SUPABASE_PUBLISHABLE_KEY=sb_publishable_... scripts/loadtest/k6-vote.js
```

What it does (about 3½ minutes):

| scenario | what | when |
|---|---|---|
| `browse` | ramps to 1000 visitors opening `/` and `/vote` | 0:00 → 3:00 |
| `vote_burst` | 200 votes in 10 s (20/s), with retries like the real app; 1 in 10 double-taps | 1:00 → 1:10 |
| `board` | those 200 voters poll the live board every 7 s | 1:15 → 2:15 |

It **fails** (non-zero exit) if any of these break:

- under 1 % of requests fail (`http_req_failed`, `vote_failed`)
- votes: 95 % under 1.5 s, 99 % under 3 s
- pages: 95 % under 1 s · board: 95 % under 0.8 s
- at least 198 of 200 votes registered

At the end it prints the board total. If the staging project started empty, it must equal 200:
higher means a double vote, lower means lost votes.

Change the size with `-e BROWSERS=500 -e VOTES=100 -e VOTE_SECONDS=10`.

> Running 1000 virtual users from one laptop needs a decent connection. If your machine is the
> bottleneck (k6 warns about it), use Grafana Cloud k6 (`k6 cloud run ...`) or a cloud VM.

## 4. read the results

In the summary look at:

- `http_req_failed` → the error rate
- `vote_duration`, `page_duration`, `board_duration` → p95 / p99 response times
- `votes_registered`, `votes_repeat_noop` → votes counted, double taps safely ignored
- `checks` → should be 100 %

## 5. clean up

```bash
npm run loadtest:cleanup
```

Deletes every test voter (and their votes) from staging.
