import { createClient } from "@supabase/supabase-js";
import Link from "next/link";
import { InviteForm } from "./invite-form";

export const metadata = { title: "Convite secreto" };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  const { data } = /^[a-f0-9]{48}$/.test(token) ? await anon.rpc("invite_info", { p_token: token }) : { data: null };
  if (!data) {
    return (
      <div className="paper p-6 text-center">
        <span className="tape" />
        <p className="text-5xl">💌</p>
        <h1 className="font-display mt-3 text-3xl text-cherry">Convite indisponível</h1>
        <p className="mt-3 text-ink-soft">Esse convite expirou ou já foi usado. Peça um novo para a Hay ♡</p>
        <Link href="/entrar" className="btn btn-soft mt-5">Ir para o login</Link>
      </div>
    );
  }
  return <InviteForm token={token} info={data as { display_name: string; color: string; emoji: string; group_name: string }} />;
}
