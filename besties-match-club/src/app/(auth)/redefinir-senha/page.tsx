"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Lock } from "@/components/deco";

export default function Page() {
  const router = useRouter();
  const [pw, setPw] = useState(""); const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(null);
    if (pw.length < 8) return setError("Use pelo menos 8 caracteres.");
    if (pw !== pw2) return setError("As senhas não são iguais.");
    setBusy(true);
    const { error } = await supabaseBrowser().auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return setError(/session/i.test(error.message) ? "O link expirou. Peça um novo." : error.message);
    router.replace("/?senha=ok"); router.refresh();
  }

  return (
    <form onSubmit={submit} className="paper space-y-4 p-6">
      <span className="tape" />
      <Lock size={44} className="mx-auto" />
      <h1 className="font-display text-center text-3xl text-cherry">Nova senha</h1>
      <div><label className="label" htmlFor="pw">Nova senha</label><input id="pw" type="password" autoComplete="new-password" className="field" value={pw} onChange={(e) => setPw(e.target.value)} required /></div>
      <div><label className="label" htmlFor="pw2">Repita a senha</label><input id="pw2" type="password" autoComplete="new-password" className="field" value={pw2} onChange={(e) => setPw2(e.target.value)} required /></div>
      {error && <p role="alert" className="rounded-2xl bg-blush px-4 py-3 text-sm font-semibold text-cherry">{error}</p>}
      <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Salvando…" : "Salvar e entrar"}</button>
    </form>
  );
}
