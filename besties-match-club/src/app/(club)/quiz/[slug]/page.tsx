import { notFound, redirect } from "next/navigation";
import { getClub } from "@/lib/club";
import { isReleased } from "@/lib/types";
import type { PlayQuestion } from "@/components/question-input";
import { QuizPlayer } from "./player";
import { Review, type ReviewItem } from "./review";

export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ revisar?: string; rodada?: string }> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const { supabase, me, members, active, rounds } = await getClub();
  const friend = members.find((m) => m.slug === slug);
  if (!friend) notFound();
  if (friend.id === me.id) redirect("/meu-quiz");

  // Revisão (só depois da liberação)
  if (sp.revisar) {
    const round = rounds.find((r) => String(r.number) === sp.rodada) ?? rounds.find((r) => isReleased(r));
    if (round && isReleased(round)) {
      const { data: att } = await supabase.from("quiz_attempts").select("id, quiz_version_id").eq("round_id", round.id)
        .eq("guesser_id", me.id).eq("target_id", friend.id).order("completed_at", { ascending: false, nullsFirst: false }).limit(1).maybeSingle();
      const { data } = att ? await supabase.rpc("get_attempt_review", { p_attempt: att.id }) : { data: null };
      return <Review friend={friend} round={round.number} items={(data ?? []) as ReviewItem[]} />;
    }
  }

  const { data: pub } = await supabase.from("quiz_versions").select("id, version_number, quizzes!inner(member_id)")
    .eq("quizzes.member_id", friend.id).eq("status", "published").maybeSingle();
  const { data: attempt } = active ? await supabase.from("quiz_attempts").select("id, status, quiz_version_id, completed_at")
    .eq("round_id", active.id).eq("guesser_id", me.id).eq("target_id", friend.id).order("started_at", { ascending: false }).limit(1).maybeSingle() : { data: null };

  const versionId = attempt?.status === "in_progress" ? attempt.quiz_version_id : pub?.id;
  const [{ data: qs }, { data: answers }, { data: av }] = await Promise.all([
    versionId ? supabase.from("questions").select("id, type, prompt, category, image_path, scale_min, scale_max, scale_min_label, scale_max_label, position, question_options(id, label, image_path, position)")
      .eq("quiz_version_id", versionId).eq("is_active", true).order("position") : Promise.resolve({ data: [] }),
    attempt ? supabase.from("quiz_answers").select("question_id, option_ids, scale_value, text_value").eq("attempt_id", attempt.id) : Promise.resolve({ data: [] }),
    attempt ? supabase.from("quiz_versions").select("version_number").eq("id", attempt.quiz_version_id).single() : Promise.resolve({ data: null }),
  ]);

  const questions: PlayQuestion[] = (qs ?? []).map((q) => ({
    id: q.id, type: q.type, prompt: q.prompt, category: q.category, image_path: q.image_path, scale_min: q.scale_min, scale_max: q.scale_max,
    scale_min_label: q.scale_min_label, scale_max_label: q.scale_max_label,
    options: [...(q.question_options ?? [])].sort((a, b) => a.position - b.position).map((o) => ({ id: o.id, label: o.label, image_path: o.image_path })),
  }));

  return (
    <QuizPlayer
      friend={{ id: friend.id, slug: friend.slug, display_name: friend.display_name, emoji: friend.emoji, color: friend.color, avatar_path: friend.avatar_path, nickname: friend.nickname }}
      roundOpen={!!active} released={isReleased(active)} roundNumber={active?.number ?? null}
      published={pub ? pub.version_number : null}
      attempt={attempt ? { id: attempt.id, status: attempt.status as "in_progress" | "completed", version: (av as { version_number: number } | null)?.version_number ?? 0 } : null}
      questions={questions}
      initialAnswers={Object.fromEntries((answers ?? []).map((a) => [a.question_id, { option_ids: a.option_ids, scale_value: a.scale_value, text_value: a.text_value }]))}
    />
  );
}
