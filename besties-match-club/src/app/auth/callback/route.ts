import { redirectTo } from "@/lib/redirect";
import type { NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const n = url.searchParams.get("next");
  const next = n && n.startsWith("/") && !n.startsWith("//") ? n : "/";
  if (code) {
    const supabase = await supabaseServer();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return redirectTo(next);
  }
  return redirectTo("/entrar?erro=link-expirado");
}
