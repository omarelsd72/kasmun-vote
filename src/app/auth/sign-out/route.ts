import { NextResponse } from "next/server";
import { GATE_COOKIE } from "@/lib/gate";
import { sameOrigin } from "@/lib/http";
import { supabaseServer } from "@/lib/supabase/server";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return new Response("forbidden", { status: 403 });
  const db = await supabaseServer();
  await db.auth.signOut();
  const res = NextResponse.redirect(new URL("/", req.url), { status: 303 });
  res.cookies.delete(GATE_COOKIE);
  return res;
}
