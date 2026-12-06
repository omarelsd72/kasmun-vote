// Deletes every load-test voter (and, by cascade, their profiles and votes)
// from the staging project.   npm run loadtest:cleanup
import { DOMAIN, call, need } from "./_env.mjs";

const secret = need("SUPABASE_SECRET_KEY");
if (process.env.I_AM_ON_STAGING !== "yes") {
  console.error("set I_AM_ON_STAGING=yes in .env.loadtest to confirm this is not the live project.");
  process.exit(1);
}
const suffix = `@${DOMAIN()}`;
// collect first, then delete, so paging is not disturbed by the deletes
const mine = [];
for (let page = 1; ; page++) {
  const list = await call(`/auth/v1/admin/users?page=${page}&per_page=1000`, { key: secret });
  const users = list.users ?? [];
  mine.push(...users.filter((u) => u.email?.endsWith(suffix) && u.user_metadata?.loadtest));
  if (users.length < 1000) break;
}
for (const u of mine) await call(`/auth/v1/admin/users/${u.id}`, { key: secret, method: "DELETE" });
console.log(`removed ${mine.length} load-test voters`);
