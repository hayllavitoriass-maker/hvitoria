"use client";
import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { errMsg, usePrefs } from "@/components/providers";

function Toggle({ label, desc, on, onChange, disabled }: { label: string; desc: string; on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={() => onChange(!on)}
      className="flex w-full items-center gap-4 rounded-2xl border border-line bg-white px-4 py-3 text-left transition disabled:opacity-50">
      <span className="flex-1"><span className="block font-bold">{label}</span><span className="block text-xs text-ink-soft">{desc}</span></span>
      <span className={`relative h-8 w-14 shrink-0 rounded-full transition ${on ? "bg-bubblegum" : "bg-line"}`}>
        <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? "left-7" : "left-1"}`} />
      </span>
    </button>
  );
}

export function PrefToggles() {
  const { prefs, setPref, features, sfx } = usePrefs();
  return (
    <div className="mt-4 space-y-3">
      <Toggle label="Sons de interação" desc={features.sounds ? "Pops e brilhos suaves ao tocar nas coisas." : "Desativado pela administração."} on={prefs.sounds && features.sounds}
        disabled={!features.sounds} onChange={(v) => { setPref("sounds", v); if (v) setTimeout(() => sfx("pop"), 50); }} />
      <Toggle label="Música de fundo" desc={features.music ? "Uma caixinha de música bem baixinha." : "Desativado pela administração."} on={prefs.music && features.music}
        disabled={!features.music} onChange={(v) => setPref("music", v)} />
      <Toggle label="Reduzir animações" desc="Menos movimento, mesma fofura." on={prefs.calm} onChange={(v) => setPref("calm", v)} />
    </div>
  );
}

export function PasswordForm() {
  const { toast, sfx } = usePrefs();
  const [pw, setPw] = useState(""); const [pw2, setPw2] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < 8) return toast("Use pelo menos 8 caracteres.", { tone: "error" });
    if (pw !== pw2) return toast("As senhas não são iguais.", { tone: "error" });
    setBusy(true);
    const { error } = await supabaseBrowser().auth.updateUser({ password: pw });
    setBusy(false);
    if (error) { sfx("error"); return toast(errMsg(error), { tone: "error" }); }
    sfx("success"); toast("Senha alterada!", { emoji: "🔐" }); setPw(""); setPw2("");
  }
  return (
    <form onSubmit={submit} className="mt-4 space-y-3">
      <div><label className="label" htmlFor="npw">Nova senha</label><input id="npw" type="password" autoComplete="new-password" className="field" value={pw} onChange={(e) => setPw(e.target.value)} /></div>
      <div><label className="label" htmlFor="npw2">Repita a nova senha</label><input id="npw2" type="password" autoComplete="new-password" className="field" value={pw2} onChange={(e) => setPw2(e.target.value)} /></div>
      <button className="btn btn-primary w-full" disabled={busy || !pw}>{busy ? "Salvando…" : "Alterar senha"}</button>
    </form>
  );
}

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

export function InstallHelp() {
  const [evt, setEvt] = useState<BIPEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    setInstalled(window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true);
    const h = (e: Event) => { e.preventDefault(); setEvt(e as BIPEvent); };
    window.addEventListener("beforeinstallprompt", h);
    return () => window.removeEventListener("beforeinstallprompt", h);
  }, []);
  if (installed) return <p className="mt-2 text-[15px]">✨ Você já está usando o Besties como app. Perfeito!</p>;
  return (
    <div className="mt-3 space-y-3 text-[15px]">
      {evt && <button className="btn btn-primary w-full" onClick={async () => { await evt.prompt(); setEvt(null); }}>Instalar o app agora</button>}
      <div className="rounded-2xl bg-blush/50 px-4 py-3"><b>iPhone (Safari):</b> toque em <b>Compartilhar</b> ⬆️ e depois em <b>Adicionar à Tela de Início</b>.</div>
      <div className="rounded-2xl bg-lilac/50 px-4 py-3"><b>Android (Chrome):</b> abra o menu ⋮ e toque em <b>Instalar app</b>.</div>
    </div>
  );
}
