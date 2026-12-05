"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { uploadImage } from "@/lib/upload";
import { mediaUrl, TYPE_LABELS, type AnswerKey, type Option, type Question, type QuestionType } from "@/lib/types";
import { errMsg, usePrefs } from "./providers";
import { IconCopy, IconDown, IconEye, IconImage, IconPlus, IconTrash, IconUp } from "./icons";
import { Sparkle } from "./deco";

export interface Template { id: string; kind: "default" | "suggestion"; category: string; type: QuestionType; prompt: string; options: string[] }

interface Props {
  mode: "quiz" | "compat";
  versionId: string;
  versionNumber: number;
  dirty: boolean;
  publishedVersion: number | null;
  initialQuestions: Question[];
  initialKeys: AnswerKey[];
  templates: Template[];
  memberId: string;
  categories: string[];
}

const CHOICE: QuestionType[] = ["single", "true_false", "image_choice", "multi"];
const SELECT = "id, quiz_version_id, compat_version_id, position, category, type, prompt, image_path, scale_min, scale_max, scale_min_label, scale_max_label, manual_review, is_active, origin_id, question_options(id, question_id, position, label, image_path)";

export function issuesOf(q: Question, key: AnswerKey | undefined, mode: "quiz" | "compat"): string[] {
  const out: string[] = [];
  if (!q.prompt.trim()) out.push("Escreva o enunciado.");
  if (CHOICE.includes(q.type)) {
    const filled = q.question_options.filter((o) => o.label.trim() || o.image_path).length;
    if (filled < 2) out.push("Preencha pelo menos duas alternativas.");
    else if (filled !== q.question_options.length) out.push("Apague as alternativas vazias.");
  }
  if (mode === "compat" && q.type === "open") out.push("Respostas abertas não entram na compatibilidade.");
  if (mode === "quiz") {
    const k = key;
    const ok = k && (
      (["single", "true_false", "image_choice"].includes(q.type) && k.option_ids.length === 1) ||
      (q.type === "multi" && k.option_ids.length >= 1) ||
      (q.type === "scale" && k.scale_value != null && k.scale_value >= q.scale_min && k.scale_value <= q.scale_max) ||
      (q.type === "open" && (k.accepted_texts.length > 0 || q.manual_review)));
    if (!ok && !(q.type === "open" && q.manual_review)) out.push("Defina a resposta correta.");
  }
  return out;
}

export function QuestionEditor(p: Props) {
  const router = useRouter();
  const sb = supabaseBrowser();
  const { toast, sfx } = usePrefs();
  const [qs, setQs] = useState<Question[]>(() => sortQ(p.initialQuestions));
  const [keys, setKeys] = useState<Record<string, AnswerKey>>(() => Object.fromEntries(p.initialKeys.map((k) => [k.question_id, k])));
  const [open, setOpen] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "issues" | "off">("all");
  const [saving, setSaving] = useState(0);
  const [dirty, setDirty] = useState(p.dirty);
  const [busy, setBusy] = useState(false);
  const [bank, setBank] = useState(false);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  useEffect(() => { setQs(sortQ(p.initialQuestions)); setKeys(Object.fromEntries(p.initialKeys.map((k) => [k.question_id, k]))); setDirty(p.dirty); }, [p.initialQuestions, p.initialKeys, p.dirty]);

  // aviso ao sair com salvamento pendente
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (saving > 0) { e.preventDefault(); } };
    window.addEventListener("beforeunload", h); return () => window.removeEventListener("beforeunload", h);
  }, [saving]);

  const run = useCallback(async (fn: () => PromiseLike<{ error: unknown }>) => {
    setSaving((s) => s + 1);
    try {
      const { error } = await fn();
      if (error) throw error;
      setDirty(true);
    } catch (e) { toast(errMsg(e), { tone: "error" }); sfx("error"); }
    finally { setSaving((s) => s - 1); }
  }, [toast, sfx]);

  const debounced = useCallback((key: string, fn: () => PromiseLike<{ error: unknown }>, ms = 550) => {
    const t = timers.current.get(key); if (t) clearTimeout(t);
    setSaving((s) => s + (t ? 0 : 1));
    timers.current.set(key, setTimeout(async () => {
      timers.current.delete(key);
      try { const { error } = await fn(); if (error) throw error; setDirty(true); }
      catch (e) { toast(errMsg(e), { tone: "error" }); }
      finally { setSaving((s) => s - 1); }
    }, ms));
  }, [toast]);

  const patchQ = (id: string, patch: Partial<Question>, now = false) => {
    setQs((list) => list.map((q) => (q.id === id ? { ...q, ...patch } : q)));
    const { question_options: _o, ...dbPatch } = patch as Question; void _o;
    const fn = () => sb.from("questions").update(dbPatch).eq("id", id);
    if (now) void run(fn); else debounced(`q:${id}:${Object.keys(dbPatch).join(",")}`, fn);
  };

  const patchOpt = (q: Question, oid: string, patch: Partial<Option>, now = false) => {
    setQs((list) => list.map((x) => (x.id === q.id ? { ...x, question_options: x.question_options.map((o) => (o.id === oid ? { ...o, ...patch } : o)) } : x)));
    const fn = () => sb.from("question_options").update(patch).eq("id", oid);
    if (now) void run(fn); else debounced(`o:${oid}`, fn);
  };

  const saveKey = (qid: string, k: Partial<AnswerKey>) => {
    const next: AnswerKey = { ...{ option_ids: [] as string[], scale_value: null as number | null, accepted_texts: [] as string[] }, ...keys[qid], ...k, question_id: qid };
    setKeys((m) => ({ ...m, [qid]: next }));
    debounced(`k:${qid}`, () => sb.from("answer_keys").upsert(next), 300);
  };

  async function reloadQuestion(id: string) {
    const { data } = await sb.from("questions").select(SELECT).eq("id", id).single();
    if (data) setQs((list) => sortQ(list.map((q) => (q.id === id ? normalize(data as Question) : q))));
  }

  async function changeType(q: Question, type: QuestionType) {
    if (type === q.type) return;
    setSaving((s) => s + 1);
    try {
      const wasChoice = CHOICE.includes(q.type);
      const patch: Partial<Question> = { type };
      if (type === "open") patch.manual_review = true;
      const up = await sb.from("questions").update(patch).eq("id", q.id); if (up.error) throw up.error;
      if (mode() === "quiz") { await sb.from("answer_keys").delete().eq("question_id", q.id); setKeys((m) => { const n = { ...m }; delete n[q.id]; return n; }); }
      if (type === "true_false") {
        await sb.from("question_options").delete().eq("question_id", q.id);
        const r = await sb.from("question_options").insert([{ question_id: q.id, position: 0, label: "Verdadeiro" }, { question_id: q.id, position: 1, label: "Falso" }]); if (r.error) throw r.error;
      } else if (type === "scale" || type === "open") {
        await sb.from("question_options").delete().eq("question_id", q.id);
      } else if (!wasChoice || q.type === "true_false") {
        await sb.from("question_options").delete().eq("question_id", q.id);
        const r = await sb.from("question_options").insert([0, 1, 2, 3].map((i) => ({ question_id: q.id, position: i, label: "" }))); if (r.error) throw r.error;
      }
      await reloadQuestion(q.id); setDirty(true);
    } catch (e) { toast(errMsg(e), { tone: "error" }); }
    finally { setSaving((s) => s - 1); }
  }
  const mode = () => p.mode;

  async function addOption(q: Question) {
    const pos = Math.max(-1, ...q.question_options.map((o) => o.position)) + 1;
    const { data, error } = await sb.from("question_options").insert({ question_id: q.id, position: pos, label: "" }).select("id, question_id, position, label, image_path").single();
    if (error) return toast(errMsg(error), { tone: "error" });
    setQs((list) => list.map((x) => (x.id === q.id ? { ...x, question_options: [...x.question_options, data as Option] } : x))); setDirty(true);
  }

  async function removeOption(q: Question, oid: string) {
    const k = keys[q.id];
    if (k?.option_ids.includes(oid)) {
      const next = { ...k, option_ids: k.option_ids.filter((x) => x !== oid) };
      setKeys((m) => ({ ...m, [q.id]: next }));
      await sb.from("answer_keys").upsert(next);
    }
    setQs((list) => list.map((x) => (x.id === q.id ? { ...x, question_options: x.question_options.filter((o) => o.id !== oid) } : x)));
    void run(() => sb.from("question_options").delete().eq("id", oid));
  }

  async function addQuestion(t?: Template) {
    const pos = Math.max(0, ...qs.map((q) => q.position)) + 1;
    const type: QuestionType = t ? (p.mode === "compat" && t.type === "open" ? "single" : t.type) : "single";
    const base = { position: pos, category: t?.category ?? p.categories[0], type, prompt: t?.prompt ?? "", manual_review: type === "open",
      ...(p.mode === "quiz" ? { quiz_version_id: p.versionId } : { compat_version_id: p.versionId }) };
    const { data, error } = await sb.from("questions").insert(base).select("id").single();
    if (error || !data) return toast(errMsg(error), { tone: "error" });
    let labels = t?.options?.length ? t.options : [];
    if (type === "true_false") labels = ["Verdadeiro", "Falso"];
    else if (CHOICE.includes(type) && !labels.length) labels = ["", "", "", ""];
    if (labels.length) await sb.from("question_options").insert(labels.map((label, i) => ({ question_id: data.id, position: i, label })));
    const { data: full } = await sb.from("questions").select(SELECT).eq("id", data.id).single();
    if (full) { setQs((l) => sortQ([...l, normalize(full as Question)])); setOpen(data.id); }
    setDirty(true); sfx("pop");
    if (t) toast("Pergunta adicionada ao rascunho ♡", { emoji: "✨" });
    setTimeout(() => document.getElementById(`q-${data.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 120);
  }

  async function duplicate(q: Question) {
    const pos = q.position + 0.5;
    const { data, error } = await sb.from("questions").insert({
      position: Math.round(pos * 2), category: q.category, type: q.type, prompt: `${q.prompt} (cópia)`.slice(0, 240), image_path: q.image_path,
      scale_min: q.scale_min, scale_max: q.scale_max, scale_min_label: q.scale_min_label, scale_max_label: q.scale_max_label,
      manual_review: q.manual_review, is_active: q.is_active,
      ...(p.mode === "quiz" ? { quiz_version_id: p.versionId } : { compat_version_id: p.versionId }),
    }).select("id").single();
    if (error || !data) return toast(errMsg(error), { tone: "error" });
    const map: Record<string, string> = {};
    for (const o of q.question_options) {
      const r = await sb.from("question_options").insert({ question_id: data.id, position: o.position, label: o.label, image_path: o.image_path }).select("id").single();
      if (r.data) map[o.id] = r.data.id;
    }
    const k = keys[q.id];
    if (p.mode === "quiz" && k) {
      const nk = { question_id: data.id, option_ids: k.option_ids.map((x) => map[x]).filter(Boolean), scale_value: k.scale_value, accepted_texts: k.accepted_texts };
      await sb.from("answer_keys").insert(nk); setKeys((m) => ({ ...m, [data.id]: nk }));
    }
    await renumber([...qs.slice(0, qs.indexOf(q) + 1).map((x) => x.id), data.id, ...qs.slice(qs.indexOf(q) + 1).map((x) => x.id)]);
    const { data: full } = await sb.from("questions").select(SELECT).eq("id", data.id).single();
    if (full) setQs((l) => { const i = l.findIndex((x) => x.id === q.id); const n = [...l]; n.splice(i + 1, 0, normalize(full as Question)); return n.map((x, j) => ({ ...x, position: j + 1 })); });
    setOpen(data.id); setDirty(true); sfx("pop");
  }

  async function renumber(ids: string[]) {
    await Promise.all(ids.map((id, i) => sb.from("questions").update({ position: i + 1 }).eq("id", id)));
  }

  async function move(q: Question, dir: -1 | 1) {
    const i = qs.findIndex((x) => x.id === q.id); const j = i + dir;
    if (j < 0 || j >= qs.length) return;
    const n = [...qs]; [n[i], n[j]] = [n[j], n[i]];
    const renum = n.map((x, k) => ({ ...x, position: k + 1 }));
    setQs(renum); sfx("tick");
    void run(async () => {
      const a = await sb.from("questions").update({ position: j + 1 }).eq("id", q.id);
      if (a.error) return a;
      return await sb.from("questions").update({ position: i + 1 }).eq("id", n[i].id);
    });
  }

  async function remove(q: Question) {
    if (!confirm(`Excluir a pergunta “${q.prompt || "sem título"}”? Isso só afeta o rascunho.`)) return;
    setQs((l) => l.filter((x) => x.id !== q.id)); sfx("pop");
    void run(() => sb.from("questions").delete().eq("id", q.id));
  }

  async function uploadQImage(q: Question, file: File, optId?: string) {
    try {
      setSaving((s) => s + 1);
      const path = await uploadImage(p.memberId, file, { max: 900, prefix: "q" });
      if (optId) patchOpt(q, optId, { image_path: path }, true); else patchQ(q.id, { image_path: path }, true);
    } catch (e) { toast(errMsg(e), { tone: "error" }); }
    finally { setSaving((s) => s - 1); }
  }

  const issues = useMemo(() => Object.fromEntries(qs.map((q) => [q.id, q.is_active ? issuesOf(q, keys[q.id], p.mode) : []])), [qs, keys, p.mode]);
  const nIssues = qs.filter((q) => issues[q.id]?.length).length;
  const nActive = qs.filter((q) => q.is_active).length;
  const shown = qs.filter((q) => filter === "all" || (filter === "issues" ? issues[q.id]?.length : !q.is_active));

  async function deactivateIncomplete() {
    const ids = qs.filter((q) => issues[q.id]?.length).map((q) => q.id);
    if (!ids.length) return;
    setQs((l) => l.map((q) => (ids.includes(q.id) ? { ...q, is_active: false } : q)));
    void run(() => sb.from("questions").update({ is_active: false }).in("id", ids));
    toast(`${ids.length} pergunta(s) desativada(s). Você pode reativar quando quiser.`, { emoji: "🙈" });
  }

  async function publish() {
    if (saving > 0) return toast("Espera só terminar de salvar ♡", { emoji: "⏳" });
    setBusy(true);
    const { data, error } = await sb.rpc(p.mode === "quiz" ? "publish_quiz" : "publish_compat");
    setBusy(false);
    if (error) { sfx("error"); return toast(errMsg(error), { tone: "error" }); }
    sfx("success"); toast(`Versão ${data} publicada!${p.mode === "quiz" ? " As meninas já podem responder." : ""}`, { emoji: "🎀" });
    router.refresh();
  }

  async function discard() {
    if (!confirm("Descartar todas as alterações do rascunho e voltar para a última versão publicada?")) return;
    const { error } = await sb.rpc("discard_quiz_draft");
    if (error) return toast(errMsg(error), { tone: "error" });
    toast("Rascunho descartado.", { emoji: "🧽" }); router.refresh();
  }

  const canPublish = nActive >= (p.mode === "quiz" ? 3 : 5) && nIssues === 0 && (dirty || !p.publishedVersion);

  return (
    <div>
      {/* barra de status */}
      <div className="sticky z-30 -mx-4 mb-4 border-y border-line bg-[color-mix(in_srgb,var(--paper)_88%,transparent)] px-4 py-3 backdrop-blur-xl" style={{ top: "calc(var(--safe-top) + 56px)" }}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="chip chip-lilac">Rascunho v{p.versionNumber}</span>
          {p.publishedVersion ? <span className="chip chip-cream">no ar: v{p.publishedVersion}</span> : <span className="chip">ainda não publicado</span>}
          <span className="text-xs font-semibold text-ink-soft" aria-live="polite">{saving > 0 ? "salvando…" : dirty ? "rascunho salvo ✓" : "sem alterações"}</span>
          <div className="ml-auto flex gap-2">
            {p.mode === "quiz" && p.publishedVersion && dirty && <button className="btn btn-ghost btn-sm" onClick={discard}>Descartar</button>}
            <button className="btn btn-primary btn-sm" onClick={publish} disabled={busy || !canPublish}
              title={!canPublish ? (nIssues ? "Complete ou desative as perguntas pendentes" : "Faça alguma alteração para publicar") : undefined}>
              {busy ? "Publicando…" : p.publishedVersion ? "Publicar nova versão" : "Publicar"}
            </button>
          </div>
        </div>
        {nIssues > 0 && (
          <p className="mt-2 text-xs font-semibold text-cherry">
            {nIssues} pergunta(s) precisam de atenção.{" "}
            <button className="underline underline-offset-2" onClick={() => setFilter("issues")}>ver</button>{" · "}
            <button className="underline underline-offset-2" onClick={deactivateIncomplete}>desativar as incompletas</button>
          </p>
        )}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {([["all", `Todas (${qs.length})`], ["issues", `Incompletas (${nIssues})`], ["off", `Desativadas (${qs.length - nActive})`]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setFilter(k)} className={`chip !py-2 !text-[13px] ${filter === k ? "" : "chip-cream"}`} aria-pressed={filter === k}>{l}</button>
        ))}
        <span className="ml-auto text-xs font-semibold text-ink-soft">{nActive} ativas</span>
      </div>

      <ol className="space-y-3">
        <AnimatePresence initial={false}>
          {shown.map((q) => {
            const idx = qs.indexOf(q);
            const isOpen = open === q.id;
            const iss = issues[q.id] ?? [];
            const k = keys[q.id];
            return (
              <motion.li key={q.id} id={`q-${q.id}`} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -30 }}
                className={`paper overflow-hidden ${q.is_active ? "" : "opacity-60"}`}>
                <button className="flex w-full items-start gap-3 p-4 text-left" onClick={() => setOpen(isOpen ? null : q.id)} aria-expanded={isOpen}>
                  <span className="font-display grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blush text-cherry">{idx + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold leading-snug">{q.prompt || <i className="text-ink-soft">Pergunta sem enunciado</i>}</span>
                    <span className="mt-1 flex flex-wrap gap-1.5">
                      <span className="chip chip-cream">{q.category}</span>
                      <span className="chip chip-lilac">{TYPE_LABELS[q.type]}</span>
                      {!q.is_active && <span className="chip chip-cream">desativada</span>}
                      {iss.length > 0 ? <span className="chip">falta completar</span> : q.is_active && <span className="chip chip-ok">pronta</span>}
                    </span>
                  </span>
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="border-t border-dashed border-line">
                      <div className="space-y-4 p-4">
                        <div>
                          <label className="label" htmlFor={`p-${q.id}`}>Pergunta</label>
                          <textarea id={`p-${q.id}`} className="field !min-h-[72px]" maxLength={240} value={q.prompt} onChange={(e) => patchQ(q.id, { prompt: e.target.value })} />
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label className="label" htmlFor={`c-${q.id}`}>Categoria</label>
                            <input id={`c-${q.id}`} className="field" list={`cats-${p.mode}`} maxLength={40} value={q.category} onChange={(e) => patchQ(q.id, { category: e.target.value || "Geral" })} />
                          </div>
                          <div>
                            <label className="label" htmlFor={`t-${q.id}`}>Formato</label>
                            <select id={`t-${q.id}`} className="field" value={q.type} onChange={(e) => changeType(q, e.target.value as QuestionType)}>
                              {(Object.keys(TYPE_LABELS) as QuestionType[]).filter((t) => p.mode === "quiz" || t !== "open").map((t) => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}
                            </select>
                          </div>
                        </div>

                        {/* imagem da pergunta */}
                        <div className="flex items-center gap-3">
                          {q.image_path ? (
                            <>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={mediaUrl(q.image_path)!} alt="" className="h-16 w-16 rounded-xl object-cover" />
                              <button className="btn btn-ghost btn-sm" onClick={() => patchQ(q.id, { image_path: null }, true)}>remover imagem</button>
                            </>
                          ) : (
                            <label className="btn btn-soft btn-sm cursor-pointer"><IconImage width={18} height={18} /> Imagem na pergunta
                              <input type="file" accept="image/*" className="sr-only" onChange={(e) => e.target.files?.[0] && uploadQImage(q, e.target.files[0])} />
                            </label>
                          )}
                        </div>

                        {/* alternativas */}
                        {CHOICE.includes(q.type) && (
                          <fieldset>
                            <legend className="label">Alternativas {p.mode === "quiz" && <span className="normal-case text-cherry">· toque no ♡ para marcar {q.type === "multi" ? "as certas" : "a certa"}</span>}</legend>
                            <div className="space-y-2">
                              {sortO(q.question_options).map((o, i) => {
                                const correct = k?.option_ids.includes(o.id);
                                return (
                                  <div key={o.id} className="flex items-center gap-2">
                                    {p.mode === "quiz" && (
                                      <button type="button" aria-pressed={!!correct} aria-label={correct ? "Resposta certa" : "Marcar como certa"}
                                        onClick={() => { sfx("select"); saveKey(q.id, { option_ids: q.type === "multi" ? (correct ? k!.option_ids.filter((x) => x !== o.id) : [...(k?.option_ids ?? []), o.id]) : [o.id] }); }}
                                        className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 text-lg transition ${correct ? "border-transparent bg-cherry text-white" : "border-line bg-white text-line"}`}>♥</button>
                                    )}
                                    {q.type === "image_choice" && (
                                      <label className="relative grid h-12 w-12 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-xl border border-line bg-blush/40" title="Imagem da alternativa">
                                        {o.image_path ? (
                                          // eslint-disable-next-line @next/next/no-img-element
                                          <img src={mediaUrl(o.image_path)!} alt="" className="h-full w-full object-cover" />
                                        ) : <IconImage width={20} height={20} />}
                                        <input type="file" accept="image/*" className="sr-only" onChange={(e) => e.target.files?.[0] && uploadQImage(q, e.target.files[0], o.id)} />
                                      </label>
                                    )}
                                    <input className="field !min-h-[44px]" value={o.label} maxLength={120} placeholder={`Alternativa ${"ABCDEFGHIJ"[i]}`}
                                      aria-label={`Alternativa ${"ABCDEFGHIJ"[i]}`} onChange={(e) => patchOpt(q, o.id, { label: e.target.value })} />
                                    {q.type !== "true_false" && (
                                      <button className="btn btn-ghost !min-h-[44px] !px-2" aria-label="Remover alternativa" onClick={() => removeOption(q, o.id)}><IconTrash width={18} height={18} /></button>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                            {q.type !== "true_false" && q.question_options.length < 8 && (
                              <button className="btn btn-soft btn-sm mt-2" onClick={() => addOption(q)}><IconPlus width={16} height={16} /> alternativa</button>
                            )}
                          </fieldset>
                        )}

                        {q.type === "scale" && (
                          <div className="space-y-3">
                            <div className="grid grid-cols-2 gap-3">
                              <div><label className="label" htmlFor={`lo-${q.id}`}>Legenda do 1</label>
                                <input id={`lo-${q.id}`} className="field" maxLength={40} value={q.scale_min_label ?? ""} placeholder="Nada a ver" onChange={(e) => patchQ(q.id, { scale_min_label: e.target.value || null })} /></div>
                              <div><label className="label" htmlFor={`hi-${q.id}`}>Legenda do 5</label>
                                <input id={`hi-${q.id}`} className="field" maxLength={40} value={q.scale_max_label ?? ""} placeholder="Total!" onChange={(e) => patchQ(q.id, { scale_max_label: e.target.value || null })} /></div>
                            </div>
                            {p.mode === "quiz" && (
                              <div>
                                <p className="label">Resposta certa</p>
                                <div className="flex gap-2">
                                  {[1, 2, 3, 4, 5].map((n) => (
                                    <button key={n} onClick={() => saveKey(q.id, { scale_value: n })} aria-pressed={k?.scale_value === n}
                                      className={`font-display grid h-12 flex-1 place-items-center rounded-full border-2 text-lg ${k?.scale_value === n ? "border-transparent bg-cherry text-white" : "border-line bg-white"}`}>{n}</button>
                                  ))}
                                </div>
                                <p className="mt-1 text-xs text-ink-soft">Quem chutar perto ganha pontos parciais (1 de distância = 75%).</p>
                              </div>
                            )}
                          </div>
                        )}

                        {q.type === "open" && p.mode === "quiz" && (
                          <AcceptedTexts value={k?.accepted_texts ?? []} onChange={(v) => saveKey(q.id, { accepted_texts: v })}
                            manual={q.manual_review} onManual={(v) => patchQ(q.id, { manual_review: v }, true)} />
                        )}

                        {iss.length > 0 && <ul className="rounded-2xl bg-blush/60 px-4 py-3 text-sm font-semibold text-cherry">{iss.map((x) => <li key={x}>• {x}</li>)}</ul>}

                        <div className="flex flex-wrap items-center gap-1 border-t border-dashed border-line pt-3">
                          <button className="btn btn-ghost btn-sm" onClick={() => move(q, -1)} disabled={idx === 0} aria-label="Mover para cima"><IconUp width={18} height={18} /></button>
                          <button className="btn btn-ghost btn-sm" onClick={() => move(q, 1)} disabled={idx === qs.length - 1} aria-label="Mover para baixo"><IconDown width={18} height={18} /></button>
                          <button className="btn btn-ghost btn-sm" onClick={() => duplicate(q)}><IconCopy width={18} height={18} /> duplicar</button>
                          <button className="btn btn-ghost btn-sm" onClick={() => patchQ(q.id, { is_active: !q.is_active }, true)}>
                            <IconEye width={18} height={18} active={q.is_active} /> {q.is_active ? "desativar" : "reativar"}
                          </button>
                          <button className="btn btn-ghost btn-sm ml-auto !text-cherry" onClick={() => remove(q)}><IconTrash width={18} height={18} /> excluir</button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ol>

      <datalist id={`cats-${p.mode}`}>{p.categories.map((c) => <option key={c} value={c} />)}</datalist>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <button className="btn btn-soft" onClick={() => addQuestion()}><IconPlus width={18} height={18} /> Nova pergunta</button>
        <button className="btn btn-soft" onClick={() => setBank(true)}><Sparkle size={16} /> Banco de ideias</button>
      </div>

      <AnimatePresence>
        {bank && <TemplateSheet templates={p.templates} existing={qs.map((q) => q.prompt)} onClose={() => setBank(false)} onPick={(t) => addQuestion(t)} />}
      </AnimatePresence>
    </div>
  );
}

function AcceptedTexts({ value, onChange, manual, onManual }: { value: string[]; onChange: (v: string[]) => void; manual: boolean; onManual: (v: boolean) => void }) {
  const [draft, setDraft] = useState("");
  const add = () => { const t = draft.trim(); if (t && !value.includes(t)) onChange([...value, t].slice(0, 12)); setDraft(""); };
  return (
    <div className="space-y-3">
      <div>
        <label className="label" htmlFor="acc">Respostas aceitas</label>
        <div className="flex gap-2">
          <input id="acc" className="field" value={draft} maxLength={80} placeholder="ex.: sushi" onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />
          <button className="btn btn-soft" onClick={add} aria-label="Adicionar resposta aceita"><IconPlus width={18} height={18} /></button>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {value.map((v) => (
            <button key={v} className="chip !py-1.5" onClick={() => onChange(value.filter((x) => x !== v))} aria-label={`Remover ${v}`}>{v} ✕</button>
          ))}
        </div>
        <p className="mt-1 text-xs text-ink-soft">A comparação ignora maiúsculas, acentos e pontuação. Nada de IA decidindo acertos.</p>
      </div>
      <label className="flex items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3">
        <input type="checkbox" className="h-5 w-5 accent-[var(--accent)]" checked={manual} onChange={(e) => onManual(e.target.checked)} />
        <span className="text-sm"><b>Correção manual</b> quando a resposta não bater com nenhuma aceita (você decide em “Respostas”).</span>
      </label>
    </div>
  );
}

function TemplateSheet({ templates, existing, onClose, onPick }: { templates: Template[]; existing: string[]; onClose: () => void; onPick: (t: Template) => void }) {
  const [tab, setTab] = useState<"suggestion" | "default">("suggestion");
  const list = templates.filter((t) => t.kind === tab);
  const cats = [...new Set(list.map((t) => t.category))];
  return (
    <>
      <motion.div className="fixed inset-0 z-50 bg-ink/30" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
      <motion.div role="dialog" aria-modal="true" aria-label="Banco de ideias" className="paper fixed inset-x-0 bottom-0 z-50 max-h-[82dvh] overflow-y-auto rounded-b-none p-5 sm:inset-x-auto sm:left-1/2 sm:w-[560px] sm:-translate-x-1/2"
        style={{ paddingBottom: "calc(var(--safe-bottom) + 20px)" }} initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ type: "spring", stiffness: 380, damping: 36 }}>
        <div className="mb-3 flex items-center gap-2">
          <h2 className="font-display text-2xl text-cherry">Banco de ideias</h2>
          <button className="btn btn-ghost btn-sm ml-auto" onClick={onClose}>fechar</button>
        </div>
        <div className="mb-4 flex gap-2">
          <button className={`chip !py-2 ${tab === "suggestion" ? "" : "chip-cream"}`} onClick={() => setTab("suggestion")}>Sugestões extras</button>
          <button className={`chip !py-2 ${tab === "default" ? "" : "chip-cream"}`} onClick={() => setTab("default")}>Perguntas padrão</button>
        </div>
        {cats.map((c) => (
          <div key={c} className="mb-4">
            <p className="kicker mb-2">{c}</p>
            <ul className="space-y-2">
              {list.filter((t) => t.category === c).map((t) => {
                const used = existing.includes(t.prompt);
                return (
                  <li key={t.id} className="flex items-center gap-3 rounded-2xl border border-line bg-white px-3 py-2.5">
                    <span className="flex-1 text-sm font-semibold">{t.prompt}<span className="block text-xs font-normal text-ink-soft">{TYPE_LABELS[t.type]}</span></span>
                    <button className="btn btn-soft btn-sm" disabled={used} onClick={() => onPick(t)}>{used ? "já está" : "adicionar"}</button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </motion.div>
    </>
  );
}

function sortO(o: Option[]) { return [...o].sort((a, b) => a.position - b.position); }
function normalize(q: Question): Question { return { ...q, question_options: sortO(q.question_options ?? []) }; }
function sortQ(list: Question[]) { return [...list].map(normalize).sort((a, b) => a.position - b.position); }
