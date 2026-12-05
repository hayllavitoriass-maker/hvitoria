"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { QUIZ_CATEGORIES, TYPE_LABELS, type QuestionType } from "@/lib/types";
import type { Template } from "@/components/question-editor";
import { errMsg, usePrefs } from "@/components/providers";
import { IconPlus, IconTrash } from "@/components/icons";

type T = Template & { position: number };

export function TemplatesAdmin({ templates, groupId }: { templates: T[]; groupId: string }) {
  const router = useRouter();
  const sb = supabaseBrowser();
  const { toast } = usePrefs();
  const [kind, setKind] = useState<"default" | "suggestion">("default");
  const [items, setItems] = useState(templates);
  const list = items.filter((t) => t.kind === kind);
  const timers = useState(() => new Map<string, ReturnType<typeof setTimeout>>())[0];

  function patch(id: string, p: Partial<T>) {
    setItems((l) => l.map((t) => (t.id === id ? { ...t, ...p } : t)));
    const old = timers.get(id); if (old) clearTimeout(old);
    timers.set(id, setTimeout(async () => {
      const { error } = await sb.from("question_templates").update(p).eq("id", id);
      if (error) toast(errMsg(error), { tone: "error" });
    }, 500));
  }
  async function add() {
    const pos = Math.max(0, ...list.map((t) => t.position)) + 1;
    const { data, error } = await sb.from("question_templates").insert({ group_id: groupId, kind, category: QUIZ_CATEGORIES[0], type: "single", prompt: "Nova pergunta", options: [], position: pos })
      .select("id, kind, category, type, prompt, options, position").single();
    if (error) return toast(errMsg(error), { tone: "error" });
    setItems((l) => [...l, data as T]);
  }
  async function del(id: string) {
    if (!confirm("Remover do banco? Quizzes já criados não mudam.")) return;
    setItems((l) => l.filter((t) => t.id !== id));
    const { error } = await sb.from("question_templates").delete().eq("id", id);
    if (error) { toast(errMsg(error), { tone: "error" }); router.refresh(); }
  }

  return (
    <div>
      <p className="mb-4 rounded-2xl bg-white p-4 text-sm text-ink-soft">
        <b>Perguntas padrão</b> preenchem o primeiro rascunho de quem ainda não montou o quiz. <b>Sugestões</b> aparecem no “Banco de ideias” do editor. Nenhuma pergunta aqui tem resposta: cada amiga define a sua.
      </p>
      <div className="mb-4 flex gap-2">
        <button className={`chip !py-2 ${kind === "default" ? "" : "chip-cream"}`} onClick={() => setKind("default")}>Perguntas padrão ({items.filter((t) => t.kind === "default").length})</button>
        <button className={`chip !py-2 ${kind === "suggestion" ? "" : "chip-cream"}`} onClick={() => setKind("suggestion")}>Sugestões ({items.filter((t) => t.kind === "suggestion").length})</button>
      </div>
      <ul className="space-y-2">
        {list.sort((a, b) => a.position - b.position).map((t) => (
          <li key={t.id} className="paper space-y-2 p-3">
            <div className="flex gap-2">
              <input className="field" aria-label="Pergunta" value={t.prompt} maxLength={240} onChange={(e) => patch(t.id, { prompt: e.target.value })} />
              <button className="btn btn-ghost !px-2" aria-label="Remover" onClick={() => del(t.id)}><IconTrash width={18} height={18} /></button>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <input className="field" aria-label="Categoria" list="tcats" value={t.category} maxLength={40} onChange={(e) => patch(t.id, { category: e.target.value })} />
              <select className="field" aria-label="Formato" value={t.type} onChange={(e) => patch(t.id, { type: e.target.value as QuestionType })}>
                {(Object.keys(TYPE_LABELS) as QuestionType[]).map((k) => <option key={k} value={k}>{TYPE_LABELS[k]}</option>)}
              </select>
              <input className="field" aria-label="Alternativas genéricas (separadas por ;)" placeholder="alternativas; separadas; por ;" value={t.options.join("; ")}
                onChange={(e) => patch(t.id, { options: e.target.value.split(";").map((x) => x.trim()).filter(Boolean) })} />
            </div>
          </li>
        ))}
      </ul>
      <datalist id="tcats">{QUIZ_CATEGORIES.map((c) => <option key={c} value={c} />)}</datalist>
      <button className="btn btn-soft mt-4" onClick={add}><IconPlus width={18} height={18} /> Adicionar ao banco</button>
    </div>
  );
}
