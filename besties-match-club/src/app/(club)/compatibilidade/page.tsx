import { getClub } from "@/lib/club";
import { COMPAT_CATEGORIES } from "@/lib/types";
import type { PlayQuestion } from "@/components/question-input";
import { Empty, PageTitle } from "@/components/ui";
import { CompatPlayer } from "./player";
import { Suggest } from "./suggest";

export const metadata = { title: "Teste de compatibilidade" };

export default async function Page() {
  const { supabase, me, active, rounds } = await getClub();
  const { data: mySuggestions } = await supabase.from("question_suggestions").select("id, prompt, status, created_at").eq("author_id", me.id).order("created_at", { ascending: false });
  if (!active) {
    return (<><PageTitle kicker="besties compatibility" title="Teste de compatibilidade" />
      <Empty emoji="🔮" title="Nenhuma rodada aberta">O teste volta junto com a próxima rodada.</Empty>
      <div className="mt-6"><Suggest mine={mySuggestions ?? []} categories={COMPAT_CATEGORIES} /></div></>);
  }
  const [{ data: qs }, { data: resp }, { data: sub }] = await Promise.all([
    supabase.from("questions").select("id, type, prompt, category, image_path, scale_min, scale_max, scale_min_label, scale_max_label, position, question_options(id, label, image_path, position)")
      .eq("compat_version_id", active.compat_version_id).eq("is_active", true).order("position"),
    supabase.from("compat_responses").select("question_id, option_ids, scale_value").eq("round_id", active.id).eq("member_id", me.id),
    supabase.from("compat_submissions").select("completed_at").eq("round_id", active.id).eq("member_id", me.id).maybeSingle(),
  ]);
  const prevRound = rounds.find((r) => r.number < active.number);
  const { count: prevCount } = prevRound
    ? await supabase.from("compat_responses").select("id", { count: "exact", head: true }).eq("member_id", me.id).neq("round_id", active.id)
    : { count: 0 };

  const questions: PlayQuestion[] = (qs ?? []).map((q) => ({
    id: q.id, type: q.type, prompt: q.prompt, category: q.category, image_path: q.image_path, scale_min: q.scale_min, scale_max: q.scale_max,
    scale_min_label: q.scale_min_label, scale_max_label: q.scale_max_label,
    options: [...(q.question_options ?? [])].sort((a, b) => a.position - b.position).map((o) => ({ id: o.id, label: o.label, image_path: o.image_path })),
  }));

  return (
    <div>
      <PageTitle kicker="besties compatibility" title="Teste de compatibilidade">
        Aqui não existe resposta certa. Todas respondem as mesmas {questions.length} perguntas e o site compara quem pensa parecido. Vale 50% do seu match.
      </PageTitle>
      <CompatPlayer questions={questions} submitted={!!sub} canCopy={(prevCount ?? 0) > 0 && (resp ?? []).length === 0} closed={active.status === "closed"}
        initial={Object.fromEntries((resp ?? []).map((r) => [r.question_id, { option_ids: r.option_ids, scale_value: r.scale_value, text_value: null }]))} />
      <div className="mt-10"><Suggest mine={mySuggestions ?? []} categories={COMPAT_CATEGORIES} /></div>
    </div>
  );
}
