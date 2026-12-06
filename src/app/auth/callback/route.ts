import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

const safeNext = (n: string | null) => (n && n.startsWith("/") && !n.startsWith("//") ? n : "/vote");

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const next = safeNext(url.searchParams.get("next"));
  const failTo = "/sign-in?error=";
  if (!code) return NextResponse.redirect(new URL(failTo + "missing_code", url.origin));

  const db = await supabaseServer();
  const { data, error } = await db.auth.exchangeCodeForSession(code);
  if (error || !data.user) return NextResponse.redirect(new URL(failTo + "sign_in_failed", url.origin));

  const { data: profile } = await db.from("profiles").select("id").eq("id", data.user.id).maybeSingle();
  const dest = profile ? next : `/profile?next=${encodeURIComponent(next)}`;
  return NextResponse.redirect(new URL(dest, url.origin));
}
