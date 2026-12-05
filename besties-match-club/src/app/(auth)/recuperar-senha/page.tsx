"use client";
import Link from "next/link";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { recoveryRedirect } from "@/lib/actions";
import { Envelope } from "@/components/deco";

export default function Page() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setState("busy"); setError(null);
    const { error } = await supabaseBrowser().auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: await recoveryRedirect() });
    if (error) { setState("idle"); setError(/rate/i.test(error.message) ? "Muitas tentativas. Espere alguns minutos." : error.message); return; }
    setState("sent");
  }

  return (
    <div className="paper p-6 text-center">
      <span className="tape" />
      <Envelope size={110} className="mx-auto" />
      <h1 className="font-display mt-3 text-3xl text-cherry">Esqueceu a senha?</h1>
      {state === "sent" ? (
        <p className="mt-3 text-ink-soft">Se esse e-mail for do clube, uma cartinha com o link de nova senha está a caminho. Confira também o spam ♡</p>
      ) : (
        <form onSubmit={submit} className="mt-4 space-y-4 text-left">
          <p className="text-center text-sm text-ink-soft">A gente te manda um link por e-mail. Se não chegar, a Hay pode gerar um link pelo painel dela.</p>
          <div>
            <label htmlFor="email" className="label">E-mail</label>
            <input id="email" type="email" required className="field" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          {error && <p role="alert" className="rounded-2xl bg-blush px-4 py-3 text-sm font-semibold text-cherry">{error}</p>}
          <button className="btn btn-primary w-full" disabled={state === "busy"}>{state === "busy" ? "Enviando…" : "Enviar link"}</button>
        </form>
      )}
      <Link href="/entrar" className="mt-5 inline-block text-sm font-semibold text-ink-soft underline-offset-4 hover:underline">Voltar para o login</Link>
    </div>
  );
}
