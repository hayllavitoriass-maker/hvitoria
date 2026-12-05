import Link from "next/link";
import { mediaUrl, type Member, type QuestionType } from "@/lib/types";
import { PageTitle } from "@/components/ui";
import { Avatar } from "@/components/avatar";

export interface ReviewItem {
  question_id: string; prompt: string; type: QuestionType; category: string; image_path: string | null; scale_min: number; scale_max: number;
  options: { id: string; label: string; image_path: string | null }[];
  answer: { option_ids: string[]; scale_value: number | null; text_value: string | null } | null;
  key: { option_ids: string[] | null; scale_value: number | null; accepted_texts: string[] | null };
  score: number | null; grade_status: string | null;
}

export function Review({ friend, round, items }: { friend: Member; round: number; items: ReviewItem[] }) {
  const graded = items.filter((i) => i.score != null);
  const correct = graded.filter((i) => Number(i.score) >= 0.9999).length;
  const label = (i: ReviewItem, ids: string[] | null | undefined) => i.options.filter((o) => ids?.includes(o.id)).map((o) => o.label || "imagem").join(", ") || "—";
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle back="/resultados" kicker={`rodada ${round} · gabarito liberado`} title={`Quiz da ${friend.display_name}`}>
        Você acertou <b>{correct}</b> de <b>{graded.length}</b> perguntas corrigidas.
      </PageTitle>
      {items.length === 0 ? <p className="paper p-6 text-ink-soft">Você não respondeu esse quiz nesta rodada.</p> : (
        <ol className="space-y-3">
          {items.map((i, n) => {
            const s = i.score == null ? null : Number(i.score);
            const mark = s == null ? "⏳" : s >= .9999 ? "💖" : s > 0 ? "✨" : "🙈";
            const mine = !i.answer ? "sem resposta" : i.type === "scale" ? String(i.answer.scale_value) : i.type === "open" ? i.answer.text_value : label(i, i.answer.option_ids);
            const right = i.type === "scale" ? String(i.key.scale_value ?? "—") : i.type === "open" ? (i.key.accepted_texts?.join(" · ") || "correção manual") : label(i, i.key.option_ids);
            return (
              <li key={i.question_id} className="paper p-4">
                <div className="flex items-start gap-3">
                  <span className="text-2xl" aria-hidden>{mark}</span>
                  <div className="flex-1">
                    <p className="text-xs font-bold uppercase tracking-wider text-ink-soft">{n + 1} · {i.category}</p>
                    <p className="font-semibold">{i.prompt}</p>
                    {i.image_path && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={mediaUrl(i.image_path)!} alt="" className="mt-2 h-24 rounded-xl object-cover" />
                    )}
                    <p className="mt-2 text-sm"><span className="text-ink-soft">Você:</span> <b>{mine}</b></p>
                    <p className="text-sm"><span className="text-ink-soft">{friend.display_name}:</span> <b className="text-[#1E7B4A]">{right}</b></p>
                    {s != null && s > 0 && s < .9999 && <p className="text-xs text-ink-soft">Valeu {Math.round(s * 100)}% da pergunta (resposta próxima).</p>}
                    {s == null && i.answer && <p className="text-xs text-ink-soft">Aguardando a {friend.display_name} corrigir.</p>}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <div className="mt-6 flex items-center justify-center gap-2 text-ink-soft"><Avatar m={friend} size={28} /><Link href="/resultados" className="font-semibold underline-offset-4 hover:underline">voltar aos resultados</Link></div>
    </div>
  );
}
