import Link from "next/link";
import { getClub, getProgress } from "@/lib/club";
import { PolaroidProfile } from "@/components/avatar";
import { Envelope } from "@/components/deco";
import { Bar, Empty, PageTitle } from "@/components/ui";

export const metadata = { title: "Quiz das meninas" };
const TILTS = [-3, 2, -2, 3];

export default async function Page() {
  const { friends, me, active } = await getClub();
  const progress = active ? await getProgress(active.id) : null;
  if (!active) return (<><PageTitle kicker="who knows me best?" title="Quiz das meninas" /><Empty emoji="🎀" title="Nenhuma rodada aberta">Quando a Hay abrir uma nova rodada, os quizzes voltam a aparecer aqui.</Empty></>);

  return (
    <div>
      <PageTitle kicker="who knows me best?" title="Quiz das meninas">
        Cada amiga montou o próprio quiz. Responda tentando adivinhar o que ela marcou como certo. O resultado só aparece na revelação ♡
      </PageTitle>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        {friends.map((f, i) => {
          const fp = progress?.members.find((x) => x.member_id === f.id);
          const p = progress?.pairs.find((x) => x.guesser_id === me.id && x.target_id === f.id);
          const published = !!fp?.quiz_version;
          const newer = p && fp?.quiz_version && p.version < fp.quiz_version;
          const status = !published ? { t: "ainda está montando o quiz", c: "chip-cream", cta: null }
            : !p ? { t: `${fp!.quiz_questions} perguntas esperando por você`, c: "", cta: "Responder" }
            : p.status === "completed" ? { t: newer ? `nova versão (v${fp!.quiz_version}) disponível!` : "respondido ✓", c: newer ? "" : "chip-ok", cta: newer ? "Responder a nova versão" : "Ver / refazer" }
            : { t: `em andamento · ${p.answered}/${p.total}`, c: "chip-lilac", cta: "Continuar" };
          return (
            <Link key={f.id} href={`/quiz/${f.slug}`} className="paper group flex items-center gap-4 p-4 transition hover:-translate-y-0.5" aria-label={`Quiz sobre ${f.display_name}: ${status.t}`}>
              <PolaroidProfile m={f} tilt={TILTS[i % 4]} size={86} />
              <div className="min-w-0 flex-1">
                <p className="kicker">quiz sobre</p>
                <p className="font-display text-3xl leading-none" style={{ color: f.color }}>{f.display_name}</p>
                <span className={`chip mt-2 ${status.c}`}>{status.t}</span>
                {p && p.status !== "completed" && <div className="mt-2"><Bar value={(p.answered / Math.max(1, p.total)) * 100} height={7} /></div>}
                {status.cta && <span className="btn btn-primary btn-sm mt-3">{status.cta}</span>}
              </div>
              {!p && published && <Envelope size={56} color={f.color} className="hidden shrink-0 transition group-hover:rotate-6 sm:block" />}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
