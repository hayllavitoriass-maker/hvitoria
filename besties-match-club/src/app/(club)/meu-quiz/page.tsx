import Link from "next/link";
import { getClub } from "@/lib/club";
import { QUESTION_SELECT, QUIZ_CATEGORIES, type AnswerKey, type Question } from "@/lib/types";
import { QuestionEditor, type Template } from "@/components/question-editor";
import { PageTitle } from "@/components/ui";
import { Corrections, type CorrectionItem } from "./corrections";
import { Lips } from "@/components/deco";

export const metadata = { title: "My Secret Quiz" };

export default async function Page({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const { aba = "perguntas" } = await searchParams;
  const { supabase, me, members, rounds } = await getClub();
  const { data: draftId, error } = await supabase.rpc("ensure_quiz_draft");
  if (error) throw error;

  const [{ data: versions }, { data: questions }, { data: templates }] = await Promise.all([
    supabase.from("quiz_versions").select("id, version_number, status, dirty, published_at, created_at, quizzes!inner(member_id)")
      .eq("quizzes.member_id", me.id).order("version_number", { ascending: false }),
    supabase.from("questions").select(QUESTION_SELECT).eq("quiz_version_id", draftId).order("position"),
    supabase.from("question_templates").select("id, kind, category, type, prompt, options").order("position"),
  ]);
  const qIds = (questions ?? []).map((q) => q.id);
  const { data: keys } = qIds.length ? await supabase.from("answer_keys").select("question_id, option_ids, scale_value, accepted_texts").in("question_id", qIds) : { data: [] };
  const draft = versions?.find((v) => v.id === draftId);
  const published = versions?.find((v) => v.status === "published");

  // respostas recebidas no meu quiz
  const { data: attempts } = await supabase.from("quiz_attempts")
    .select("id, guesser_id, round_id, status, quiz_version_id, completed_at, last_activity_at, quiz_answers(id, question_id, text_value, answer_grades(score, status))")
    .eq("target_id", me.id).order("started_at", { ascending: false });
  const versionIds = [...new Set((attempts ?? []).map((a) => a.quiz_version_id))];
  const { data: aq } = versionIds.length ? await supabase.from("questions").select("id, prompt, type, quiz_version_id").in("quiz_version_id", versionIds) : { data: [] };
  const qById = new Map((aq ?? []).map((q) => [q.id, q]));
  const vNum = new Map((versions ?? []).map((v) => [v.id, v.version_number]));
  const roundById = new Map(rounds.map((r) => [r.id, r]));
  const corrections: CorrectionItem[] = [];
  for (const a of attempts ?? []) for (const ans of a.quiz_answers ?? []) {
    const q = qById.get(ans.question_id);
    if (q?.type !== "open") continue;
    const g = Array.isArray(ans.answer_grades) ? ans.answer_grades[0] : ans.answer_grades;
    corrections.push({ answer_id: ans.id, guesser_id: a.guesser_id, prompt: q.prompt, text: ans.text_value ?? "", status: g?.status ?? "pending",
      score: g?.score ?? null, round: roundById.get(a.round_id)?.number ?? 0, closed: roundById.get(a.round_id)?.status === "closed" });
  }
  const received = (attempts ?? []).map((a) => ({ id: a.id, guesser_id: a.guesser_id, status: a.status, version: vNum.get(a.quiz_version_id) ?? 0,
    round: roundById.get(a.round_id)?.number ?? 0, when: a.completed_at ?? a.last_activity_at }));

  const tabs = [["perguntas", "Perguntas"], ["respostas", `Respostas${corrections.filter((c) => c.status === "pending" && !c.closed).length ? " •" : ""}`], ["versoes", "Versões"]];

  return (
    <div>
      <PageTitle kicker="shhh… só você vê o gabarito" title="My Secret Quiz">
        Monte as perguntas sobre você, marque as respostas certas e publique. Suas amigas respondem sem ver o gabarito, e cada publicação vira uma nova versão: respostas antigas continuam ligadas à versão que foi respondida.
      </PageTitle>

      <nav className="mb-5 flex gap-2" aria-label="Seções do meu quiz">
        {tabs.map(([k, l]) => (
          <Link key={k} href={`/meu-quiz?aba=${k}`} className={`chip !px-4 !py-2 !text-sm ${aba === k ? "" : "chip-cream"}`} aria-current={aba === k ? "page" : undefined}>{l}</Link>
        ))}
      </nav>

      {aba === "perguntas" && (
        <QuestionEditor mode="quiz" versionId={draftId as string} versionNumber={draft?.version_number ?? 1} dirty={!!draft?.dirty}
          publishedVersion={published?.version_number ?? null} initialQuestions={(questions ?? []) as unknown as Question[]}
          initialKeys={(keys ?? []) as AnswerKey[]} templates={(templates ?? []) as Template[]} memberId={me.id} categories={QUIZ_CATEGORIES} />
      )}

      {aba === "respostas" && (
        <Corrections items={corrections} received={received} members={members.map((m) => ({ id: m.id, display_name: m.display_name, emoji: m.emoji, color: m.color, avatar_path: m.avatar_path }))} />
      )}

      {aba === "versoes" && (
        <section className="paper p-5">
          <div className="mb-3 flex items-center gap-2"><Lips size={28} /><h2 className="font-display text-xl">Histórico de versões</h2></div>
          <ul className="divide-y divide-dashed divide-line">
            {(versions ?? []).map((v) => (
              <li key={v.id} className="flex items-center gap-3 py-3">
                <span className="font-display grid h-10 w-10 place-items-center rounded-full bg-lilac/60 text-[#5b3f8c]">v{v.version_number}</span>
                <span className="flex-1 text-sm">
                  <b>{v.status === "published" ? "Publicada (no ar)" : v.status === "draft" ? "Rascunho atual" : "Versão anterior"}</b>
                  <span className="block text-ink-soft">{v.published_at ? `publicada em ${new Date(v.published_at).toLocaleString("pt-BR", { dateStyle: "medium", timeStyle: "short" })}` : "ainda não publicada"}</span>
                </span>
                <span className="text-xs font-semibold text-ink-soft">{received.filter((r) => r.version === v.version_number).length} resposta(s)</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-ink-soft">Versões publicadas nunca mudam. Assim ninguém é prejudicada por uma pergunta editada depois.</p>
        </section>
      )}
    </div>
  );
}
