"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { motion } from "motion/react";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Member } from "@/lib/types";
import { PolaroidProfile } from "@/components/avatar";
import { Bracelet } from "@/components/deco";
import { errMsg, usePrefs } from "@/components/providers";
import { resizeImage, uploadImage } from "../mural/upload";

const EMOJIS = ["🦋", "🌸", "🫧", "🍒", "🌻", "💋", "🎀", "✨", "🍓", "🌙", "⭐", "💅", "🧸", "🩰", "🍰", "🐱", "🦄", "🌈", "💌", "🪩", "🫶", "🌷", "🐚", "☁️"];
const COLORS = [
  { hex: "#B79CEB", name: "lilás" }, { hex: "#EB76AD", name: "rosa" }, { hex: "#8EC5F0", name: "azul pastel" }, { hex: "#D43C60", name: "cereja" },
  { hex: "#F2C94C", name: "amarelo pastel" }, { hex: "#7FD1AE", name: "menta" }, { hex: "#F4A261", name: "pêssego" }, { hex: "#A991D4", name: "roxo" },
];

export function ProfileForm({ me }: { me: Member }) {
  const router = useRouter();
  const { toast, sfx } = usePrefs();
  const [form, setForm] = useState({ display_name: me.display_name, nickname: me.nickname ?? "", bio: me.bio ?? "", emoji: me.emoji, color: me.color });
  const [avatar, setAvatar] = useState(me.avatar_path);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));
  const dirty = form.display_name !== me.display_name || form.nickname !== (me.nickname ?? "") || form.bio !== (me.bio ?? "") || form.emoji !== me.emoji || form.color !== me.color;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form.display_name.trim()) return toast("Seu nome não pode ficar vazio.", { tone: "error" });
    if (!/^#[0-9a-f]{6}$/i.test(form.color)) return toast("Cor inválida.", { tone: "error" });
    setBusy(true);
    const { error } = await supabaseBrowser().from("members").update({
      display_name: form.display_name.trim().slice(0, 40), nickname: form.nickname.trim().slice(0, 40) || null,
      bio: form.bio.trim().slice(0, 280) || null, emoji: form.emoji.trim().slice(0, 16) || "♡", color: form.color,
    }).eq("id", me.id);
    setBusy(false);
    if (error) { sfx("error"); return toast(errMsg(error), { tone: "error" }); }
    sfx("success"); toast("Perfil salvo!", { emoji: "🪞" }); router.refresh();
  }

  async function onFile(f: File | undefined) {
    if (!f) return;
    setUploading(true);
    try {
      const blob = await resizeImage(f, 640, true, .88);
      const path = await uploadImage(me.id, blob, "avatar-");
      const sb = supabaseBrowser();
      const { error } = await sb.from("members").update({ avatar_path: path }).eq("id", me.id);
      if (error) throw error;
      if (avatar) void sb.storage.from("media").remove([avatar]);
      setAvatar(path); sfx("success"); toast("Foto nova no perfil!", { emoji: "📸" }); router.refresh();
    } catch (err) { sfx("error"); toast(errMsg(err), { tone: "error" }); }
    finally { setUploading(false); if (fileRef.current) fileRef.current.value = ""; }
  }

  const preview = { display_name: form.display_name || me.display_name, emoji: form.emoji || "♡", color: /^#[0-9a-f]{6}$/i.test(form.color) ? form.color : me.color, avatar_path: avatar };

  return (
    <form onSubmit={save} className="paper paper-lined relative p-5">
      <span className="tape" />
      <div className="flex flex-col items-center gap-3 pt-2">
        <motion.div key={preview.color + preview.emoji} initial={{ rotate: -6, scale: .95 }} animate={{ rotate: -2, scale: 1 }} transition={{ type: "spring", stiffness: 220, damping: 14 }}>
          <PolaroidProfile m={preview} size={170} caption={form.nickname || preview.display_name} />
        </motion.div>
        <input ref={fileRef} id="avatar" type="file" accept="image/*" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
        <label htmlFor="avatar" className="btn btn-soft btn-sm cursor-pointer">{uploading ? "Revelando a foto…" : avatar ? "📸 Trocar foto" : "📸 Colocar foto"}</label>
        <Bracelet word={preview.display_name} />
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="name">Nome</label><input id="name" className="field" maxLength={40} value={form.display_name} onChange={(e) => set("display_name", e.target.value)} /></div>
        <div><label className="label" htmlFor="nick">Apelido</label><input id="nick" className="field" maxLength={40} placeholder="como as meninas te chamam" value={form.nickname} onChange={(e) => set("nickname", e.target.value)} /></div>
      </div>
      <div className="mt-4">
        <label className="label" htmlFor="bio">Bio</label>
        <textarea id="bio" className="field" maxLength={280} placeholder="três coisas que te definem…" value={form.bio} onChange={(e) => set("bio", e.target.value)} />
        <p className="mt-1 text-right text-xs text-ink-soft">{form.bio.length}/280</p>
      </div>

      <fieldset className="mt-2">
        <legend className="label">Emoji que te representa</legend>
        <div className="grid grid-cols-8 gap-1.5">
          {EMOJIS.map((e) => (
            <button key={e} type="button" onClick={() => { set("emoji", e); sfx("pop"); }} aria-pressed={form.emoji === e} aria-label={`emoji ${e}`}
              className={`grid aspect-square place-items-center rounded-xl text-xl transition ${form.emoji === e ? "bg-blush ring-2 ring-bubblegum" : "bg-white hover:bg-cream"}`}>{e}</button>
          ))}
        </div>
        <input className="field mt-2" maxLength={16} aria-label="Outro emoji" placeholder="ou cole outro emoji" value={form.emoji} onChange={(e) => set("emoji", e.target.value)} />
      </fieldset>

      <fieldset className="mt-4">
        <legend className="label">Sua cor</legend>
        <div className="flex flex-wrap items-center gap-2">
          {COLORS.map((c) => (
            <button key={c.hex} type="button" onClick={() => { set("color", c.hex); sfx("select"); }} aria-pressed={form.color.toLowerCase() === c.hex.toLowerCase()} aria-label={c.name} title={c.name}
              className="h-11 w-11 rounded-full border-[3px] transition" style={{ background: c.hex, borderColor: form.color.toLowerCase() === c.hex.toLowerCase() ? "#3B2440" : "#fff", boxShadow: "0 2px 6px rgba(0,0,0,.12)" }} />
          ))}
          <label className="relative grid h-11 w-11 cursor-pointer place-items-center overflow-hidden rounded-full border-2 border-dashed border-line bg-white text-lg" title="Cor personalizada">
            🎨<input type="color" className="absolute inset-0 cursor-pointer opacity-0" value={/^#[0-9a-f]{6}$/i.test(form.color) ? form.color : "#EB76AD"} onChange={(e) => set("color", e.target.value)} aria-label="Cor personalizada" />
          </label>
        </div>
      </fieldset>

      <button className="btn btn-primary mt-6 w-full" disabled={busy || !dirty}>{busy ? "Salvando…" : dirty ? "Salvar perfil" : "Tudo salvo ♡"}</button>
    </form>
  );
}
