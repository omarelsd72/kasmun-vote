import "server-only";
import { connection } from "next/server";
import { cache } from "react";
import { supabaseForToken, supabaseServer } from "@/lib/supabase/server";
import { cookies } from "next/headers";
import { ADMIN_COOKIE, adminTokenValid } from "@/lib/admin-session";

export type Session = {
  userId: string;
  email: string | null;
  db: Awaited<ReturnType<typeof supabaseServer>> | ReturnType<typeof supabaseForToken>;
};

/**
 * The signed-in user, taken from the verified session JWT (cookie, or a bearer
 * token for scripted load tests). The user id never comes from the request body.
 */
export async function getSession(req?: Request): Promise<Session | null> {
  const auth = req?.headers.get("authorization");
  if (auth?.startsWith("Bearer ")) {
    const token = auth.slice(7).trim();
    const db = supabaseForToken(token);
    const { data, error } = await db.auth.getClaims(token);
    if (error || !data?.claims?.sub || data.claims.role !== "authenticated") return null;
    return { userId: data.claims.sub, email: (data.claims.email as string) || null, db };
  }
  const db = await supabaseServer();
  const { data, error } = await db.auth.getClaims();
  if (error || !data?.claims?.sub || data.claims.role !== "authenticated") return null;
  return { userId: data.claims.sub, email: (data.claims.email as string) || null, db };
}

/** Admin check, always on the server: a valid signed admin cookie (see admin-session.ts). */
export const getAdmin = cache(async function getAdmin(): Promise<{ email: string } | null> {
  await connection(); // always evaluated per request, never prerendered
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  return adminTokenValid(token) ? { email: "admin" } : null;
});
