import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

// Fotos ficam num bucket PRIVADO. Este proxy só entrega para integrantes logadas (RLS do Storage).
export async function GET(_req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const key = path.map(decodeURIComponent).join("/");
  if (!/^[0-9a-f-]{36}\/[\w.-]+$/i.test(key)) return new NextResponse("Not found", { status: 404 });
  const supabase = await supabaseServer();
  const { data, error } = await supabase.storage.from("media").download(key);
  if (error || !data) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(data.stream(), {
    headers: {
      "Content-Type": data.type || "image/webp",
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
