// Creates N throwaway voters on a STAGING Supabase project and writes their
// access tokens to scripts/loadtest/tokens.json for k6.
//
//   npm run loadtest:users -- 250
//
// Needs the Email provider switched on in that staging project (password sign-in),
// because Google sign-in cannot be scripted. Never run this against production.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { DOMAIN, call, need, pool } from "./_env.mjs";

const N = Number(process.argv[2] ?? 250);
if (!Number.isInteger(N) || N < 1 || N > 2000) {
  console.error("usage: npm run loadtest:users -- <count 1..2000>");
  process.exit(1);
}
const secret = need("SUPABASE_SECRET_KEY");
const publishable = need("SUPABASE_PUBLISHABLE_KEY");
if (process.env.I_AM_ON_STAGING !== "yes") {
  console.error("set I_AM_ON_STAGING=yes in .env.loadtest to confirm this is not the live project.");
  process.exit(1);
}

const password = randomBytes(24).toString("base64url"); // shared by this batch only, never stored
const roles = ["delegate", "delegate", "delegate", "chair", "executive_board", "other"];
const started = Date.now();
let done = 0;

const tokens = await pool(
  Array.from({ length: N }, (_, i) => i),
  10,
  async (i) => {
    const n = String(i + 1).padStart(4, "0");
    const email = `voter-${n}@${DOMAIN()}`;
    try {
      await call("/auth/v1/admin/users", {
        key: secret,
        method: "POST",
        body: { email, password, email_confirm: true, user_metadata: { loadtest: true } },
      });
    } catch (e) {
      if (!String(e.message).includes("already")) throw e;
      // left over from an earlier run: reset its password so we can sign in
      const list = await call(`/auth/v1/admin/users?per_page=1000`, { key: secret });
      const u = (list.users ?? []).find((x) => x.email === email);
      if (!u) throw e;
      await call(`/auth/v1/admin/users/${u.id}`, { key: secret, method: "PUT", body: { password } });
    }
    const session = await call("/auth/v1/token?grant_type=password", {
      key: publishable,
      method: "POST",
      body: { email, password },
    });
    await call("/rest/v1/profiles", {
      key: publishable,
      token: session.access_token,
      method: "POST",
      headers: { prefer: "resolution=merge-duplicates,return=minimal" },
      body: {
        id: session.user.id,
        email,
        full_name: `Load Test ${n}`,
        school: `Load Test School ${(i % 12) + 1}`,
        role: roles[i % roles.length],
      },
    });
    if (++done % 25 === 0 || done === N) process.stdout.write(`  ${done}/${N}\n`);
    return session.access_token;
  },
);

const out = fileURLToPath(new URL("./tokens.json", import.meta.url));
writeFileSync(out, JSON.stringify(tokens));
console.log(`\n${N} voters ready in ${((Date.now() - started) / 1000).toFixed(1)}s → scripts/loadtest/tokens.json`);
console.log("tokens expire after about an hour (your project's JWT expiry). run k6 now.");
