"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { isReleased, type Round, type Weights } from "@/lib/types";
import { errMsg, usePrefs } from "@/components/providers";

const toLocal = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");
const fromLocal = (v: string) => (v ? new Date(v).toISOString() : null);

export function RoundsAdmin({ rounds, weights }: { rounds: Round[]; weights: Weights | null }) {
  const router = useRouter();
  const sb = supabaseBrowser();
  const { toast, sfx } = usePrefs();
  const active = rounds.find((r) => r.status !== "closed");
  const [title, setTitle] = useState(active?.title ?? "");
  const [release, setRelease] = useState(toLocal(active?.release_at ?? null));
  const [newTitle, setNewTitle] = useState("");
  const [newRelease, setNewRelease] = useState("");
  const [busy, setBusy] = useState(false);

  async function call(fn: string, args: Record<string, unknown>, ok: string, confirmText?: string) {
    if (confirmText && !confirm(confirmText)) return;
    setBusy(true);
    const { error } = await sb.rpc(fn, args);
    setBusy(false);
    if (error) { sfx("error"); return toast(errMsg(error), { tone: "error" }); }
    sfx("success"); toast(ok, { emoji: "🎀" }); router.refresh();
  }

  const w = weights ?? { affinity: 50, knows_them: 25, knows_me: 25 };

  return (
    <div className="space-y-5">
      {active ? (
        <section className="paper paper-grid p-5">
          <span className="tape" />
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip">Rodada {active.number}</span>
            <span className={`chip ${isReleased(active) ? "chip-ok" : "chip-lilac"}`}>{active.status === "revealed" || isReleased(active) ? "resultados liberados" : "aberta"}</span>
            <span className="chip chip-cream">pesos: {active.weights.affinity}/{active.weights.knows_them}/{active.weights.knows_me}</span>
          </div>
          {active.status === "open" && (
            <form className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_auto]" onSubmit={(e) => { e.preventDefault(); void call("admin_update_round", { p_round: active.id, p_title: title, p_release_at: fromLocal(release) }, "Rodada atualizada."); }}>
              <div><label className="label" htmlFor="rt">Nome da rodada</label><input id="rt" className="field" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} /></div>
              <div><label className="label" htmlFor="rr">Liberar resultados em</label><input id="rr" type="datetime-local" className="field" value={release} onChange={(e) => setRelease(e.target.value)} /></div>
              <div className="flex items-end"><button className="btn btn-soft w-full" disabled={busy}>Salvar</button></div>
            </form>
          )}
          <p className="mt-2 text-xs text-ink-soft">Com data definida, a revelação acontece sozinha nesse horário. Deixe vazio para liberar manualmente.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {active.status === "open" && (
              <button className="btn btn-cherry" disabled={busy} onClick={() => call("admin_reveal_round", { p_round: active.id }, "Resultados liberados! Todas foram avisadas.", "Liberar os resultados agora para todas? As apostas fecham.")}>
                Liberar resultados agora 💞
              </button>
            )}
            <button className="btn btn-soft" disabled={busy} onClick={() => call("admin_close_round", { p_round: active.id }, "Rodada encerrada e congelada.",
              "Encerrar a rodada? Os resultados ficam congelados e ninguém mais responde nesta rodada.")}>Encerrar e congelar</button>
          </div>
        </section>
      ) : <p className="paper p-5 text-ink-soft">Nenhuma rodada aberta.</p>}

      <section className="paper p-5">
        <h2 className="font-display text-xl">Nova rodada</h2>
        <p className="mt-1 text-sm text-ink-soft">Cria uma rodada nova com o questionário publicado mais recente e os pesos atuais ({w.affinity}% afinidade · {w.knows_them}% · {w.knows_me}%).
          {active && " A rodada atual será encerrada e congelada automaticamente."}</p>
        <form className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_auto]" onSubmit={(e) => { e.preventDefault(); void call("admin_create_round", { p_title: newTitle, p_release_at: fromLocal(newRelease) }, "Nova rodada no ar! Todas foram avisadas.", active ? `Encerrar a Rodada ${active.number} e abrir uma nova?` : undefined); }}>
          <div><label className="label" htmlFor="nt">Nome</label><input id="nt" className="field" placeholder={`Rodada ${(rounds[0]?.number ?? 0) + 1}`} value={newTitle} maxLength={80} onChange={(e) => setNewTitle(e.target.value)} /></div>
          <div><label className="label" htmlFor="nr">Revelação (opcional)</label><input id="nr" type="datetime-local" className="field" value={newRelease} onChange={(e) => setNewRelease(e.target.value)} /></div>
          <div className="flex items-end"><button className="btn btn-primary w-full" disabled={busy}>Criar rodada</button></div>
        </form>
      </section>

      <section className="paper p-5">
        <h2 className="font-display text-xl">Histórico</h2>
        <ul className="mt-3 divide-y divide-dashed divide-line">
          {rounds.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-2 py-3">
              <span className="font-display grid h-10 w-10 place-items-center rounded-full bg-blush text-cherry">{r.number}</span>
              <span className="flex-1 text-sm"><b>{r.title}</b>
                <span className="block text-ink-soft">{r.status === "closed" ? `encerrada ${r.closed_at ? new Date(r.closed_at).toLocaleDateString("pt-BR") : ""}` : r.status === "revealed" ? "resultados liberados" : "aberta"}
                  {r.archived ? " · arquivada" : ""} · pesos {r.weights.affinity}/{r.weights.knows_them}/{r.weights.knows_me}</span></span>
              {r.status === "closed" && (
                <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => call("admin_archive_round", { p_round: r.id, p_archived: !r.archived }, r.archived ? "Rodada desarquivada." : "Rodada arquivada.")}>
                  {r.archived ? "desarquivar" : "arquivar"}
                </button>
              )}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-ink-soft">Rodadas encerradas guardam um retrato congelado dos dados: mudar pesos, perguntas ou versões depois nunca altera esses resultados.</p>
      </section>
    </div>
  );
}
