import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon|apple-icon|icons/|media/|.*\\.(?:png|jpg|jpeg|svg|webp|gif|ico|txt)$).*)"],
};
