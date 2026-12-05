import { redirectTo } from "@/lib/redirect";
import { supabaseServer } from "@/lib/supabase/server";

export async function POST() {
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  return redirectTo("/entrar", 303);
}
