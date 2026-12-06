import "server-only";
import { createHmac, scryptSync, timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/lib/env.server";

// One organiser, one password. The password itself is never stored: ADMIN_PASSWORD_HASH holds
// "scrypt:<salt>:<hash>" (make one with `npm run admin:hash -- "your password"`).
// A signed, httpOnly cookie keeps the organiser signed in for 12 hours.

export const ADMIN_COOKIE = "ka";
export const ADMIN_SESSION_SECONDS = 12 * 60 * 60;

export function passwordMatches(password: string) {
  const stored = serverEnv().adminHash;
  const [kind, salt, hash] = stored.split(":");
  if (kind !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64url");
  const actual = scryptSync(password.normalize("NFKC"), Buffer.from(salt, "base64url"), expected.length);
  return timingSafeEqual(actual, expected);
}

function key() {
  const { gate, secret, adminHash } = serverEnv();
  // tied to the password hash, so changing the password signs everyone out
  return createHmac("sha256", gate || secret).update(`admin-session:${adminHash}`).digest();
}

export function makeAdminToken(now = Date.now()) {
  const exp = Math.floor(now / 1000) + ADMIN_SESSION_SECONDS;
  return `${exp}.${createHmac("sha256", key()).update(String(exp)).digest("base64url")}`;
}

export function adminTokenValid(token: string | undefined, now = Date.now()) {
  if (!token || !serverEnv().adminHash) return false;
  const [exp, sig] = token.split(".");
  if (!exp || !sig || Number(exp) * 1000 < now) return false;
  const good = Buffer.from(createHmac("sha256", key()).update(exp).digest("base64url"));
  const given = Buffer.from(sig);
  return good.length === given.length && timingSafeEqual(good, given);
}

export const adminCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict" as const,
  path: "/",
  maxAge: ADMIN_SESSION_SECONDS,
};
