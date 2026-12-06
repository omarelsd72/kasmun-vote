import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/lib/env.server";

// A signed cookie that says "this account has voted", so the results endpoint can
// let a voter in without a database lookup on every poll.
export const GATE_COOKIE = "kv";

function sign(userId: string) {
  const { gate, secret } = serverEnv();
  const key = gate || secret;
  if (!key) throw new Error("RESULTS_GATE_SECRET is not set");
  return createHmac("sha256", key).update(`voted:${userId}`).digest("base64url");
}

export function gateValue(userId: string) {
  return sign(userId);
}

export function gateValid(userId: string, value: string | undefined) {
  if (!value) return false;
  const a = Buffer.from(sign(userId));
  const b = Buffer.from(value);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const gateCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: 60 * 60 * 24 * 60,
};
