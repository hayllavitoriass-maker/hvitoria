"use client";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Member } from "@/lib/types";
import { Avatar } from "@/components/avatar";
import { errMsg, usePrefs } from "@/components/providers";
import { Empty } from "@/components/ui";

type S = { id: string; author_id: string; prompt: string; type: string; category: string; options: string[]; status: string; created_at: string };

export function SuggestionsAdmin({ items, members }: { items: S[]; members: Member[] }) {
  const router = useRouter();
  const { toast, sfx } = usePrefs();
  const by = new Map(members.map((m) => [m.id, m]));
  async function review(id: string, ok: boolean) {
    const { error } = await supabaseBrowser().rpc("review_suggestion", { p_id: id, p_approve: ok });
    if (error) return toast(errMsg(error), { tone: "error" });
    sfx(ok ? "success" : "pop");
    toast(ok ? "Aprovada! Ela entrou no rascunho do questionário. Publique na aba Questionário." : "Sugestão arquivada.", { emoji: ok ? "💡" : "🗂️" });
    router.refresh();
  }
  const pending = items.filter((i) => i.status === "pending");
  return (
    <div className="space-y-4">
      {pending.length === 0 ? <Empty emoji="💡" title="Nenhuma sugestão pendente">As meninas sugerem perguntas na página do teste de compatibilidade.</Empty> : pending.map((s) => {
        const m = by.get(s.author_id);
        return (
          <section key={s.id} className="paper p-4">
            <div className="flex items-center gap-2">{m && <Avatar m={m} size={30} />}<span className="text-sm font-semibold">{m?.display_name} sugeriu</span>
              <span className="chip chip-cream ml-auto">{s.category}</span></div>
            <p className="font-display mt-2 text-xl">{s.prompt}</p>
            {s.options.length > 0 && <ul className="mt-2 flex flex-wrap gap-2">{s.options.map((o) => <li key={o} className="chip chip-lilac">{o}</li>)}</ul>}
            {s.type === "scale" && <p className="mt-1 text-sm text-ink-soft">Escala de 1 a 5</p>}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button className="btn btn-soft" onClick={() => review(s.id, false)}>Agora não</button>
              <button className="btn btn-primary" onClick={() => review(s.id, true)}>Aprovar</button>
            </div>
          </section>
        );
      })}
      {items.some((i) => i.status !== "pending") && (
        <details className="rounded-2xl border border-line bg-white p-4">
          <summary className="cursor-pointer text-sm font-semibold">Já revisadas</summary>
          <ul className="mt-2 space-y-1 text-sm">{items.filter((i) => i.status !== "pending").map((s) => <li key={s.id}>{s.status === "approved" ? "✅" : "🗂️"} {s.prompt} <span className="text-ink-soft">· {by.get(s.author_id)?.display_name}</span></li>)}</ul>
        </details>
      )}
    </div>
  );
}
