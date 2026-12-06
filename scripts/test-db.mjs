// Runs the real migration + seed inside an embedded Postgres (PGlite) with a small
// stand-in for Supabase's auth schema and roles, then checks the security rules.
// Usage: npm run test:db
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const db = new PGlite();
let failures = 0;
const ok = (name) => console.log(`  ok   ${name}`);
const fail = (name, e) => {
  failures++;
  console.log(`  FAIL ${name}${e ? ": " + (e.message ?? e) : ""}`);
};
async function expectOk(name, fn) {
  try {
    await fn();
    ok(name);
  } catch (e) {
    fail(name, e);
  }
}
async function expectError(name, fn, match) {
  try {
    await fn();
    fail(name, "expected an error");
  } catch (e) {
    if (match && !String(e.message + " " + (e.hint ?? "")).match(match)) fail(name, e);
    else ok(name);
  }
}

// --- Supabase stand-ins -----------------------------------------------------
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create function auth.role() returns text language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.role', true), '') $$;
  grant usage on schema public, auth to anon, authenticated, service_role;
  grant execute on all functions in schema auth to anon, authenticated, service_role;
  alter default privileges in schema public grant select, insert, update, delete on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant usage, select on sequences to anon, authenticated, service_role;
`);

for (const f of readdirSync(join(root, "supabase/migrations")).sort()) {
  await db.exec(readFileSync(join(root, "supabase/migrations", f), "utf8"));
  console.log(`migration ${f} applied`);
}
await db.exec(readFileSync(join(root, "supabase/seed.sql"), "utf8"));
console.log("seed applied\n");

const U1 = "11111111-1111-1111-1111-111111111111";
const U2 = "22222222-2222-2222-2222-222222222222";
await db.exec(`insert into auth.users values ('${U1}','One@Example.com'), ('${U2}','two@example.com')`);

const ids = Object.fromEntries(
  (await db.query("select acronym, id from public.committees")).rows.map((r) => [r.acronym, r.id]),
);

async function as(uid, fn) {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${uid}',false); select set_config('request.jwt.claim.role','authenticated',false);`);
  try {
    return await fn();
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub','',false); select set_config('request.jwt.claim.role','',false);`);
  }
}
async function asAnon(fn) {
  await db.exec(`set role anon`);
  try {
    return await fn();
  } finally {
    await db.exec(`reset role`);
  }
}

console.log("seed");
await expectOk("18 committees seeded, all visible", async () => {
  const r = await db.query("select count(*)::int n, count(*) filter (where not hidden)::int v from public.committees");
  if (r.rows[0].n !== 18 || r.rows[0].v !== 18) throw new Error(JSON.stringify(r.rows[0]));
});
// keep one committee hidden for the rules below
await db.exec(`update public.committees set hidden = true where acronym in ('WHO','IEIC','ES','CJ','IMF','RA','UNSC','ISF','UNODC','META','ARA','GA','NTS','UNF','ERC')`);
const U3 = "33333333-3333-3333-3333-333333333333";
await db.exec(`insert into auth.users values ('${U3}', null)`);

console.log("profiles");
await expectError("vote before profile is refused", () =>
  as(U1, () => db.query("select * from public.cast_vote($1)", [ids.FAC])), /profile_missing|profile missing/);
await expectOk("user creates own profile; email comes from auth", () =>
  as(U1, async () => {
    await db.query("insert into public.profiles (id,email,full_name,school,role) values ($1,'fake@evil.com','  Test One ','KAS','delegate')", [U1]);
    const r = await db.query("select email, full_name from public.profiles where id=$1", [U1]);
    if (r.rows[0].email !== "one@example.com" || r.rows[0].full_name !== "Test One") throw new Error(JSON.stringify(r.rows[0]));
  }));
await expectError("user cannot create a profile for someone else", () =>
  as(U1, () => db.query("insert into public.profiles (id,email,full_name,school,role) values ($1,'x@y.z','Two','KAS','chair')", [U2])));
await expectOk("U2 creates own profile", () =>
  as(U2, () => db.query("insert into public.profiles (id,email,full_name,school,role) values ($1,'x','Test Two','Other School','chair')", [U2])));
await expectOk("users see only their own profile", () =>
  as(U1, async () => {
    const r = await db.query("select id from public.profiles");
    if (r.rows.length !== 1 || r.rows[0].id !== U1) throw new Error(JSON.stringify(r.rows));
  }));
await expectError("anon cannot read profiles", () =>
  asAnon(async () => {
    const r = await db.query("select * from public.profiles");
    if (r.rows.length === 0) throw new Error("permission denied (no rows)");
  }));

await expectOk("device voter (no email) can create a profile", () =>
  as(U3, () => db.query("insert into public.profiles (id,email,full_name,school,role) values ($1,'','Device Voter','KAS','other')", [U3])));

console.log("voting");
await expectOk("cast_vote inserts", () =>
  as(U1, async () => {
    const r = await db.query("select * from public.cast_vote($1)", [ids.FAC]);
    if (!r.rows[0].changed) throw new Error("not changed");
  }));
await expectOk("repeat of the same vote is a no-op (double tap)", () =>
  as(U1, async () => {
    const r = await db.query("select * from public.cast_vote($1)", [ids.FAC]);
    if (r.rows[0].changed) throw new Error("changed twice");
  }));
await expectError("switching again within 3 s is rate limited", () =>
  as(U1, () => db.query("select * from public.cast_vote($1)", [ids.CC])), /rate_limited|too many/);
await expectOk("switch allowed after cooldown, still one row", async () => {
  await db.exec(`update public.votes set updated_at = now() - interval '10 seconds'`);
  await as(U1, () => db.query("select * from public.cast_vote($1)", [ids.CC]));
  const r = await db.query("select count(*)::int n, max(committee_id::text) c from public.votes where user_id=$1", [U1]);
  if (r.rows[0].n !== 1 || r.rows[0].c !== ids.CC) throw new Error(JSON.stringify(r.rows[0]));
});
await expectError("hidden committee is rejected", () =>
  as(U2, () => db.query("select * from public.cast_vote($1)", [ids.WHO])), /committee_unavailable|not available/);
await expectError("direct insert for another user is rejected by RLS", () =>
  as(U2, () => db.query("insert into public.votes (user_id, committee_id) values ($1,$2)", [U1, ids.FAC])));
await expectOk("direct insert of own vote is allowed (RLS) and checked by trigger", () =>
  as(U2, () => db.query("insert into public.votes (user_id, committee_id) values ($1,$2)", [U2, ids.SYEC])));
await expectError("user cannot set flagged on own vote (no column grant)", () =>
  as(U2, () => db.query("update public.votes set flagged = false where user_id=$1", [U2])));
await expectOk("users see only their own vote", () =>
  as(U2, async () => {
    const r = await db.query("select user_id from public.votes");
    if (r.rows.length !== 1 || r.rows[0].user_id !== U2) throw new Error(JSON.stringify(r.rows));
  }));
await expectError("authenticated cannot run get_results", () => as(U1, () => db.query("select * from public.get_results()")));
await expectError("anon cannot run cast_vote", () => asAnon(() => db.query("select * from public.cast_vote($1)", [ids.FAC])));

console.log("results");
await expectOk("get_results aggregates and skips flagged votes", async () => {
  let r = await db.query("select acronym, votes::int from public.get_results()");
  const m = Object.fromEntries(r.rows.map((x) => [x.acronym, x.votes]));
  if (r.rows.length !== 3 || m.CC !== 1 || m.SYEC !== 1 || m.FAC !== 0) throw new Error(JSON.stringify(r.rows));
  await db.query("update public.votes set flagged = true, flag_reason='test' where user_id=$1", [U2]);
  r = await db.query("select acronym, votes::int from public.get_results()");
  if (Object.fromEntries(r.rows.map((x) => [x.acronym, x.votes])).SYEC !== 0) throw new Error("flagged counted");
});
await expectOk("admin_breakdown groups by role and school", async () => {
  const r = await db.query("select * from public.admin_breakdown()");
  if (r.rows.length !== 1 || r.rows[0].role !== "delegate") throw new Error(JSON.stringify(r.rows));
});

console.log("voting window");
await db.exec(`update public.settings set mode='force_closed'`);
await expectError("closed: vote change rejected", () =>
  as(U1, () => db.query("select * from public.cast_vote($1)", [ids.FAC])), /voting_closed|closed/);
await expectError("closed: even the service role cannot insert", () =>
  db.query("insert into public.votes (user_id, committee_id) values ($1,$2) on conflict (user_id) do update set committee_id = excluded.committee_id", [U1, ids.FAC]));
await expectOk("closed: admin can still flag/unflag", () =>
  db.query("update public.votes set flagged = false, flag_reason = null where user_id=$1", [U2]));
await db.exec(`update public.settings set mode='auto', opens_at = now() + interval '1 day', closes_at = now() + interval '2 days'`);
await expectError("before opening: rejected", () =>
  as(U1, () => db.query("select * from public.cast_vote($1)", [ids.FAC])), /closed/);
await db.exec(`update public.settings set opens_at = now() - interval '2 days', closes_at = now() - interval '1 day'`);
await expectError("after closing: rejected", () =>
  as(U1, () => db.query("select * from public.cast_vote($1)", [ids.FAC])), /closed/);
await expectError("settings rejects opens_at after closes_at", () =>
  db.query("update public.settings set opens_at = now() + interval '5 days'"));
await db.exec(`update public.settings set mode='force_open'; update public.votes set updated_at = now() - interval '10 seconds'`);
await expectOk("force_open: accepted", () => as(U1, () => db.query("select * from public.cast_vote($1)", [ids.FAC])));

console.log("committees & settings");
await expectError("anon cannot update committees", () =>
  asAnon(() => db.query("update public.committees set hidden = false")).then(async () => {
    const r = await db.query("select count(*)::int n from public.committees where not hidden");
    if (r.rows[0].n === 3) throw new Error("no rows changed (blocked)");
  }));
await expectOk("anon reads only visible committees", () =>
  asAnon(async () => {
    const r = await db.query("select count(*)::int n from public.committees");
    if (r.rows[0].n !== 3) throw new Error(String(r.rows[0].n));
  }));
await expectError("authenticated cannot read admin_log", () => as(U1, () => db.query("select * from public.admin_log")));
await expectError("hidden committee with votes cannot be deleted", () =>
  db.query("delete from public.committees where id = $1", [ids.FAC]));
await expectOk("swap_committee_positions", async () => {
  await db.query("select public.swap_committee_positions($1,$2)", [ids.SYEC, ids.CC]);
  const r = await db.query("select acronym, position from public.committees where acronym in ('SYEC','CC') order by position");
  if (r.rows[0].acronym !== "CC") throw new Error(JSON.stringify(r.rows));
});

console.log(failures ? `\n${failures} check(s) failed` : "\nall database checks passed");
process.exit(failures ? 1 : 0);
