"use client";
import { useRef, useState } from "react";
import { toBlob } from "html-to-image";
import { fmtPct } from "@/lib/scoring";
import { Bracelet, Heart, Sparkle, Star } from "@/components/deco";
import { IconDownload, IconShare } from "@/components/icons";
import { errMsg, usePrefs } from "@/components/providers";
import { DuoPolaroid } from "./duo";
import type { MatchVM, MemberVM } from "./vm";

/** Card 4:5 (exportado em 1080×1350) para compartilhar no grupo ou no Instagram. */
export function ShareCard({ me, top, ranking, roundNumber, groupName, slogan }: {
  me: MemberVM; top: MatchVM | null; ranking: MatchVM[]; roundNumber: number; groupName: string; slogan: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState<"download" | "share" | null>(null);
  const { toast, sfx } = usePrefs();
  const fileName = `besties-match-${me.slug}-rodada-${roundNumber}.png`;

  async function render() {
    if (!ref.current) throw new Error("Card indisponível.");
    if (document.fonts?.ready) await document.fonts.ready;
    const blob = await toBlob(ref.current, { pixelRatio: 3, cacheBust: true, backgroundColor: "#FFF8F2" });
    if (!blob) throw new Error("Não foi possível gerar a imagem.");
    return blob;
  }

  function download(blob: Blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = fileName; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  async function onDownload() {
    setBusy("download");
    try { download(await render()); sfx("success"); toast("Imagem salva ♡", { emoji: "📸" }); }
    catch (e) { toast(errMsg(e), { tone: "error" }); }
    finally { setBusy(null); }
  }

  async function onShare() {
    setBusy("share");
    try {
      const blob = await render();
      const file = new File([blob], fileName, { type: "image/png" });
      const data = { files: [file], title: groupName, text: top ? `${me.display_name} + ${top.friend.display_name} · ${fmtPct(top.final)} ♡` : groupName };
      if (navigator.canShare?.({ files: [file] })) { await navigator.share(data); sfx("success"); }
      else { download(blob); toast("Seu navegador não compartilha arquivos, então baixamos a imagem ♡", { emoji: "📸" }); }
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") toast(errMsg(e), { tone: "error" });
    } finally { setBusy(null); }
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="overflow-hidden rounded-[18px] shadow-[var(--shadow-lift)]">
        <div ref={ref} className="relative flex flex-col items-center overflow-hidden text-center"
          style={{
            width: 360, height: 450, padding: "26px 22px 20px",
            backgroundColor: "#FFF8F2",
            backgroundImage: "radial-gradient(circle at 15% 10%, rgba(214,194,243,.7), transparent 40%), radial-gradient(circle at 90% 20%, rgba(249,212,229,.95), transparent 45%), radial-gradient(circle at 50% 110%, rgba(249,212,229,.8), transparent 50%), radial-gradient(rgba(169,145,212,.22) 1px, transparent 1.2px)",
            backgroundSize: "100% 100%, 100% 100%, 100% 100%, 16px 16px",
          }}>
          <Sparkle size={16} className="absolute left-5 top-6" />
          <Star size={18} className="absolute right-6 top-16 rotate-12" />
          <Heart size={16} color="#D6C2F3" className="absolute bottom-24 left-6" />
          <Sparkle size={14} color="#EB76AD" className="absolute bottom-28 right-7" />

          <p className="font-display text-[15px] text-cherry">{groupName}</p>
          <p className="font-serif text-[12px] italic text-ink-soft">{slogan}</p>

          {top ? (
            <>
              <p className="title-pop mt-3 text-[30px]">IT&apos;S A MATCH! ♡</p>
              <div className="mt-3"><DuoPolaroid a={me} b={top.friend} size={92} tilt={-2} /></div>
              <p className="mt-3 text-[13px] font-bold text-ink-soft">compatibilidade</p>
              <p className="font-display text-[46px] leading-none text-cherry">{fmtPct(top.final)}</p>
              <p className="mt-1 text-[11.5px] font-semibold text-ink-soft">
                afinidade {fmtPct(top.affinity.percent)} · acertos {top.vk.correct}/{top.vk.graded} e {top.fk.correct}/{top.fk.graded}
                {!top.definitive && " · provisório"}
              </p>
            </>
          ) : (
            <div className="mt-6 w-full space-y-2 text-left">
              <p className="font-display text-center text-[22px] text-ink">{me.display_name}&apos;s Bestie Matches</p>
              {ranking.map((r, i) => (
                <p key={r.friend.id} className="flex items-center justify-between rounded-xl bg-white/80 px-3 py-2 text-[14px] font-semibold">
                  <span>{i + 1}. {r.friend.display_name} {r.friend.emoji}</span><span>{fmtPct(r.final)}</span>
                </p>
              ))}
            </div>
          )}
          <div className="mt-auto flex flex-col items-center gap-1">
            <Bracelet word={top ? `${me.display_name[0]}+${top.friend.display_name[0]}` : me.display_name} />
            <p className="font-hand text-[17px] text-ink">Rodada {roundNumber} · só pra nós cinco</p>
          </div>
        </div>
      </div>
      <div className="flex w-full max-w-[360px] gap-2">
        <button className="btn btn-primary flex-1" onClick={onShare} disabled={!!busy}>
          <IconShare width={20} height={20} /> {busy === "share" ? "Preparando…" : "Compartilhar"}
        </button>
        <button className="btn btn-soft flex-1" onClick={onDownload} disabled={!!busy}>
          <IconDownload width={20} height={20} /> {busy === "download" ? "Gerando…" : "Baixar imagem"}
        </button>
      </div>
    </div>
  );
}
