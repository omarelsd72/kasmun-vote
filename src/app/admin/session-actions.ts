"use server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE, adminCookieOptions, makeAdminToken, passwordMatches } from "@/lib/admin-session";
import { serverEnv } from "@/lib/env.server";
import { rateLimit } from "@/lib/ratelimit";
import { supabaseAdmin } from "@/lib/supabase/server";

export type LoginState = { message: string } | null;

export async function adminLogin(_: LoginState, form: FormData): Promise<LoginState> {
  const h = await headers();
  const ip = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const rl = rateLimit(`admin-login:${ip}`, 8, 15 * 60_000);
  if (!rl.ok) return { message: `too many tries. wait ${Math.ceil(rl.retryAfter / 60)} min.` };

  if (!serverEnv().adminHash) return { message: "no admin password is set on the server (ADMIN_PASSWORD_HASH)." };
  const password = String(form.get("password") ?? "");
  if (!password || password.length > 200 || !passwordMatches(password)) {
    await new Promise((r) => setTimeout(r, 400)); // slow down guessing
    return { message: "wrong password." };
  }
  (await cookies()).set(ADMIN_COOKIE, makeAdminToken(), adminCookieOptions);
  await supabaseAdmin().from("admin_log").insert({ admin_email: "admin", action: "admin.sign_in", target: null, details: {} });
  redirect("/admin");
}

export async function adminLogout() {
  (await cookies()).delete(ADMIN_COOKIE);
  redirect("/admin");
}
