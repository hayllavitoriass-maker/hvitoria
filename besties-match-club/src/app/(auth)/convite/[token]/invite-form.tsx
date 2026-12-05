"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { acceptInvite } from "@/lib/actions";
import { Bow, Bracelet, Envelope, Heart } from "@/components/deco";
import { usePrefs } from "@/components/providers";

export function InviteForm({ token, info }: { token: string; info: { display_name: string; color: string; emoji: string; group_name: string } }) {
  const router = useRouter();
  const { sfx } = usePrefs();
  const [opened, setOpened] = useState(false);
  const [email, setEmail] = useState(""); const [pw, setPw] = useState(""); const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(null);
    if (pw.length < 8) return setError("A senha precisa ter pelo menos 8 caracteres.");
    if (pw !== pw2) return setError("As senhas não são iguais.");
    setBusy(true);
    const r = await acceptInvite(token, email, pw);
    setBusy(false);
    if (r.error) { sfx("error"); return setError(r.error); }
    sfx("success");
    router.replace("/perfil?bem-vinda=1"); router.refresh();
  }

  return (
    <AnimatePresence mode="wait">
      {!opened ? (
        <motion.button key="env" type="button" onClick={() => { setOpened(true); sfx("whoosh"); }} className="mx-auto flex flex-col items-center gap-4"
          initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: .9, rotate: -4 }}>
          <p className="kicker">psiu, {info.display_name}…</p>
          <motion.div animate={{ rotate: [-2, 2, -2] }} transition={{ repeat: Infinity, duration: 2.4 }}>
            <Envelope size={220} color={info.color} />
          </motion.div>
          <p className="font-display text-3xl text-cherry">você recebeu um convite secreto</p>
          <span className="btn btn-primary">Abrir a cartinha <Heart size={18} color="#fff" /></span>
        </motion.button>
      ) : (
        <motion.form key="form" onSubmit={submit} className="paper paper-lined relative space-y-4 p-6"
          initial={{ opacity: 0, y: 40, rotate: 2 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ type: "spring", stiffness: 160, damping: 18 }}>
          <Bow size={56} color={info.color} className="absolute -top-7 left-1/2 -translate-x-1/2" />
          <div className="pt-4 text-center">
            <p className="text-5xl" aria-hidden>{info.emoji}</p>
            <h1 className="font-display mt-2 text-[2.1rem] leading-none text-cherry">Bem-vinda, {info.display_name}!</h1>
            <p className="font-hand mt-2 text-2xl text-ink">Crie sua chave do {info.group_name}.</p>
            <Bracelet word={info.display_name} className="mt-3 justify-center" />
          </div>
          <div><label className="label" htmlFor="email">Seu e-mail</label><input id="email" type="email" autoComplete="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <div><label className="label" htmlFor="pw">Crie uma senha</label><input id="pw" type="password" autoComplete="new-password" required className="field" value={pw} onChange={(e) => setPw(e.target.value)} /></div>
          <div><label className="label" htmlFor="pw2">Repita a senha</label><input id="pw2" type="password" autoComplete="new-password" required className="field" value={pw2} onChange={(e) => setPw2(e.target.value)} /></div>
          {error && <p role="alert" className="rounded-2xl bg-blush px-4 py-3 text-sm font-semibold text-cherry">{error}</p>}
          <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Costurando sua pulseirinha…" : "Entrar no clube"}</button>
          <p className="text-center text-xs text-ink-soft">Esse convite é pessoal e funciona uma única vez.</p>
        </motion.form>
      )}
    </AnimatePresence>
  );
}
