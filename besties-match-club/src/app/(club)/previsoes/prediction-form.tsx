"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { motion } from "motion/react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Avatar, type AvatarMember } from "@/components/avatar";
import { Heart } from "@/components/deco";
import { errMsg, usePrefs } from "@/components/providers";

type Friend = AvatarMember & { id: string; slug: string };

export function PredictionForm({ friends, initial }: {
  friends: Friend[]; initial: { predicted: string; estimates: Record<string, number>; note: string } | null;
}) {
  const router = useRouter();
  const { toast, sfx } = usePrefs();
  const [predicted, setPredicted] = useState<string | null>(initial?.predicted ?? null);
  const [est, setEst] = useState<Record<string, number | null>>(
    Object.fromEntries(friends.map((f) => [f.id, typeof initial?.estimates?.[f.id] === "number" ? initial!.estimates[f.id] : null])));
  const [note, setNote] = useState(initial?.note ?? "");
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!predicted) { sfx("error"); toast("Escolha em quem você aposta ♡", { tone: "error" }); return; }
    setBusy(true);
    const estimates = Object.fromEntries(Object.entries(est).filter(([, v]) => v != null));
    const { error } = await supabaseBrowser().rpc("save_prediction", { p_predicted: predicted, p_estimates: estimates, p_note: note.trim() || null });
    setBusy(false);
    if (error) { sfx("error"); toast(errMsg(error), { tone: "error" }); return; }
    sfx("success"); toast(initial ? "Aposta atualizada!" : "Aposta registrada! Agora é torcer 🔮", { emoji: "🔮" });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <section>
        <h2 className="font-display text-xl">Quem vai ser seu maior match?</h2>
        <div role="radiogroup" aria-label="Sua aposta" className="mt-3 grid grid-cols-2 gap-3">
          {friends.map((f, i) => {
            const on = predicted === f.id;
            return (
              <motion.button key={f.id} type="button" role="radio" aria-checked={on} whileTap={{ scale: .97 }}
                onClick={() => { setPredicted(f.id); sfx("select"); }}
                className="choice relative flex-col !items-center !gap-2 !py-5 text-center" style={{ rotate: `${i % 2 ? 1 : -1}deg` }}>
                {on && (
                  <motion.span layoutId="bet-heart" className="absolute -right-2 -top-3" transition={{ type: "spring", stiffness: 500, damping: 30 }}>
                    <Heart size={30} color="#D43C60" />
                  </motion.span>
                )}
                <Avatar m={f} size={64} />
                <span className="font-display text-lg leading-none">{f.display_name}</span>
                <span className="text-xs text-ink-soft">{f.nickname || f.emoji}</span>
              </motion.button>
            );
          })}
        </div>
      </section>

      <section className="paper p-5">
        <h2 className="font-display text-xl">Palpite de compatibilidade <span className="text-sm font-normal text-ink-soft">(opcional)</span></h2>
        <p className="mt-1 text-sm text-ink-soft">Quanto você acha que vai dar com cada uma? Esses palpites alimentam o prêmio Unexpected Match.</p>
        <ul className="mt-4 space-y-4">
          {friends.map((f) => {
            const v = est[f.id];
            return (
              <li key={f.id}>
                <div className="mb-1 flex items-center gap-2">
                  <Avatar m={f} size={28} />
                  <label htmlFor={`est-${f.id}`} className="flex-1 text-sm font-bold">{f.display_name}</label>
                  <span className="font-display w-14 text-right text-lg text-cherry">{v == null ? "—" : `${v}%`}</span>
                  {v != null && (
                    <button type="button" className="text-xs font-semibold text-ink-soft underline" onClick={() => setEst((s) => ({ ...s, [f.id]: null }))}>limpar</button>
                  )}
                </div>
                <input id={`est-${f.id}`} type="range" min={0} max={100} step={1} value={v ?? 50}
                  onChange={(e) => setEst((s) => ({ ...s, [f.id]: Number(e.target.value) }))}
                  className="h-8 w-full cursor-pointer" style={{ accentColor: f.color, opacity: v == null ? .45 : 1 }}
                  aria-valuetext={v == null ? "sem palpite" : `${v}%`} />
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <label htmlFor="note" className="label">Recadinho para o futuro (opcional)</label>
        <input id="note" className="field" maxLength={140} value={note} onChange={(e) => setNote(e.target.value)} placeholder="ex.: tenho certeza absoluta, nem discuto" />
        <p className="mt-1 text-right text-xs text-ink-soft">{note.length}/140</p>
      </section>

      <button className="btn btn-primary w-full text-base" onClick={save} disabled={busy}>
        {busy ? "Guardando no envelope…" : initial ? "Atualizar minha aposta" : "Registrar minha aposta"} <Heart size={18} color="#fff" />
      </button>
    </div>
  );
}
