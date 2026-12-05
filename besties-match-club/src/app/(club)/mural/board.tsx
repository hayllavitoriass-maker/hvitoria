"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { timeAgo } from "@/lib/catalog";
import { mediaUrl, type Member } from "@/lib/types";
import { Avatar } from "@/components/avatar";
import { Heart, HeartOutline } from "@/components/deco";
import { IconImage, IconTrash } from "@/components/icons";
import { errMsg, usePrefs } from "@/components/providers";
import { resizeImage, uploadImage } from "./upload";

export interface MemoryView {
  id: string; author_id: string; kind: "photo" | "note"; body: string | null; image_path: string | null;
  color: string; tilt: number; created_at: string; hearts: string[];
}

const NOTE_COLORS = ["#F9D4E5", "#D6C2F3", "#FFF1B8", "#CDE7FA", "#FFFFFF"];
const TAPES = ["rgba(214,194,243,.8)", "rgba(249,212,229,.85)", "rgba(255,241,184,.9)", "rgba(205,231,250,.9)"];

export function MuralBoard({ memories, me, members, groupId, isAdmin }: { memories: MemoryView[]; me: Member; members: Member[]; groupId: string; isAdmin: boolean }) {
  const router = useRouter();
  const { sfx, toast } = usePrefs();
  const byId = new Map(members.map((m) => [m.id, m]));
  const [list, setList] = useState(memories);
  const [tab, setTab] = useState<"note" | "photo">("note");
  const [body, setBody] = useState("");
  const [color, setColor] = useState(NOTE_COLORS[0]);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // sincroniza quando o servidor manda dados novos
  const [lastServer, setLastServer] = useState(memories);
  if (lastServer !== memories) { setLastServer(memories); setList(memories); }

  function pick(f: File | null) {
    setFile(f);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(f ? URL.createObjectURL(f) : null);
  }

  async function post(e: React.FormEvent) {
    e.preventDefault();
    if (tab === "note" && !body.trim()) return toast("Escreva o recadinho primeiro ♡", { tone: "error" });
    if (tab === "photo" && !file) return toast("Escolha uma foto.", { tone: "error" });
    setBusy(true);
    try {
      const sb = supabaseBrowser();
      let image_path: string | null = null;
      if (tab === "photo" && file) image_path = await uploadImage(me.id, await resizeImage(file, 1280));
      const tilt = Math.round((Math.random() * 6 - 3) * 10) / 10;
      const { error } = await sb.from("memories").insert({
        group_id: groupId, author_id: me.id, kind: tab, body: body.trim() || null, image_path, color: tab === "note" ? color : "#FFFFFF", tilt,
      });
      if (error) throw error;
      sfx("success"); toast(tab === "photo" ? "Foto colada no mural!" : "Recadinho colado no mural!", { emoji: "📌" });
      setBody(""); pick(null); router.refresh();
    } catch (err) { sfx("error"); toast(errMsg(err), { tone: "error" }); }
    finally { setBusy(false); }
  }

  async function toggleHeart(m: MemoryView) {
    const sb = supabaseBrowser();
    const has = m.hearts.includes(me.id);
    setList((l) => l.map((x) => x.id === m.id ? { ...x, hearts: has ? x.hearts.filter((h) => h !== me.id) : [...x.hearts, me.id] } : x));
    if (!has) sfx("heart");
    const { error } = has
      ? await sb.from("memory_hearts").delete().eq("memory_id", m.id).eq("member_id", me.id)
      : await sb.from("memory_hearts").insert({ memory_id: m.id, member_id: me.id });
    if (error) { toast(errMsg(error), { tone: "error" }); router.refresh(); }
  }

  async function remove(m: MemoryView) {
    if (!confirm("Tirar essa memória do mural?")) return;
    const sb = supabaseBrowser();
    const { error } = await sb.from("memories").delete().eq("id", m.id);
    if (error) return toast(errMsg(error), { tone: "error" });
    if (m.image_path && m.author_id === me.id) await sb.storage.from("media").remove([m.image_path]);
    setList((l) => l.filter((x) => x.id !== m.id)); router.refresh();
  }

  return (
    <>
      <form onSubmit={post} className="paper paper-grid relative mb-8 p-5">
        <span className="tape" />
        <div className="flex gap-2" role="tablist" aria-label="Tipo de memória">
          {(["note", "photo"] as const).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
              className={`btn btn-sm ${tab === t ? "btn-primary" : "btn-soft"}`}>{t === "note" ? "💌 Recadinho" : "📸 Foto"}</button>
          ))}
        </div>
        {tab === "photo" && (
          <div className="mt-4">
            <input ref={fileRef} type="file" accept="image/*" className="sr-only" id="memory-file" onChange={(e) => pick(e.target.files?.[0] ?? null)} />
            <label htmlFor="memory-file" className="flex min-h-[120px] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line bg-white p-4 text-sm font-semibold text-ink-soft hover:border-bubblegum">
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview} alt="Prévia da foto" className="max-h-56 rounded-lg object-contain" />
              ) : (<><IconImage /> Toque para escolher uma foto</>)}
            </label>
          </div>
        )}
        <label className="label mt-4" htmlFor="memory-body">{tab === "photo" ? "Legenda (opcional)" : "Seu recadinho"}</label>
        <textarea id="memory-body" className="field font-hand !text-xl" maxLength={500} value={body} onChange={(e) => setBody(e.target.value)}
          placeholder={tab === "photo" ? "lembra desse dia?" : "escreve algo fofo pras meninas…"} style={tab === "note" ? { background: color } : undefined} />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {tab === "note" && (
            <div className="flex gap-2" role="radiogroup" aria-label="Cor do papel">
              {NOTE_COLORS.map((c) => (
                <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={`papel ${c}`} onClick={() => setColor(c)}
                  className="h-9 w-9 rounded-full border-2 transition" style={{ background: c, borderColor: color === c ? "#3B2440" : "#EED9E6", transform: color === c ? "scale(1.12)" : undefined }} />
              ))}
            </div>
          )}
          <span className="ml-auto text-xs text-ink-soft">{body.length}/500</span>
          <button className="btn btn-primary" disabled={busy}>{busy ? "Colando…" : "Colar no mural"}</button>
        </div>
      </form>

      {list.length === 0 ? (
        <div className="paper py-12 text-center">
          <p className="text-5xl">📌</p>
          <p className="font-display mt-3 text-2xl text-cherry">O mural está esperando a primeira memória</p>
          <p className="mt-1 text-ink-soft">Uma foto, uma piada interna, um recado… vale tudo.</p>
        </div>
      ) : (
        <div className="columns-2 gap-4 sm:columns-3 lg:columns-4 [&>*]:mb-5">
          <AnimatePresence>
            {list.map((m, i) => {
              const a = byId.get(m.author_id);
              const mine = m.author_id === me.id;
              const hearted = m.hearts.includes(me.id);
              const url = mediaUrl(m.image_path);
              return (
                <motion.article key={m.id} layout initial={{ opacity: 0, y: 20, scale: .96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: .9 }}
                  transition={{ delay: Math.min(i, 8) * .04 }} className="break-inside-avoid">
                  <div className={`relative ${m.kind === "photo" ? "polaroid !pb-3" : "paper !rounded-md p-4"}`}
                    style={{ rotate: `${m.tilt}deg`, background: m.kind === "note" ? m.color : undefined }}>
                    <span className="tape" style={{ ["--tape" as string]: TAPES[i % TAPES.length], width: 70 }} />
                    {url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={url} alt={m.body ?? `Foto postada por ${a?.display_name ?? "uma amiga"}`} loading="lazy" className="w-full rounded-[3px] object-cover" />
                    )}
                    {m.body && <p className={`font-hand whitespace-pre-wrap break-words leading-tight text-ink ${url ? "mt-2 text-xl" : "text-2xl"}`}>{m.body}</p>}
                    <div className="mt-3 flex items-center gap-2">
                      {a && <Avatar m={a} size={26} />}
                      <span className="min-w-0 flex-1 truncate text-xs text-ink-soft"><b className="text-ink">{a?.display_name}</b> · {timeAgo(m.created_at)}</span>
                      <motion.button whileTap={{ scale: 1.3 }} onClick={() => toggleHeart(m)} aria-pressed={hearted}
                        aria-label={hearted ? "Tirar coração" : "Dar coração"} className="flex min-h-[40px] items-center gap-1 rounded-full px-1.5 text-xs font-bold text-cherry">
                        {hearted ? <Heart size={20} /> : <HeartOutline size={20} />}{m.hearts.length > 0 && m.hearts.length}
                      </motion.button>
                      {(mine || isAdmin) && (
                        <button onClick={() => remove(m)} className="grid h-10 w-8 place-items-center text-ink-soft hover:text-cherry" aria-label="Apagar memória"><IconTrash width={18} height={18} /></button>
                      )}
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </>
  );
}
