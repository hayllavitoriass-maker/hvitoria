"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { motion } from "motion/react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Bracelet, Heart, ScatterDeco } from "@/components/deco";
import { DiaryIntro } from "@/components/diary-intro";
import { usePrefs } from "@/components/providers";

const ERRORS: Record<string, string> = {
  "sem-acesso": "Essa conta não faz parte do clube. Fale com a Hay para receber um convite ♡",
  "link-expirado": "Esse link expirou ou já foi usado. Peça um novo.",
};

export function LoginForm({ next, erro }: { next?: string; erro?: string }) {
  const router = useRouter();
  const { sfx } = usePrefs();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(erro ? ERRORS[erro] ?? null : null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    const sb = supabaseBrowser();
    if (erro === "sem-acesso") await sb.auth.signOut();
    const { error } = await sb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (error) {
      setBusy(false); sfx("error");
      setError(/invalid/i.test(error.message) ? "E-mail ou senha não conferem." : error.message);
      return;
    }
    sfx("success");
    const dest = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
    router.replace(dest); router.refresh();
  }

  return (
    <>
      <DiaryIntro opening="Five girls. One friendship. Endless stories." storageKey="bmc:intro-login" />
      <ScatterDeco />
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="relative">
        <p className="kicker text-center">members only ♡</p>
        <h1 className="title-pop mt-2 text-center text-[3.2rem]">Besties<br />Match Club</h1>
        <p className="font-serif mt-3 text-center text-lg italic text-ink-soft">How well do we really know each other?</p>
        <Bracelet word="besties" className="mx-auto mt-4 justify-center" />

        <form onSubmit={submit} className="paper mt-8 space-y-4 p-6">
          <span className="tape" />
          <div>
            <label className="label" htmlFor="email">E-mail</label>
            <input id="email" type="email" autoComplete="email" inputMode="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="password">Senha</label>
            <input id="password" type="password" autoComplete="current-password" required minLength={6} className="field" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {error && <p role="alert" className="rounded-2xl bg-blush px-4 py-3 text-sm font-semibold text-cherry">{error}</p>}
          <button className="btn btn-primary w-full" disabled={busy}>
            {busy ? "Abrindo o diário…" : <>Entrar no clube <Heart size={18} color="#fff" /></>}
          </button>
          <Link href="/recuperar-senha" className="block text-center text-sm font-semibold text-ink-soft underline-offset-4 hover:underline">Esqueci minha senha</Link>
        </form>
        <p className="mt-6 text-center text-sm text-ink-soft">Ainda não tem conta? O acesso é só por <b>convite secreto</b> da Hay.</p>
      </motion.div>
    </>
  );
}
