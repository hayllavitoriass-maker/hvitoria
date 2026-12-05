"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Group, GroupSettings } from "@/lib/types";
import { errMsg, usePrefs } from "@/components/providers";

const FEATURES: [keyof NonNullable<GroupSettings["features"]>, string][] = [
  ["predictions", "Previsões (apostas antes da revelação)"], ["memories", "Mural de memórias"], ["universe", "Mapa da amizade"],
  ["awards", "Friendship Awards"], ["music", "Música de fundo"], ["sounds", "Sons de interação"],
];

export function SettingsAdmin({ group }: { group: Group }) {
  const router = useRouter();
  const { toast, sfx } = usePrefs();
  const s = group.settings;
  const [name, setName] = useState(group.name);
  const [slogan, setSlogan] = useState(group.slogan);
  const [texts, setTexts] = useState({ opening: "", welcome: "", reveal_intro: "", reveal_question: "", ...s.texts });
  const [theme, setTheme] = useState({ accent: "#EB76AD", paper: "#FFF8F2", ...s.theme });
  const [features, setFeatures] = useState({ predictions: true, memories: true, universe: true, awards: true, music: true, sounds: true, ...s.features });
  const [w, setW] = useState({ affinity: 50, knows_them: 25, knows_me: 25, ...s.default_weights });
  const [busy, setBusy] = useState(false);
  const total = w.affinity + w.knows_them + w.knows_me;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (total !== 100) return toast("Os pesos precisam somar 100%.", { tone: "error" });
    setBusy(true);
    const { error } = await supabaseBrowser().rpc("admin_update_group", { p_name: name, p_slogan: slogan,
      p_settings: { ...s, texts, theme, features, default_weights: w } });
    setBusy(false);
    if (error) return toast(errMsg(error), { tone: "error" });
    sfx("success"); toast("Configurações salvas ♡", { emoji: "🎀" }); router.refresh();
  }

  return (
    <form onSubmit={save} className="space-y-5">
      <section className="paper space-y-3 p-5">
        <h2 className="font-display text-xl">Identidade</h2>
        <div><label className="label" htmlFor="gn">Nome do clube</label><input id="gn" className="field" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></div>
        <div><label className="label" htmlFor="gs">Slogan</label><input id="gs" className="field" value={slogan} maxLength={80} onChange={(e) => setSlogan(e.target.value)} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label" htmlFor="ga">Cor de destaque</label><input id="ga" type="color" className="field !p-1" value={theme.accent} onChange={(e) => setTheme({ ...theme, accent: e.target.value })} /></div>
          <div><label className="label" htmlFor="gp">Cor do papel</label><input id="gp" type="color" className="field !p-1" value={theme.paper} onChange={(e) => setTheme({ ...theme, paper: e.target.value })} /></div>
        </div>
      </section>
      <section className="paper space-y-3 p-5">
        <h2 className="font-display text-xl">Textos</h2>
        {([["opening", "Frase da abertura (diário)"], ["welcome", "Boas-vindas da home"], ["reveal_intro", "Revelação · primeira frase"], ["reveal_question", "Revelação · pergunta de suspense"]] as const).map(([k, l]) => (
          <div key={k}><label className="label" htmlFor={k}>{l}</label>
            <textarea id={k} className="field !min-h-[64px]" maxLength={200} value={texts[k] ?? ""} onChange={(e) => setTexts({ ...texts, [k]: e.target.value })} /></div>
        ))}
      </section>
      <section className="paper p-5">
        <h2 className="font-display text-xl">Funcionalidades</h2>
        <ul className="mt-3 space-y-2">
          {FEATURES.map(([k, l]) => (
            <li key={k}><label className="flex items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3">
              <input type="checkbox" className="h-5 w-5 accent-[var(--accent)]" checked={features[k] !== false} onChange={(e) => setFeatures({ ...features, [k]: e.target.checked })} />
              <span className="text-sm font-semibold">{l}</span></label></li>
          ))}
        </ul>
      </section>
      <section className="paper p-5">
        <h2 className="font-display text-xl">Pesos do algoritmo (próximas rodadas)</h2>
        <p className="mt-1 text-sm text-ink-soft">Rodadas já criadas mantêm os pesos com que começaram.</p>
        <div className="mt-3 grid grid-cols-3 gap-3">
          {([["affinity", "Afinidade"], ["knows_them", "Você conhece ela"], ["knows_me", "Ela conhece você"]] as const).map(([k, l]) => (
            <div key={k}><label className="label" htmlFor={`w-${k}`}>{l}</label>
              <input id={`w-${k}`} type="number" min={0} max={100} className="field" value={w[k]} onChange={(e) => setW({ ...w, [k]: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })} /></div>
          ))}
        </div>
        <p className={`mt-2 text-sm font-bold ${total === 100 ? "text-[#1E7B4A]" : "text-cherry"}`}>Total: {total}%</p>
      </section>
      <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Salvando…" : "Salvar configurações"}</button>
    </form>
  );
}
