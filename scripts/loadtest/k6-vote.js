// k6 load test: 1000 people on the site + 200 votes in 10 seconds.
//
//   k6 run -e BASE_URL=https://your-staging.vercel.app \
//          -e SUPABASE_URL=https://xxxx.supabase.co \
//          -e SUPABASE_PUBLISHABLE_KEY=sb_publishable_... \
//          scripts/loadtest/k6-vote.js
//
// Voter tokens come from scripts/loadtest/tokens.json (npm run loadtest:users -- 250).
// Run it against a STAGING deployment wired to a STAGING Supabase project.
import http from "k6/http";
import { check, sleep } from "k6";
import { SharedArray } from "k6/data";
import exec from "k6/execution";
import { Counter, Rate, Trend } from "k6/metrics";

const BASE = (__ENV.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const SB_URL = (__ENV.SUPABASE_URL || "").replace(/\/$/, "");
const SB_KEY = __ENV.SUPABASE_PUBLISHABLE_KEY || "";
const BROWSERS = Number(__ENV.BROWSERS || 1000);
const VOTES = Number(__ENV.VOTES || 200);
const VOTE_SECONDS = Number(__ENV.VOTE_SECONDS || 10);

const tokens = new SharedArray("tokens", () => JSON.parse(open("./tokens.json")));

const voteOk = new Counter("votes_registered");
const voteNoop = new Counter("votes_repeat_noop");
const voteFailed = new Rate("vote_failed");
const voteTime = new Trend("vote_duration", true);
const pageTime = new Trend("page_duration", true);
const boardTime = new Trend("board_duration", true);

export const options = {
  scenarios: {
    // 1000 people opening the landing page and the committee list, reading, scrolling.
    browse: {
      executor: "ramping-vus",
      exec: "browse",
      startVUs: 0,
      stages: [
        { duration: "45s", target: BROWSERS },
        { duration: "2m", target: BROWSERS },
        { duration: "15s", target: 0 },
      ],
      gracefulRampDown: "10s",
    },
    // 200 votes inside 10 seconds, in the middle of the browsing peak.
    vote_burst: {
      executor: "constant-arrival-rate",
      exec: "vote",
      rate: Math.ceil(VOTES / VOTE_SECONDS),
      timeUnit: "1s",
      duration: `${VOTE_SECONDS}s`,
      preAllocatedVUs: VOTES,
      maxVUs: VOTES,
      startTime: "60s",
    },
    // Those voters then sit on the live board, which polls every 7 seconds.
    board: {
      executor: "constant-vus",
      exec: "board",
      vus: Math.min(VOTES, tokens.length),
      duration: "60s",
      startTime: `${60 + VOTE_SECONDS + 5}s`,
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],
    vote_failed: ["rate<0.01"],
    vote_duration: ["p(95)<1500", "p(99)<3000"],
    page_duration: ["p(95)<1000"],
    board_duration: ["p(95)<800"],
    votes_registered: [`count>=${Math.floor(VOTES * 0.99)}`],
  },
  summaryTrendStats: ["avg", "med", "p(90)", "p(95)", "p(99)", "max"],
};

export function setup() {
  if (tokens.length < VOTES) throw new Error(`tokens.json has ${tokens.length} tokens, need ${VOTES}`);
  if (!SB_URL || !SB_KEY) throw new Error("set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY (-e ...)");
  // Visible committees, read the same way the public site reads them.
  const res = http.get(`${SB_URL}/rest/v1/committees?select=id&hidden=eq.false`, {
    headers: { apikey: SB_KEY, authorization: `Bearer ${SB_KEY}` },
  });
  const ids = res.json().map((r) => r.id);
  if (!ids.length) throw new Error("no visible committees on that project");
  const home = http.get(`${BASE}/`);
  if (home.status !== 200) throw new Error(`${BASE}/ returned ${home.status}`);
  return { ids };
}

const page = (path) => {
  const r = http.get(`${BASE}${path}`, { tags: { name: path } });
  pageTime.add(r.timings.duration);
  check(r, { [`${path} 200`]: (x) => x.status === 200 });
};

export function browse() {
  page("/");
  sleep(2 + Math.random() * 4);
  page("/vote");
  // the vote page checks who you are once; anonymous visitors get 401 by design
  const me = http.get(`${BASE}/api/me`, { tags: { name: "/api/me" }, responseCallback: http.expectedStatuses(200, 401) });
  check(me, { "/api/me answers": (x) => x.status === 200 || x.status === 401 });
  sleep(5 + Math.random() * 10);
}

function castVote(token, committeeId) {
  const r = http.post(`${BASE}/api/vote`, JSON.stringify({ committeeId }), {
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    tags: { name: "/api/vote" },
    responseCallback: http.expectedStatuses(200),
  });
  voteTime.add(r.timings.duration);
  return r;
}

export function vote(data) {
  const i = exec.scenario.iterationInTest;
  const token = tokens[i % tokens.length];
  const committeeId = data.ids[Math.floor(Math.random() * data.ids.length)];
  // like the real client: retry 5xx/429 with backoff, never with a different choice
  let r;
  for (let attempt = 0; attempt < 4; attempt++) {
    r = castVote(token, committeeId);
    if (r.status === 200 || (r.status < 500 && r.status !== 429)) break;
    sleep(0.4 * 2 ** attempt + Math.random() * 0.3);
  }
  const ok = check(r, { "vote 200": (x) => x.status === 200 });
  voteFailed.add(!ok);
  if (!ok) {
    console.warn(`vote ${i} → ${r.status} ${r.body}`);
    return;
  }
  voteOk.add(1);
  // 1 in 10 voters double-tap: the repeat must not count twice
  if (i % 10 === 0) {
    const again = castVote(token, committeeId);
    const same = check(again, { "double tap is a no-op": (x) => x.status === 200 && x.json("changed") === false });
    if (same) voteNoop.add(1);
  }
}

export function board() {
  const token = tokens[(exec.vu.idInTest - 1) % Math.min(VOTES, tokens.length)];
  const r = http.get(`${BASE}/api/results`, {
    headers: { authorization: `Bearer ${token}` },
    tags: { name: "/api/results" },
  });
  boardTime.add(r.timings.duration);
  check(r, { "board 200": (x) => x.status === 200 });
  sleep(7);
}

export function teardown() {
  const r = http.get(`${BASE}/api/results`, { headers: { authorization: `Bearer ${tokens[0]}` } });
  if (r.status === 200) console.log(`board total after the test: ${r.json("total")} votes (should equal voters, no doubles)`);
}
