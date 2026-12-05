"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Avatar, type AvatarMember } from "@/components/avatar";
import { errMsg, usePrefs } from "@/components/providers";
import { Empty } from "@/components/ui";
import { timeAgo } from "@/lib/catalog";

export interface CorrectionItem { answer_id: string; guesser_id: string; prompt: string; text: string; status: string; score: number | null; round: number; closed: boolean }

export function Corrections({ items, received, members }: {
  items: CorrectionItem[];
  received: { id: string; guesser_id: string; status: string; version: number; round: number; when: string }[];
  members: (AvatarMember & { id: string })[];
}) {
  const router = useRouter();
  const { toast, sfx } = usePrefs();
  const [busy, setBusy] = useState<string | null>(null);
  const byId = new Map(members.map((m) => [m.id, m]));
  const pending = items.filter((i) => i.status === "pending" && !i.closed);

  async function grade(id: string, ok: boolean) {
    setBusy(id);
    const { error } = await supabaseBrowser().rpc("grade_open_answer", { p_answer: id, p_correct: ok });
    setBusy(null);
    if (error) return toast(errMsg(error), { tone: "error" });
    sfx(ok ? "success" : "pop"); router.refresh();
  }

  return (
    <div className="space-y-5">
      <section className="paper p-5">
        <h2 className="font-display text-xl">Quem respondeu</h2>
        {received.length === 0 ? <p className="mt-2 text-sm text-ink-soft">Ninguém respondeu ainda. Assim que alguém terminar, você recebe um aviso.</p> : (
          <ul className="mt-3 space-y-3">
            {received.map((r) => {
              const m = byId.get(r.guesser_id);
              return m ? (
                <li key={r.id} className="flex items-center gap-3">
                  <Avatar m={m} size={38} />
                  <span className="flex-1 text-sm"><b>{m.display_name}</b> {r.status === "completed" ? "respondeu" : "está respondendo"} a v{r.version}
                    <span className="block text-xs text-ink-soft">Rodada {r.round} · {timeAgo(r.when)}</span></span>
                  <span aria-hidden>{r.status === "completed" ? "💌" : "✍️"}</span>
                </li>
              ) : null;
            })}
          </ul>
        )}
      </section>

      <section>
        <h2 className="font-display mb-1 text-xl">Correção das respostas abertas</h2>
        <p className="mb-3 text-sm text-ink-soft">Quando a resposta não bate com as que você cadastrou, quem decide é você. Nada de sorteio ou IA.</p>
        {pending.length === 0 ? <Empty emoji="✅" title="Tudo corrigido!">Respostas abertas pendentes aparecem aqui.</Empty> : (
          <ul className="space-y-3">
            {pending.map((i) => {
              const m = byId.get(i.guesser_id)!;
              return (
                <li key={i.answer_id} className="paper p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-ink-soft">{i.prompt}</p>
                  <div className="mt-2 flex items-center gap-3">
                    <Avatar m={m} size={34} />
                    <p className="font-hand flex-1 text-2xl leading-tight">“{i.text}”</p>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button className="btn btn-soft" disabled={busy === i.answer_id} onClick={() => grade(i.answer_id, false)}>Não vale ✗</button>
                    <button className="btn btn-primary" disabled={busy === i.answer_id} onClick={() => grade(i.answer_id, true)}>Vale! ♡</button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {items.some((i) => i.status === "manual") && (
          <details className="mt-4 rounded-2xl border border-line bg-white p-4">
            <summary className="cursor-pointer text-sm font-semibold">Correções que você já fez</summary>
            <ul className="mt-2 space-y-2 text-sm">
              {items.filter((i) => i.status === "manual").map((i) => (
                <li key={i.answer_id} className="flex items-center gap-2">
                  <span>{i.score ? "✅" : "❌"}</span><span className="flex-1">{byId.get(i.guesser_id)?.display_name}: “{i.text}”</span>
                  {!i.closed && <button className="btn btn-ghost btn-sm" onClick={() => grade(i.answer_id, !i.score)}>trocar</button>}
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>
    </div>
  );
}
