"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { errMsg, usePrefs } from "@/components/providers";

export function Suggest({ mine, categories }: { mine: { id: string; prompt: string; status: string }[]; categories: string[] }) {
  const router = useRouter();
  const { toast, sfx } = usePrefs();
  const [prompt, setPrompt] = useState(""); const [category, setCategory] = useState(categories[0]);
  const [type, setType] = useState<"single" | "multi" | "scale">("single");
  const [opts, setOpts] = useState(["", "", "", ""]);
  const [busy, setBusy] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const options = type === "scale" ? [] : opts.map((o) => o.trim()).filter(Boolean);
    if (type !== "scale" && options.length < 2) return toast("Coloque pelo menos duas alternativas.", { tone: "error" });
    setBusy(true);
    const sb = supabaseBrowser();
    const { data: me } = await sb.rpc("current_member_id");
    const { data: g } = await sb.rpc("current_group_id");
    const { error } = await sb.from("question_suggestions").insert({ group_id: g, author_id: me, prompt: prompt.trim(), category, type, options });
    setBusy(false);
    if (error) return toast(errMsg(error), { tone: "error" });
    sfx("success"); toast("Sugestão enviada para a Hay ♡", { emoji: "💡" });
    setPrompt(""); setOpts(["", "", "", ""]); router.refresh();
  }

  return (
    <section className="paper paper-lined p-5">
      <span className="tape" />
      <p className="kicker">caixinha de ideias</p>
      <h2 className="font-display text-2xl">Sugira uma pergunta para o grupo</h2>
      <p className="mt-1 text-sm text-ink-soft">Se a Hay aprovar, ela entra na próxima versão do teste (para todas ao mesmo tempo).</p>
      <form onSubmit={send} className="mt-4 space-y-3">
        <div><label className="label" htmlFor="sp">Pergunta</label><input id="sp" className="field" required minLength={3} maxLength={240} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Qual seria seu…" /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label" htmlFor="sc">Categoria</label>
            <select id="sc" className="field" value={category} onChange={(e) => setCategory(e.target.value)}>{categories.map((c) => <option key={c}>{c}</option>)}</select></div>
          <div><label className="label" htmlFor="st">Formato</label>
            <select id="st" className="field" value={type} onChange={(e) => setType(e.target.value as typeof type)}>
              <option value="single">Múltipla escolha</option><option value="multi">Várias alternativas</option><option value="scale">Escala de 1 a 5</option>
            </select></div>
        </div>
        {type !== "scale" && (
          <div className="grid grid-cols-2 gap-2">
            {opts.map((o, i) => <input key={i} className="field" maxLength={120} placeholder={`Alternativa ${"ABCD"[i]}`} aria-label={`Alternativa ${"ABCD"[i]}`} value={o}
              onChange={(e) => setOpts((l) => l.map((x, j) => (j === i ? e.target.value : x)))} />)}
          </div>
        )}
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Enviando…" : "Enviar sugestão"}</button>
      </form>
      {mine.length > 0 && (
        <ul className="mt-5 space-y-2">
          {mine.map((s) => (
            <li key={s.id} className="flex items-center gap-2 text-sm">
              <span className={`chip ${s.status === "approved" ? "chip-ok" : s.status === "rejected" ? "chip-cream" : "chip-lilac"}`}>{s.status === "approved" ? "aprovada" : s.status === "rejected" ? "não entrou" : "aguardando"}</span>
              <span className="flex-1">{s.prompt}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
